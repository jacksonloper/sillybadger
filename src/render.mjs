import { inflateSync } from "node:zlib";
import { encodePng } from "./png.mjs";
import { glyph, GLYPH_W, GLYPH_H } from "./font.mjs";
import { grade, scene, SURPRISE_COUNT } from "./pet.mjs";
import { COLOURS, SCENES, SCENE_W } from "./scenes.mjs";

export const WIDTH = 320;
export const HEIGHT = 240;

const BG = [16, 18, 24];
const TEXT = [235, 238, 245];
const DIM = [130, 138, 155];
const LIT = [255, 176, 32];
const RED = [214, 60, 60];
const GREEN = [84, 190, 100];
const BAR_H = 26;

class Canvas {
  constructor() {
    this.px = new Uint8Array(WIDTH * HEIGHT * 3);
  }
  rect(x, y, w, h, [r, g, b]) {
    for (let yy = Math.max(0, y); yy < Math.min(HEIGHT, y + h); yy++) {
      for (let xx = Math.max(0, x); xx < Math.min(WIDTH, x + w); xx++) {
        const i = (yy * WIDTH + xx) * 3;
        this.px[i] = r;
        this.px[i + 1] = g;
        this.px[i + 2] = b;
      }
    }
  }
  /** One of the pictures in scenes.mjs, at twice its size. */
  scene(name, top) {
    const data = inflateSync(Buffer.from(SCENES[name] ?? SCENES.content, "base64"));
    data.subarray(COLOURS * 3).forEach((colour, i) => {
      const rgb = data.subarray(colour * 3, colour * 3 + 3);
      this.rect((i % SCENE_W) * 2, top + Math.floor(i / SCENE_W) * 2, 2, 2, rgb);
    });
  }
  text(str, x, y, scale, color) {
    for (const ch of str) {
      const rows = glyph(ch);
      for (let gy = 0; gy < GLYPH_H; gy++) {
        for (let gx = 0; gx < GLYPH_W; gx++) {
          if (rows[gy][gx] === "#") this.rect(x + gx * scale, y + gy * scale, scale, scale, color);
        }
      }
      x += (GLYPH_W + 1) * scale;
    }
  }
  textCentered(str, cx, y, scale, color) {
    this.text(str, Math.round(cx - textWidth(str, scale) / 2), y, scale, color);
  }
}

function textWidth(str, scale) {
  return ([...str].length * (GLYPH_W + 1) - 1) * scale;
}

function renderGradeA() {
  const cv = new Canvas();
  cv.rect(0, 0, WIDTH, HEIGHT, BG);
  cv.textCentered("Hoy gets", WIDTH / 2, 20, 5, TEXT);
  cv.textCentered("a grade of", WIDTH / 2, 66, 5, TEXT);
  cv.textCentered("A", WIDTH / 2, 116, 15, LIT);
  return encodePng(WIDTH, HEIGHT, cv.px);
}

const TEXT_COLS = 26;
export const TEXT_ROWS = 3;

/** Split text into lines of at most `width` characters. */
export function wrap(text, width = TEXT_COLS) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const line = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (line.length <= width) lines[lines.length - 1] = line;
    else lines.push(word);
  }
  return lines;
}

/** Draw the screen: the pet's needs, the pet, what just happened, and the buttons. */
export function renderScreen(pet, now) {
  if (pet.gotAnA) return renderGradeA();
  const cv = new Canvas();
  cv.rect(0, 0, WIDTH, HEIGHT, BG);
  ["food", "fun", "rest"].forEach((need, i) => {
    const x = 8 + i * 86;
    const level = pet.gone ? 0 : pet[need];
    cv.text(need, x, 4, 1, TEXT);
    cv.rect(x, 14, 76, 7, DIM);
    cv.rect(x, 14, Math.round(76 * level / 100), 7, level < 25 ? RED : level < 50 ? LIT : GREEN);
  });
  cv.text(pet.gone ? "?" : grade(pet), 290, 3, 3, LIT);

  cv.scene(scene(pet, now), BAR_H);
  const day = `Day ${Math.floor((now - pet.born) / 86400000) + 1}`;
  cv.rect(0, BAR_H, textWidth(day, 2) + 14, 24, BG);
  cv.text(day, 8, 31, 2, TEXT);

  if (pet.isNew && now < pet.doneAt) {
    const count = pet.found.length;
    const banner = count === SURPRISE_COUNT ? `You found all ${count}!` : `New! ${count} of ${SURPRISE_COUNT}`;
    const w = textWidth(banner, 2) + 12;
    cv.rect(WIDTH - w, 158, w, 22, LIT);
    cv.text(banner, WIDTH - w + 6, 162, 2, BG);
  }

  const lines = wrap(pet.text).slice(0, TEXT_ROWS);
  const top = 207 - lines.length * 8;
  lines.forEach((line, i) => cv.textCentered(line, WIDTH / 2, top + i * 16, 2, TEXT));
  cv.textCentered("A feed  B play  C nap  Up clean  Down ???", WIDTH / 2, 232, 1, DIM);
  return encodePng(WIDTH, HEIGHT, cv.px);
}
