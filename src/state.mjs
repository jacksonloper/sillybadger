import { getDatabase } from "@netlify/db";

let db;
let ready;

function sql() {
  db ??= getDatabase(); // reads NETLIFY_DB_URL, which Netlify DB sets for the site
  return db.sql;
}

function ensureSchema() {
  ready ??= Promise.resolve(sql()`
    CREATE TABLE IF NOT EXISTS devices (
      id         text PRIMARY KEY,
      a          boolean NOT NULL DEFAULT false,
      b          boolean NOT NULL DEFAULT false,
      c          boolean NOT NULL DEFAULT false,
      a_count    integer NOT NULL DEFAULT 0,
      b_count    integer NOT NULL DEFAULT 0,
      c_count    integer NOT NULL DEFAULT 0,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`).catch((err) => {
    ready = undefined; // retry on the next request
    throw err;
  });
  return ready;
}

const EMPTY = { a: false, b: false, c: false, a_count: 0, b_count: 0, c_count: 0 };

/** Current state of a device, without changing anything. */
export async function getState(id) {
  await ensureSchema();
  const rows = await sql()`SELECT id, a, b, c, a_count, b_count, c_count FROM devices WHERE id = ${id}`;
  return rows[0] ?? { id, ...EMPTY };
}

/**
 * Apply button states to a device and return the new state.
 * Each of a/b/c is true (down), false (up) or null (unchanged). An up -> down
 * transition bumps that button's press count. One statement, so concurrent
 * requests for the same id cannot lose updates.
 */
export async function applyButtons(id, { a = null, b = null, c = null }) {
  await ensureSchema();
  const rows = await sql()`
    INSERT INTO devices AS d (id, a, b, c, a_count, b_count, c_count)
    VALUES (
      ${id},
      COALESCE(${a}::boolean, false), COALESCE(${b}::boolean, false), COALESCE(${c}::boolean, false),
      COALESCE(${a}::boolean, false)::int, COALESCE(${b}::boolean, false)::int, COALESCE(${c}::boolean, false)::int
    )
    ON CONFLICT (id) DO UPDATE SET
      a = COALESCE(${a}::boolean, d.a),
      b = COALESCE(${b}::boolean, d.b),
      c = COALESCE(${c}::boolean, d.c),
      a_count = d.a_count + (COALESCE(${a}::boolean, false) AND NOT d.a)::int,
      b_count = d.b_count + (COALESCE(${b}::boolean, false) AND NOT d.b)::int,
      c_count = d.c_count + (COALESCE(${c}::boolean, false) AND NOT d.c)::int,
      updated_at = now()
    RETURNING id, a, b, c, a_count, b_count, c_count`;
  return rows[0];
}

/** Close the connection pool (used by tests; functions keep it open between invocations). */
export async function closeDatabase() {
  await db?.pool.end();
  db = ready = undefined;
}
