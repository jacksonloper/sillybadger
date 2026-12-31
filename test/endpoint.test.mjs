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
  await pool().query("DROP TABLE IF EXISTS devices, pet");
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

test.after(async () => {
  if (!skip) await (await import("../src/state.mjs")).closeDatabase();
});
