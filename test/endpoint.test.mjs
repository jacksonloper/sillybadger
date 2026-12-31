// Integration test. Needs a Postgres to talk to:
//   NETLIFY_DB_URL=postgres://user:pass@localhost:5432/db npm test
import test from "node:test";
import assert from "node:assert/strict";
import { inflateSync } from "node:zlib";

const skip = !process.env.NETLIFY_DB_URL && "NETLIFY_DB_URL is not set";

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

  const res = await post({ id, a: "down" });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "image/png");
  const png = Buffer.from(await res.arrayBuffer());
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(png.readUInt32BE(16), 320);
  assert.equal(png.readUInt32BE(20), 240);
  const idatLen = png.readUInt32BE(33);
  assert.equal(inflateSync(png.subarray(41, 41 + idatLen)).length, (320 * 3 + 1) * 240);

  await post({ id, a: "down" }); // still held: not a new press
  await post({ id, a: "up", b: "down" });
  await post({ id, a: "down", c: "up" });
  assert.deepEqual(await getState(id), { id, a: true, b: true, c: false, a_count: 2, b_count: 1, c_count: 0 });
  assert.equal((await getState(`${id}-other`)).a_count, 0);
});

test("rejects bad input", { skip }, async () => {
  assert.equal((await post("not json")).status, 400);
  assert.equal((await post({ a: "down" })).status, 400);
  assert.equal((await post({ id: "x", b: "sideways" })).status, 400);
});

test.after(async () => {
  if (!skip) await (await import("../src/state.mjs")).closeDatabase();
});
