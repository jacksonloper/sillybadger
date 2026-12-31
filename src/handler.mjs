import { renderScreen } from "./render.mjs";

const BUTTONS = ["a", "b", "c"];

function error(status, message) {
  return Response.json({ error: message }, { status });
}

function parseId(value) {
  if (typeof value === "number" && Number.isFinite(value)) value = String(value);
  if (typeof value !== "string" || value.length === 0 || value.length > 64) return null;
  return value;
}

/** "down" / "up" (or true / false) -> true / false; missing -> null; anything else -> undefined. */
function parseButton(value) {
  if (value === undefined || value === null) return null;
  if (value === true || value === false) return value;
  if (typeof value === "string") {
    const v = value.toLowerCase();
    if (v === "down") return true;
    if (v === "up") return false;
  }
  return undefined;
}

function png(state) {
  return new Response(renderScreen(state), {
    headers: { "content-type": "image/png", "cache-control": "no-store" },
  });
}

/** Build the request handler around a state store ({ getState, applyButtons }). */
export function createHandler(store) {
  return async function handler(req) {
    if (req.method === "GET") {
      const id = parseId(new URL(req.url).searchParams.get("id"));
      if (!id) return error(400, '"id" query parameter is required (1-64 characters)');
      return png(await store.getState(id));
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

    const buttons = {};
    for (const key of BUTTONS) {
      const parsed = parseButton(body[key]);
      if (parsed === undefined) return error(400, `"${key}" must be "up" or "down"`);
      buttons[key] = parsed;
    }

    return png(await store.applyButtons(id, buttons));
  };
}
