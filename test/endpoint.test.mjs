// Integration test. Needs a scratch Postgres database (it recreates the devices table):
//   NETLIFY_DB_URL=postgres://user:pass@localhost:5432/db npm test
import test from "node:test";
import assert from "node:assert/strict";
import { inflateSync } from "node:zlib";
import { readFile } from "node:fs/promises";

const skip = !process.env.NETLIFY_DB_URL && "NETLIFY_DB_URL is not set";

test.before(async () => {
  if (skip) return;
  const { pool } = await import("../src/state.mjs");
  const migration = await readFile(new URL("../netlify/database/migrations/0001_create_devices.sql", import.meta.url), "utf8");
  await pool().query(`DROP TABLE IF EXISTS devices; ${migration}`);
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

test("returns a 320x240 PNG and tracks presses per id", { skip }, async () => {
  const { getState } = await import("../src/state.mjs");
  const id = `test-${Date.now()}`;

  const res = await post({ id, button: "a" });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "image/png");
  const png = Buffer.from(await res.arrayBuffer());
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(png.readUInt32BE(16), 320);
  assert.equal(png.readUInt32BE(20), 240);
  const idatLen = png.readUInt32BE(33);
  assert.equal(inflateSync(png.subarray(41, 41 + idatLen)).length, (320 * 3 + 1) * 240);

  for (const button of ["a", "up", "up", "DOWN", "c"]) await post({ id, button });
  assert.deepEqual(await getState(id), {
    id, last_button: "c", a_count: 2, b_count: 0, c_count: 1, up_count: 2, down_count: 1,
  });
  assert.equal((await getState(`${id}-other`)).last_button, null);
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
