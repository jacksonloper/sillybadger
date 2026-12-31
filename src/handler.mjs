import { scene } from "./pet.mjs";
import { encodePng } from "./png.mjs";
import { PRIZE_H, PRIZE_W, renderScreen } from "./render.mjs";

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
  return new Response(renderScreen(pet, now, picture), {
    headers: { "content-type": "image/png", "cache-control": "no-store" },
  });
}

/**
 * Build the request handler around a state store ({ getPet, pressButton, and for prizes
 * makePrize and getPrizePicture }).
 */
export function createHandler(store) {
  return async function handler(req, context) {
    if (req.method === "GET") {
      const id = parseId(new URL(req.url).searchParams.get("id"));
      if (!id) return error(400, '"id" query parameter is required (1-64 characters)');
      return png(await store.getPet(), store);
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

    const pet = await store.pressButton(button);
    if (pet.wonPrize && store.makePrize) {
      // Making it takes too long to keep the badge waiting, so it carries on after the reply
      const making = store.makePrize().catch((err) => console.error("no prize:", err));
      context?.waitUntil?.(making);
    }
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
