import { getDatabase } from "@netlify/database";

// The devices table is created by netlify/database/migrations, which Netlify
// applies on deploy.

let db;

function sql() {
  db ??= getDatabase(); // reads NETLIFY_DB_URL, which Netlify sets for the site
  return db.sql;
}

const EMPTY = { last_button: null, a_count: 0, b_count: 0, c_count: 0, up_count: 0, down_count: 0 };

/** Current state of a device, without changing anything. */
export async function getState(id) {
  const rows = await sql()`
    SELECT id, last_button, a_count, b_count, c_count, up_count, down_count
    FROM devices WHERE id = ${id}`;
  return rows[0] ?? { id, ...EMPTY };
}

/**
 * Record a press of `button` ("a", "b", "c", "up" or "down") for a device and
 * return the new state. One statement, so concurrent requests for the same id
 * cannot lose updates.
 */
export async function pressButton(id, button) {
  const rows = await sql()`
    INSERT INTO devices AS d (id, last_button, a_count, b_count, c_count, up_count, down_count)
    VALUES (
      ${id}, ${button},
      (${button}::text = 'a')::int, (${button}::text = 'b')::int, (${button}::text = 'c')::int,
      (${button}::text = 'up')::int, (${button}::text = 'down')::int
    )
    ON CONFLICT (id) DO UPDATE SET
      last_button = EXCLUDED.last_button,
      a_count = d.a_count + EXCLUDED.a_count,
      b_count = d.b_count + EXCLUDED.b_count,
      c_count = d.c_count + EXCLUDED.c_count,
      up_count = d.up_count + EXCLUDED.up_count,
      down_count = d.down_count + EXCLUDED.down_count,
      updated_at = now()
    RETURNING id, last_button, a_count, b_count, c_count, up_count, down_count`;
  return rows[0];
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
