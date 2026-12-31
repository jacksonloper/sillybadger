# sillybadger

A Netlify function that takes button states for a device and returns its
320x240 screen as a PNG. Per-device state lives in Netlify DB (Postgres).

## API

`POST /api/screen` with a JSON body:

```json
{ "id": "badger-01", "a": "down", "b": "up", "c": "up" }
```

- `id` (required): string of 1-64 characters, or a number. Each id has its own state.
- `a`, `b`, `c` (optional): `"up"` or `"down"` (`false` / `true` also work).
  A button left out keeps its stored state.

The response is a 320x240 `image/png` showing each button's state and how many
times it has been pressed (an up -> down change counts as one press). Bad input
gets a 400 with a JSON `{ "error": ... }` body.

`GET /api/screen?id=badger-01` returns the current screen without changing anything.

```sh
curl -X POST https://<site>.netlify.app/api/screen \
  -d '{"id":"badger-01","a":"down"}' -o screen.png
```

## Layout

- `netlify/functions/screen.mjs` - the function, served at `/api/screen`
- `src/handler.mjs` - request validation
- `src/state.mjs` - Netlify DB access (`@netlify/db`); creates the `devices` table on first use
- `src/render.mjs`, `src/font.mjs`, `src/png.mjs` - drawing and PNG encoding, no native dependencies

## Deploy

Link the repo to a Netlify site and enable Netlify DB for it. The function reads
the connection string from `NETLIFY_DB_URL`, which Netlify sets.

## Test

The tests need a Postgres database:

```sh
NETLIFY_DB_URL=postgres://user:pass@localhost:5432/db npm test
```
