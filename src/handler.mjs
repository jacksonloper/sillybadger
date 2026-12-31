import { renderScreen } from "./render.mjs";

export const BUTTONS = ["a", "b", "c", "up", "down"];

function error(status, message) {
  return Response.json({ error: message }, { status });
}

function parseId(value) {
  if (typeof value === "number" && Number.isFinite(value)) value = String(value);
  if (typeof value !== "string" || value.length === 0 || value.length > 64) return null;
  return value;
}

function png(pet) {
  return new Response(renderScreen(pet, Date.now()), {
    headers: { "content-type": "image/png", "cache-control": "no-store" },
  });
}

/** Build the request handler around a state store ({ getPet, pressButton }). */
export function createHandler(store) {
  return async function handler(req) {
    if (req.method === "GET") {
      const id = parseId(new URL(req.url).searchParams.get("id"));
      if (!id) return error(400, '"id" query parameter is required (1-64 characters)');
      return png(await store.getPet());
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

    return png(await store.pressButton(id, button));
  };
}
