// Invents a prize for the badger: a name, and a picture of the badger with it. This is the
// only part of the site that uses AI. It needs a Google AI Studio key in AISTUDIO_KEY.
import { inflateSync } from "node:zlib";
import jpeg from "jpeg-js";
import { glyph } from "./font.mjs";
import { decodePng, encodePng } from "./png.mjs";
import { prizeText } from "./pet.mjs";
import { PRIZE_H, PRIZE_W, TEXT_COLS, TEXT_ROWS, wrap } from "./render.mjs";
import { COLOURS, SCENES } from "./scenes.mjs";

const API = "https://generativelanguage.googleapis.com/v1beta/models";
const WRITER = "gemini-flash-latest";
const PAINTER = "gemini-3.1-flash-image";
export { PRIZE_H, PRIZE_W };

// Left to itself the writer invents much the same prize every time, so it's told what
// letters to start with
const LETTERS = "ABCDEFGHIJKLMNOPRSTUVWYZ";
const pick = (list, random) => list[Math.floor(random() * list.length)];

/** A name the screen can show, or null if it can't be made to fit. */
export function tidyName(name) {
  if (typeof name !== "string") return null;
  const tidy = [...name.replace(/[‘’]/g, "'").trim().replace(/[.!]+$/, "")]
    .filter((ch) => glyph(ch) !== glyph("?")).join("").replace(/\s+/g, " ");
  const lines = wrap(prizeText(tidy));
  const fits = lines.length <= TEXT_ROWS && lines.every((line) => line.length <= TEXT_COLS);
  return tidy.length >= 3 && fits ? tidy : null;
}

async function ask(model, key, parts, generationConfig) {
  const res = await fetch(`${API}/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ contents: [{ parts }], generationConfig }),
    signal: AbortSignal.timeout(40000),
  });
  if (!res.ok) throw new Error(`${model} said ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()).candidates?.[0]?.content?.parts ?? [];
}

/** One of the pictures in scenes.mjs as a PNG, to show the painter what the badger looks like. */
function scenePng(name) {
  const data = inflateSync(Buffer.from(SCENES[name], "base64"));
  const rgb = Buffer.alloc(PRIZE_W * PRIZE_H * 3);
  data.subarray(COLOURS * 3).forEach((colour, i) => data.copy(rgb, i * 3, colour * 3, colour * 3 + 3));
  return encodePng(PRIZE_W, PRIZE_H, rgb);
}

/** Read a JPEG or a PNG into { width, height, rgb }. The painter sends either. */
export function readPicture(file) {
  if (file[0] !== 0xff) return decodePng(file);
  const { width, height, data } = jpeg.decode(file, { useTArray: true, formatAsRGBA: false });
  return { width, height, rgb: data };
}

/** Shrink a picture to the size of a scene, keeping the middle if it's the wrong shape. */
export function shrink({ width, height, rgb }) {
  const scale = Math.min(width / PRIZE_W, height / PRIZE_H);
  const left = (width - PRIZE_W * scale) / 2;
  const top = (height - PRIZE_H * scale) / 2;
  const out = Buffer.alloc(PRIZE_W * PRIZE_H * 3);
  for (let y = 0; y < PRIZE_H; y++) {
    for (let x = 0; x < PRIZE_W; x++) {
      const sum = [0, 0, 0];
      let count = 0;
      for (let yy = Math.floor(top + y * scale); yy < Math.max(Math.floor(top + (y + 1) * scale), Math.floor(top + y * scale) + 1); yy++) {
        for (let xx = Math.floor(left + x * scale); xx < Math.max(Math.floor(left + (x + 1) * scale), Math.floor(left + x * scale) + 1); xx++) {
          for (let c = 0; c < 3; c++) sum[c] += rgb[(yy * width + xx) * 3 + c];
          count++;
        }
      }
      for (let c = 0; c < 3; c++) out[(y * PRIZE_W + x) * 3 + c] = Math.round(sum[c] / count);
    }
  }
  return out;
}

/**
 * Invent a prize that isn't one of `taken`. Gives { name, picture }, where the picture is
 * PRIZE_W x PRIZE_H of RGB.
 */
export async function inventPrize(key, taken = [], random = Math.random) {
  const [written] = await ask(WRITER, key, [{
    text: `A pet badger in a game for young children has been looked after so well that it has won a prize. Invent the prize.
The prize is a surprising thing, named with a describing word and then what it is, like "Flying Bike", "Dreaming Crocodile", "Invisible Sandwich" or "Singing Wellies". It can be an animal, a machine, food, a toy, a plant, clothes, weather, furniture or anything else, and the describing word should be one you wouldn't expect for it.
This time the describing word starts with ${pick(LETTERS, random)} and the thing starts with ${pick(LETTERS, random)}.
Make it silly, warm and right for a 4 year old, using words a 4 year old knows: nothing scary, rude or grown-up, and no names of real people, places or brands.
"name" is those two words (three at most): at most 24 characters, using only letters, spaces, hyphens and apostrophes.
"looks" is one sentence saying what the prize looks like, for an artist to draw.
It must not be any of these, which it has already won: ${JSON.stringify(taken.slice(-40))}.`,
  }], {
    temperature: 1.2,
    responseMimeType: "application/json",
    responseSchema: { type: "OBJECT", properties: { name: { type: "STRING" }, looks: { type: "STRING" } }, required: ["name", "looks"] },
  });
  const { name: raw, looks } = JSON.parse(written?.text ?? "{}");
  const name = tidyName(raw);
  if (!name || typeof looks !== "string") throw new Error(`can't use the prize ${JSON.stringify(raw)}`);
  if (taken.some((old) => old.toLowerCase() === name.toLowerCase())) throw new Error(`it already has the prize ${name}`);

  const painted = await ask(PAINTER, key, [
    { inlineData: { mimeType: "image/png", data: scenePng("content").toString("base64") } },
    {
      text: `Draw a new picture in exactly the style of this one: charming 16-bit pixel art with a limited palette and crisp, chunky pixels, readable at a tiny size. It stars exactly the same badger (white face, two black eye stripes, round ears, grey fur, black belly), in the same room with a plain teal wall and a wooden floor.
The badger has just won a prize, which is next to it: a ${name}. ${looks}
The badger is delighted with it, and there is a little confetti. The prize is big and easy to make out.
The badger and the prize are whole, and in the middle of the picture with space all around them. Funny, warm and right for a young child. No words, letters or numbers anywhere, and no border.`,
    },
  ], { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "16:9" } });
  const image = painted.find((part) => part.inlineData)?.inlineData;
  if (!image) throw new Error("the painter didn't send a picture");
  return { name, picture: shrink(readPicture(Buffer.from(image.data, "base64"))) };
}
