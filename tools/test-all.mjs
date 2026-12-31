// Runs every test, including the database ones, with a temporary Postgres: npm run test:all
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";

const port = await new Promise((resolve) => {
  const server = createServer().listen(0, "127.0.0.1", () => {
    const free = server.address().port;
    server.close(() => resolve(free));
  });
});
const databaseDir = mkdtempSync(join(tmpdir(), "sillybadger-"));
const login = { user: "test", password: "test" }; // only for this temporary database
const asRoot = process.getuid?.() === 0; // Postgres won't run as root, so it gets a user of its own
const pg = new EmbeddedPostgres({ databaseDir, port, ...login, persistent: false, createPostgresUser: asRoot, onLog() {}, onError() {} });
try {
  await pg.initialise();
  await pg.start();
  await pg.createDatabase("test");
  const env = { ...process.env, NETLIFY_DB_URL: `postgres://test:test@localhost:${port}/test` };
  const cwd = new URL("..", import.meta.url);
  process.exitCode = spawnSync("npm", ["test"], { cwd, env, stdio: "inherit" }).status ?? 1;
} finally {
  await pg.stop();
  rmSync(databaseDir, { recursive: true, force: true });
}
