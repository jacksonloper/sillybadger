import { getDatabase } from "@netlify/database";
import { catchUp, newPet, press } from "./pet.mjs";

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

/** Do what a button does, and return the pet afterwards. */
export async function pressButton(id, button, now = Date.now()) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const row = await load();
    const state = press(row?.state ?? newPet(now), id, button, now);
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
