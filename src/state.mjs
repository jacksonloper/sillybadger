import { getDatabase } from "@netlify/database";
import { catchUp, newPet, press } from "./pet.mjs";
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
  const { name, picture } = await invent(key, taken);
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
