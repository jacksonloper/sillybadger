import { pressInFlow } from "./flow.mjs";
import { isAsleep, scene } from "./pet.mjs";
import { encodePng } from "./png.mjs";
import { PRIZE_H, PRIZE_W, renderFlow, renderScreen } from "./render.mjs";

export const BUTTONS = ["a", "b", "c", "up", "down"];

function error(status, message) {
  return Response.json({ error: message }, { status });
}

function parseId(value) {
  if (typeof value === "number" && Number.isFinite(value)) value = String(value);
  if (typeof value !== "string" || value.length === 0 || value.length > 64) return null;
  return value;
}

async function png(pet, store) {
  const now = Date.now();
  // A prize's picture isn't kept with the pet. If it can't be had, the badger just sits there
  const picture = scene(pet, now) === "prize" ? await store.getPrizePicture?.(pet.prize?.id).catch(() => null) : null;
  return asPng(renderScreen(pet, now, picture));
}

const asPng = (image) => new Response(image, { headers: { "content-type": "image/png", "cache-control": "no-store" } });

/** One of the prize screens, or the badger if the prize it was looking at has gone. */
async function flowPng(flow, store) {
  if (flow.mode !== "look") return asPng(renderFlow(flow, { count: await store.countPrizes() }));
  const [prize, count] = await Promise.all([store.getPrize(flow.number), store.countPrizes()]);
  return prize ? asPng(renderFlow(flow, { count, prize })) : png(await store.getPet(), store);
}

/**
 * Build the request handler around a state store: state.mjs, or for tests something with
 * at least getPet and pressButton.
 */
export function createHandler(store) {
  return async function handler(req, context) {
    if (req.method === "GET") {
      const id = parseId(new URL(req.url).searchParams.get("id"));
      if (!id) return error(400, '"id" query parameter is required (1-64 characters)');
      const flow = await store.getFlow?.(id);
      return flow ? flowPng(flow, store) : png(await store.getPet(), store);
    }
    if (req.method !== "POST") return error(405, "use POST with a JSON body");

    let body;
    try {
      body = await req.json();
    } catch {
      return error(400, "body must be valid JSON");
    }
    if (body === null || typeof body !== "object" || Array.isArray(body)) {
      return error(400, "body must be a JSON object");
    }

    const id = parseId(body.id);
    if (!id) return error(400, '"id" must be a string of 1-64 characters (or a number)');

    const button = typeof body.button === "string" ? body.button.toLowerCase() : null;
    if (!BUTTONS.includes(button)) {
      return error(400, '"button" must be one of "a", "b", "c", "up", "down"');
    }

    // Making a prize takes too long to keep the badge waiting, so it carries on after the reply
    const startMaking = () => context?.waitUntil?.(store.makePrize().catch((err) => console.error("no prize:", err)));

    // Down opens the prize screens, which have buttons of their own until the device leaves them
    const now = Date.now();
    const flow = await store.getFlow?.(id, now);
    if (flow) {
      const next = await pressInFlow(store, flow, button, now, startMaking);
      await store.setFlow(id, next.flow, now);
      if (next.flow) return flowPng(next.flow, store);
      if (!next.surprise) return png(await store.getPet(), store);
    } else if (button === "down" && store.setFlow) {
      const pet = await store.getPet();
      if (!pet.gone && !isAsleep(pet, now)) {
        const menu = { mode: "menu" };
        await store.setFlow(id, menu, now);
        return flowPng(menu, store);
      }
    }

    const pet = await store.pressButton(button);
    if (pet.wonPrize && store.makePrize) startMaking();
    return png(pet, store);
  };
}

/** Build the handler for the prize cabinet: a list as JSON, or with ?id= one prize's picture. */
export function createPrizesHandler(store) {
  return async function handler(req) {
    if (req.method !== "GET") return error(405, "use GET");
    const id = new URL(req.url).searchParams.get("id");
    if (id === null) return Response.json(await store.listPrizes(), { headers: { "cache-control": "no-store" } });
    const picture = /^\d{1,9}$/.test(id) ? await store.getPrizePicture(Number(id)) : null;
    if (!picture) return error(404, "there's no such prize");
    return new Response(encodePng(PRIZE_W, PRIZE_H, picture), {
      headers: { "content-type": "image/png", "cache-control": "public, max-age=31536000, immutable" },
    });
  };
}
