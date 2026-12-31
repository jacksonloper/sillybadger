// Integration test. Needs a scratch Postgres database (it recreates its tables):
//   NETLIFY_DB_URL=postgres://user:pass@localhost:5432/db npm test
import test from "node:test";
import assert from "node:assert/strict";
import { BEDTIMES, WAKE_UPS } from "../src/jokes.mjs";
import { inflateSync } from "node:zlib";
import { readdir, readFile } from "node:fs/promises";

const skip = !process.env.NETLIFY_DB_URL && "NETLIFY_DB_URL is not set";

const MIGRATIONS = new URL("../netlify/database/migrations/", import.meta.url);

test.before(async () => {
  if (skip) return;
  const { pool } = await import("../src/state.mjs");
  await pool().query("DROP TABLE IF EXISTS devices, pet, prizes, flows");
  for (const file of (await readdir(MIGRATIONS)).sort()) {
    await pool().query(await readFile(new URL(file, MIGRATIONS), "utf8"));
  }
});

const post = async (body) => {
  const { default: handler } = await import("../netlify/functions/screen.mjs");
  return handler(
    new Request("http://localhost/api/screen", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
};

test("returns a 320x240 PNG, and every device sees the same pet", { skip }, async () => {
  const { getPet } = await import("../src/state.mjs");
  const res = await post({ id: "one", button: "c" });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "image/png");
  const png = Buffer.from(await res.arrayBuffer());
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(png.readUInt32BE(16), 320);
  assert.equal(png.readUInt32BE(20), 240);
  const idatLen = png.readUInt32BE(33);
  assert.equal(inflateSync(png.subarray(41, 41 + idatLen)).length, (320 * 3 + 1) * 240);

  assert.ok(BEDTIMES.includes((await getPet()).text));
  await post({ id: "two", button: "UP" });
  assert.ok(WAKE_UPS.includes((await getPet()).text));
});

test("presses at the same moment all count", { skip }, async () => {
  const { pool } = await import("../src/state.mjs");
  const version = async () => (await pool().query("SELECT version FROM pet")).rows[0].version;
  const before = await version();
  const all = await Promise.all([..."abcdefghijkl"].map((id) => post({ id, button: "up" })));
  assert.ok(all.every((res) => res.status === 200));
  assert.equal(await version(), before + 12);
});

test("rejects bad input", { skip }, async () => {
  assert.equal((await post("not json")).status, 400);
  assert.equal((await post({ button: "a" })).status, 400);
  assert.equal((await post({ id: "x" })).status, 400);
  assert.equal((await post({ id: "x", button: "left" })).status, 400);
});

test("a prize is kept, and the next press finds it", { skip }, async () => {
  const { getPet, getPrizePicture, listPrizes, makePrize } = await import("../src/state.mjs");
  const picture = Buffer.alloc(160 * 77 * 3, 9);
  const invent = async (key, taken) => ({ name: `Prize after ${taken.length}`, picture });
  assert.equal(await makePrize(invent, ""), null); // no key, no prizes
  await makePrize(invent, "a key");
  const prize = await makePrize(invent, "a key");
  assert.deepEqual([prize.name, prize.number], ["Prize after 1", 2]);
  assert.deepEqual((await listPrizes()).map((each) => each.name), ["Prize after 0", "Prize after 1"]);
  assert.deepEqual(await getPrizePicture(prize.id), picture);
  assert.equal(await getPrizePicture(999), null);

  assert.deepEqual((await getPet()).prizeWaiting, prize);
  await post({ id: "one", button: "up" });
  const pet = await getPet();
  assert.ok(pet.text.includes("Prize after 1") && !pet.prizeWaiting);
  const shown = await (await import("../netlify/functions/screen.mjs")).default(new Request("http://localhost/api/screen?id=one"));
  assert.equal(shown.status, 200);

  // Each device goes through the prize screens by itself
  const state = await import("../src/state.mjs");
  await post({ id: "one", button: "down" });
  assert.equal((await state.getFlow("one")).mode, "menu");
  assert.equal(await state.getFlow("two"), null);
  await post({ id: "one", button: "b" });
  assert.equal((await state.getFlow("one")).number, 2);
  assert.equal(await state.getFlow("one", Date.now() + 10 * 60000), null); // it wandered off
  await post({ id: "one", button: "c" });
  assert.equal(await state.getFlow("one"), null);
  assert.ok(!(await state.pool().query("SELECT device FROM flows")).rows.some((row) => row.device === "one"));

  await state.pool().query("UPDATE pet SET state = state || '{\"food\": 95, \"fun\": 95, \"rest\": 95, \"prizeAsked\": 0}'");
  assert.equal((await state.askForPrize(Date.now(), "")).answer, "none");
  assert.equal((await state.askForPrize(Date.now(), "a key")).answer, "ok");
  assert.equal((await state.askForPrize(Date.now(), "a key")).answer, "making");
  await assert.rejects(state.makePrize(async () => { throw new Error("no paint"); }, "a key"));
  assert.equal((await state.askForPrize(Date.now(), "a key")).answer, "ok"); // so it can be asked for again
  const third = await state.makePrize(invent, "a key");
  assert.deepEqual((await state.askForPrize(Date.now(), "a key")).prize, third);
  await state.takePrize(third.id);
  assert.ok(!(await getPet()).prizeWaiting);
  assert.equal((await state.getPrize(3)).name, "Prize after 2");
  assert.equal(await state.getPrize(4), null);
  const { default: cabinet } = await import("../netlify/functions/prizes.mjs");
  assert.equal((await (await cabinet(new Request("http://localhost/api/prizes"))).json()).length, 3);
});

test.after(async () => {
  if (!skip) await (await import("../src/state.mjs")).closeDatabase();
});
