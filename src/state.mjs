import { createHash } from "node:crypto";
import { getDatabase } from "@netlify/database";
import { FLOW_IDLE } from "./flow.mjs";
import { askForPrize as ask, catchUp, newPet, press } from "./pet.mjs";
import { inventPrize } from "./prize.mjs";

// The tables are created by netlify/database/migrations, which Netlify applies on deploy.

let db;

function sql() {
  db ??= getDatabase(); // reads NETLIFY_DB_URL, which Netlify sets for the site
  return db.sql;
}

async function load() {
  const rows = await sql()`SELECT version, state FROM pet WHERE id = 1`;
  return rows[0];
}

/** The pet as it is now, without changing anything. */
export async function getPet(now = Date.now()) {
  const row = await load();
  return row ? catchUp(row.state, now) : newPet(now);
}

/** Change the pet with `change(state)`, which gets null if there isn't one yet, and save it. */
async function update(change) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const row = await load();
    const state = change(row?.state ?? null);
    if (state == null || state === row?.state) return state; // nothing to save
    const json = JSON.stringify(state);
    // Only save if nobody else pressed something meanwhile. Otherwise start again from theirs.
    const saved = row
      ? await sql()`UPDATE pet SET state = ${json}::jsonb, version = version + 1
                    WHERE id = 1 AND version = ${row.version} RETURNING id`
      : await sql()`INSERT INTO pet (id, version, state) VALUES (1, 1, ${json}::jsonb)
                    ON CONFLICT (id) DO NOTHING RETURNING id`;
    if (saved.length) return state;
    await new Promise((resolve) => setTimeout(resolve, Math.random() * 50 * (attempt + 1)));
  }
  throw new Error("too many presses at once");
}

/** Do what a button does, and return the pet afterwards. */
export function pressButton(button, now = Date.now()) {
  return update((state) => press(state ?? newPet(now), button, now));
}

/**
 * Make the prize that a press just won, and leave it for the next press to find. This
 * takes around 15 seconds. Without a key in AISTUDIO_KEY there are no prizes.
 */
export async function makePrize(invent = inventPrize, key = process.env.AISTUDIO_KEY) {
  if (!key) return null;
  const taken = (await listPrizes()).map((prize) => prize.name);
  const { name, picture } = await invent(key, taken).catch(async (err) => {
    await update((state) => state && { ...state, prizeAsked: 0 }); // so another can be asked for
    throw err;
  });
  const [{ id }] = await sql()`INSERT INTO prizes (name, picture) VALUES (${name}, ${picture.toString("base64")}) RETURNING id`;
  const prize = { id, name, number: taken.length + 1 };
  await update((state) => state && { ...state, prizeWaiting: prize });
  return prize;
}

/** Every prize it has won, oldest first, without the pictures. */
export async function listPrizes() {
  const rows = await sql()`SELECT id, name, won_at FROM prizes ORDER BY id`;
  return rows.map((row) => ({ id: row.id, name: row.name, wonAt: new Date(row.won_at).toISOString() }));
}

/** Ask for a prize from the prize screens. See askForPrize in pet.mjs for the answers, and "none" if they can't be made. */
export async function askForPrize(now = Date.now(), key = process.env.AISTUDIO_KEY) {
  if (!key) return { answer: "none" };
  let asked;
  await update((state) => {
    asked = ask(state ?? newPet(now), now);
    return asked.answer === "ok" ? asked.pet : state;
  });
  return asked;
}

/** A waiting prize has been seen in the prize screens, so it needn't be shown again. */
export async function takePrize(id) {
  await update((state) => (state?.prizeWaiting?.id === id ? { ...state, prizeWaiting: null, prize: state.prizeWaiting } : state));
}

export async function countPrizes() {
  return Number((await sql()`SELECT count(*) AS count FROM prizes`)[0].count);
}

/** The prize with this number, counting from 1 for the oldest: { id, name, picture }, or null. */
export async function getPrize(number) {
  const rows = await sql()`SELECT id, name, picture FROM prizes ORDER BY id LIMIT 1 OFFSET ${number - 1}`;
  return rows[0] ? { ...rows[0], picture: Buffer.from(rows[0].picture, "base64") } : null;
}

// Devices are kept under a hash of their id, so the ids themselves aren't stored
const device = (id) => createHash("sha256").update(id).digest("hex");

/** Where a device has got to in the prize screens (see flow.mjs), or null if it isn't in them. */
export async function getFlow(id, now = Date.now()) {
  const rows = await sql()`SELECT state FROM flows WHERE device = ${device(id)}`;
  return rows[0] && now - rows[0].state.at < FLOW_IDLE ? rows[0].state : null;
}

/** Remember where a device has got to in the prize screens. A null flow means it has left them. */
export async function setFlow(id, flow, now = Date.now()) {
  if (!flow) return void (await sql()`DELETE FROM flows WHERE device = ${device(id)}`);
  const json = JSON.stringify({ ...flow, at: now });
  await sql()`INSERT INTO flows (device, state) VALUES (${device(id)}, ${json}::jsonb)
              ON CONFLICT (device) DO UPDATE SET state = EXCLUDED.state, updated_at = now()`;
  if (flow.mode === "menu") await sql()`DELETE FROM flows WHERE updated_at < now() - interval '1 day'`;
}

/** A prize's picture as RGB pixels (PRIZE_W x PRIZE_H in render.mjs), or null if there's no such prize. */
export async function getPrizePicture(id) {
  const rows = await sql()`SELECT picture FROM prizes WHERE id = ${id}`;
  return rows[0] ? Buffer.from(rows[0].picture, "base64") : null;
}

/** The underlying pg pool (used by tests). */
export function pool() {
  sql();
  return db.pool;
}

/** Close the connection pool (used by tests; functions keep it open between invocations). */
export async function closeDatabase() {
  await db?.pool.end();
  db = undefined;
}
