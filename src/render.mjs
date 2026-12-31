import { encodePng } from "./png.mjs";
import { glyph, GLYPH_W, GLYPH_H } from "./font.mjs";

export const WIDTH = 320;
export const HEIGHT = 240;

const BG = [16, 18, 24];
const BAR = [38, 44, 58];
const TEXT = [235, 238, 245];
const DIM = [130, 138, 155];
const UP = [52, 60, 78];
const DOWN = [255, 176, 32];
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

/**
 * Draw the screen for one device.
 * state: { id, a, b, c, a_count, b_count, c_count } - a/b/c are true when the button is down.
 */
export function renderScreen(state) {
  const cv = new Canvas();
  cv.rect(0, 0, WIDTH, HEIGHT, BG);

  cv.rect(0, 0, WIDTH, 34, BAR);
  let id = [...String(state.id)];
  if (id.length > 21) id = [...id.slice(0, 20), "."];
  cv.text(`ID: ${id.join("")}`, 10, 10, 2, TEXT);

  const boxW = 92;
  const gap = 11;
  const left = (WIDTH - (boxW * 3 + gap * 2)) / 2;
  ["a", "b", "c"].forEach((key, i) => {
    const down = Boolean(state[key]);
    const x = left + i * (boxW + gap);
    const cx = x + boxW / 2;
    cv.rect(x, 50, boxW, 130, down ? DOWN : UP);
    cv.textCentered(key, cx, 64, 8, down ? DARK : TEXT);
    cv.textCentered(down ? "DOWN" : "UP", cx, 140, 3, down ? DARK : DIM);
    cv.textCentered("PRESSES", cx, 192, 1, DIM);
    cv.textCentered(String(state[`${key}_count`] ?? 0), cx, 206, 3, TEXT);
  });

  return encodePng(WIDTH, HEIGHT, cv.px);
}
