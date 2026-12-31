import { encodePng } from "./png.mjs";
import { glyph, GLYPH_W, GLYPH_H } from "./font.mjs";

export const WIDTH = 320;
export const HEIGHT = 240;

const BG = [16, 18, 24];
const BAR = [38, 44, 58];
const TEXT = [235, 238, 245];
const DIM = [130, 138, 155];
const IDLE = [52, 60, 78];
const LIT = [255, 176, 32];
const DARK = [16, 18, 24];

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

/**
 * Draw the screen for one device.
 * state: { id, last_button, a_count, b_count, c_count, up_count, down_count }
 * After "a", that's a message. Otherwise it's the press counts, with the most
 * recently pressed button highlighted.
 */
export function renderScreen(state) {
  if (state.last_button === "a") return renderGradeA();

  const cv = new Canvas();
  cv.rect(0, 0, WIDTH, HEIGHT, BG);

  cv.rect(0, 0, WIDTH, 34, BAR);
  let id = [...String(state.id)];
  if (id.length > 21) id = [...id.slice(0, 20), "."];
  cv.text(`ID: ${id.join("")}`, 10, 10, 2, TEXT);

  const box = (key, x, y, w, h) => {
    const lit = state.last_button === key;
    const cx = Math.round(x + w / 2);
    cv.rect(x, y, w, h, lit ? LIT : IDLE);
    cv.textCentered(key, cx, y + 12, 5, lit ? DARK : TEXT);
    cv.textCentered(String(state[`${key}_count`] ?? 0), cx, y + 58, 3, lit ? DARK : DIM);
  };

  const m = 11; // margin and gap
  const h = 88;
  const w3 = (WIDTH - m * 4) / 3;
  ["a", "b", "c"].forEach((key, i) => box(key, m + i * (w3 + m), 44, w3, h));
  const w2 = (WIDTH - m * 3) / 2; // 143.5: boxes land on whole pixels below
  ["up", "down"].forEach((key, i) => box(key, m + i * Math.ceil(w2 + m), 44 + h + m, Math.floor(w2), h));

  return encodePng(WIDTH, HEIGHT, cv.px);
}
