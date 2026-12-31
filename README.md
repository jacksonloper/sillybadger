# sillybadger

One pet badger, looked after by everybody's badges. Each badge sends its button
presses to a Netlify function and gets back its 320x240 screen as a PNG. The
badger lives in Netlify Database (Postgres), and it's the same one for everyone.

## The game

| Button | What it does |
| --- | --- |
| A | Feed it |
| B | Play a game. This makes it tired and hungry |
| C | Put it down for a 20 second nap. Any other button wakes it, which is rude |
| Up | Clean up its messes, or pay it a compliment |
| Down | Open the prize screens. Down again is a surprise |

Each button has a tile beside it on the screen, placed for a Tufty 2350. A, B and C show the
need they fill up, a `!` means it needs doing, and a tile lights up when its button is pressed.
During a nap SLEEP stays lit, and the faint part of its meter shows where it's filling up to.

- It gets hungry, bored, tired and messy with time, whether or not anyone is looking.
- The grade in the corner is how well it's being looked after. Neglecting any one thing
  drags it down. The press that earns an A gets a special screen.
- Down twice is a surprise, and they sometimes happen when pressing A, B or Up too. There are 19 to find
  between all the devices, and one is very rare.
- If nobody presses anything for 3 days, it moves in with a raccoon.
- Down opens the prize screens, where the buttons do other things until you leave. Each
  badge goes through them by itself, and is back with the badger after 3 minutes without a press.
  - **New** gets the badger a prize, like a Yawning Igloo or a Running Ice Cream, if its grade
    is A or B and it hasn't had one in the last 5 minutes. An AI invents the prize and draws the
    badger with it. That takes about 15 seconds, and then any button opens it.
  - **Look** goes through the prizes it has, newest first.
- While its grade is A or B, every other press has a 1 in 20 chance of winning a prize too.
  The next press finds it.
- Every prize it has won is also in the cabinet at `/prizes`.

## API

`POST /api/screen` with a JSON body, once per button press:

```json
{ "id": "badger-01", "button": "up" }
```

- `id` (required): string of 1-64 characters, or a number, the same one every time for a badge.
  It's never shown. Only a hash of it is stored, to remember which prize screen the badge is on.
- `button` (required): one of `"a"`, `"b"`, `"c"`, `"up"`, `"down"`.

The response is a 320x240 `image/png` of the badger after that press. Bad input gets a 400 with a
JSON `{ "error": ... }` body.

`GET /api/screen?id=badger-01` returns the current screen without changing anything.
Badges should fetch it every 2 minutes so the screen keeps up with the badger; `llms.txt` tells them to.

```sh
curl -X POST https://<site>.netlify.app/api/screen \
  -d '{"id":"badger-01","button":"up"}' -o screen.png
```

`GET /api/prizes` returns the prizes as JSON, oldest first: `[{ "id": 1, "name": "Yawning Igloo",
"wonAt": "..." }]`. `GET /api/prizes?id=1` returns that prize's picture, a 160x77 PNG.

## Layout

- `netlify/functions/screen.mjs` - the function, served at `/api/screen`
- `netlify/functions/prizes.mjs` - the prizes, served at `/api/prizes`
- `public/prizes.html` - the prize cabinet, served at `/prizes`
- `src/flow.mjs` - the prize screens that Down opens
- `src/prize.mjs` - invents a prize and its picture, with Google's Gemini models
- `public/llms.txt` - API instructions for LLMs, served at `/llms.txt`; keep it in step with the API
- `src/handler.mjs` - request validation
- `src/pet.mjs` - the rules of the game
- `art/` - the badger's pictures, and the script that turns them into `src/scenes.mjs`.
  They were made once with OpenAI's image generator. Only prizes are made while it runs
- `tools/` - scripts for working on it, not used by the site
- `src/icons.mjs` - the little pictures for the buttons
- `src/jokes.mjs` - everything the badger can do and say. Add a line here to add a joke
- `src/state.mjs` - Netlify Database access (`@netlify/database`)
- `netlify/database/migrations/` - SQL migrations; Netlify applies them on each deploy
- `src/render.mjs`, `src/font.mjs`, `src/png.mjs` - drawing and PNG encoding, no native dependencies

## Deploy

1. In Netlify, add a new project and import this GitHub repo, deploying the
   `main` branch. No build command is needed; `netlify.toml` sets the rest.
2. Deploy. Because the project depends on `@netlify/database`, Netlify
   provisions a database, applies the migrations in
   `netlify/database/migrations/` and sets `NETLIFY_DB_URL` for the function.
   If the deploy does not create one, go to **Data & Storage > Database** in the
   project, choose **Create a database manually**, and redeploy.

There is no connection string to configure. The one environment variable is for prizes:
set `AISTUDIO_KEY` to a Google AI Studio API key, available to functions. Without it
everything else works, and the badger never wins anything.

## Local development

Needs Node 22.13+ and Netlify CLI 26+ (`npm install -g netlify-cli`).

```sh
netlify dev                           # serves the function with a local database
netlify database migrations apply     # in another terminal, whenever there's a new one
```

## Changing it

```sh
npm install         # the first time
npm run preview     # draws every screen into preview.html, to check by eye
npm run test:all    # runs every test, with its own temporary Postgres
```

Pushing to `main` publishes it, usually within a minute. Badges show the change the next
time they ask for a screen. `npm test` alone skips the database tests, unless `NETLIFY_DB_URL`
is a scratch Postgres database (they recreate its tables).

- To add a joke, add a line to `src/jokes.mjs`. The tests check that it fits.
- To add a picture, see `art/PROMPTS.md`.
- Prize names and pictures are whatever the AI makes of the instructions in `src/prize.mjs`.
  To change what prizes are like, change those. To take a prize out of the cabinet, delete
  its row from the `prizes` table.
- Keep players' names off the screen. The site is public, with no login.
