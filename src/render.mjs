import { inflateSync } from "node:zlib";
import { encodePng } from "./png.mjs";
import { glyph, GLYPH_W, GLYPH_H } from "./font.mjs";
import { grade, isAsleep, nap, prizeText, scene, SURPRISE_COUNT } from "./pet.mjs";
import { COLOURS as ICON_COLOURS, ICONS } from "./icons.mjs";
import { COLOURS, SCENES, SCENE_W } from "./scenes.mjs";

export const WIDTH = 320;
export const HEIGHT = 240;

const BG = [16, 18, 24];
const TEXT = [235, 238, 245];
const LIT = [255, 176, 32];
const RED = [214, 60, 60];
const TILE = [44, 46, 60];
const FILLING = [52, 74, 116];
export const PRIZE_W = SCENE_W; // prize pictures are the same size as the scenes
export const PRIZE_H = 77;
const SCENE_TOP = 10; // how much of the top of the scenes to leave out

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
  /** One of the pictures in scenes.mjs, at twice its size, without the first `left` pixels. */
  scene(name, left) {
    const data = inflateSync(Buffer.from(SCENES[name] ?? SCENES.content, "base64"));
    data.subarray(COLOURS * 3).forEach((colour, i) => {
      const x = (i % SCENE_W) * 2 - left;
      const y = Math.floor(i / SCENE_W) * 2 - SCENE_TOP;
      if (x < 0 || x >= SIDE_X || y < 0 || y >= SCENE_BOTTOM) return;
      this.rect(x, y, 2, 2, data.subarray(colour * 3, colour * 3 + 3));
    });
  }
  /** A prize's picture (RGB, PRIZE_W x PRIZE_H), drawn like a scene. */
  prize(rgb, left) {
    for (let i = 0; i < PRIZE_W * PRIZE_H; i++) {
      const x = (i % PRIZE_W) * 2 - left;
      const y = Math.floor(i / PRIZE_W) * 2 - SCENE_TOP;
      if (x >= 0 && x < SIDE_X && y >= 0 && y < SCENE_BOTTOM) this.rect(x, y, 2, 2, rgb.subarray(i * 3, i * 3 + 3));
    }
  }
  /** One of the pictures in icons.mjs, at twice its size unless told otherwise. */
  icon(name, left, top, scale = 2) {
    ICONS[name].forEach((row, y) => {
      [...row].forEach((letter, x) => {
        if (letter !== ".") this.rect(left + x * scale, top + y * scale, scale, scale, ICON_COLOURS[letter]);
      });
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
  cv.textCentered("You get", WIDTH / 2, 20, 5, TEXT);
  cv.textCentered("a grade of", WIDTH / 2, 66, 5, TEXT);
  cv.textCentered("A", WIDTH / 2, 116, 15, LIT);
  return encodePng(WIDTH, HEIGHT, cv.px);
}

export const TEXT_COLS = 21;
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

// Where the Tufty's buttons are beside its screen, measured from photos. A, B and C are
// underneath, and Up and Down are to the right.
const BUTTON_X = { a: 57, b: 157, c: 257 };
const BUTTON_Y = { up: 64, down: 164 };
const TILE_W = 96;
const TILES_TOP = 186;
const SIDE_X = 256; // the tiles for Up and Down go to the right of this
const SCENE_BOTTOM = 134;
const SCENE_LEFT = { football: 64, kite: 64, gone: 64 }; // where to crop from, if not the middle

/** What each button does at the moment, in words and pictures. */
function buttonTiles(pet, now) {
  const tiles = {
    a: { word: "Feed", icon: "pizza", colour: [255, 160, 64], need: "food" },
    b: { word: "Play", icon: "ball", colour: [110, 214, 110], need: "fun" },
    c: { word: "Sleep", icon: "moon", colour: [120, 172, 255], need: "rest" },
    up: pet.messes
      ? { word: "Tidy", icon: "broom", colour: LIT, alert: true }
      : { word: "Hug", icon: "heart", colour: [255, 120, 130] },
    down: { word: "Wow!", icon: "gift", colour: [255, 140, 200] },
  };
  if (isAsleep(pet, now)) {
    for (const tile of [tiles.a, tiles.b, tiles.up, tiles.down]) Object.assign(tile, { word: "Wake", icon: "bell", alert: false });
  }
  if (pet.gone) for (const tile of Object.values(tiles)) Object.assign(tile, { word: "Hug", icon: "heart", alert: false });
  return tiles;
}

/** A tile's background. It's filled in if its button was just pressed. */
function drawTile(cv, x, y, w, h, colour, pressed) {
  cv.rect(x, y, w, h, colour);
  if (!pressed) cv.rect(x + 2, y + 2, w - 4, h - 4, TILE);
}

function drawAlert(cv, x, y) {
  cv.rect(x, y, 14, 18, RED);
  cv.text("!", x + 2, y + 2, 2, TEXT);
}

/** A, B and C: what it does, and the need it fills up. If it's filling now, the rest is faint. */
function drawNeedTile(cv, cx, tile, level, pressed, quiet, fillingTo = 0) {
  const x = cx - TILE_W / 2;
  drawTile(cv, x, TILES_TOP, TILE_W, HEIGHT - TILES_TOP, tile.colour, pressed);
  const w = 24 + 5 + textWidth(tile.word, 2);
  cv.icon(tile.icon, Math.round(cx - w / 2), TILES_TOP + 4);
  cv.text(tile.word, Math.round(cx - w / 2) + 29, TILES_TOP + 10, 2, pressed ? BG : TEXT);
  cv.rect(x + 6, TILES_TOP + 31, TILE_W - 12, 12, BG);
  cv.rect(x + 8, TILES_TOP + 33, Math.round((TILE_W - 16) * fillingTo / 100), 8, FILLING);
  cv.rect(x + 8, TILES_TOP + 33, Math.round((TILE_W - 16) * level / 100), 8, level < 25 ? RED : tile.colour);
  for (let i = 0; i < 4; i++) cv.rect(cx - 6 + i * 2, HEIGHT - 9 + i * 2, 12 - i * 4, 2, pressed ? BG : tile.colour);
  if (level < 25 && !quiet) drawAlert(cv, x, TILES_TOP);
}

/** Up and Down: what it does, with the picture level with the button. */
function drawSideTile(cv, y, cy, tile, pressed) {
  const x = SIDE_X + 2;
  const w = WIDTH - x;
  drawTile(cv, x, y, w, 56, tile.colour, pressed);
  const iconFirst = cy < y + 28;
  cv.icon(tile.icon, x + 16, iconFirst ? y + 7 : y + 26);
  cv.text(tile.word, Math.round(x + (w - textWidth(tile.word, 2)) / 2), iconFirst ? y + 36 : y + 7, 2, pressed ? BG : TEXT);
  for (let i = 0; i < 4; i++) cv.rect(WIDTH - 11 + i * 2, cy - 6 + i * 2, 2, 12 - i * 4, pressed ? BG : tile.colour);
  if (tile.alert) drawAlert(cv, x, y);
}

/** A note in the corner of the picture. */
function drawBanner(cv, text, colour) {
  const w = textWidth(text, 2) + 12;
  cv.rect(SIDE_X - w, SCENE_BOTTOM - 22, w, 22, colour);
  cv.text(text, SIDE_X - w + 6, SCENE_BOTTOM - 18, 2, BG);
}

/**
 * Draw the screen: the pet, what just happened, and a tile beside each button. While it's
 * showing off a prize, `prizePicture` is that prize's picture.
 */
export function renderScreen(pet, now, prizePicture) {
  if (pet.gotAnA) return renderGradeA();
  const cv = new Canvas();
  cv.rect(0, 0, WIDTH, HEIGHT, BG);

  const name = scene(pet, now);
  const showsPrize = name === "prize" && prizePicture?.length === PRIZE_W * PRIZE_H * 3;
  if (showsPrize) cv.prize(prizePicture, (WIDTH - SIDE_X) / 2);
  else cv.scene(name, SCENE_LEFT[name] ?? (WIDTH - SIDE_X) / 2);
  const day = `Day ${Math.floor((now - pet.born) / 86400000) + 1}`;
  cv.rect(0, 0, textWidth(day, 2) + 10, 20, BG);
  cv.text(day, 5, 3, 2, TEXT);

  if (pet.isNew && now < pet.doneAt) {
    const count = pet.found.length;
    const banner = count === SURPRISE_COUNT ? `You found all ${count}!` : `New! ${count} of ${SURPRISE_COUNT}`;
    drawBanner(cv, banner, LIT);
  }

  if (name === "prize" && pet.prize?.number) drawBanner(cv, `Prize ${pet.prize.number}!`, LIT);

  const sleep = isAsleep(pet, now) && !pet.gone ? nap(pet, now) : null;
  if (sleep) drawBanner(cv, `Wakes in ${sleep.seconds} sec`, [120, 172, 255]);

  const lines = wrap(pet.text).slice(0, TEXT_ROWS);
  const top = (SCENE_BOTTOM + TILES_TOP) / 2 - lines.length * 8;
  lines.forEach((line, i) => cv.textCentered(line, SIDE_X / 2, top + i * 16, 2, TEXT));

  cv.textCentered(pet.gone ? "?" : grade(pet), (SIDE_X + WIDTH) / 2 + 1, 3, 4, LIT);
  const tiles = buttonTiles(pet, now);
  for (const [button, cx] of Object.entries(BUTTON_X)) {
    const level = pet.gone ? 0 : pet[tiles[button].need];
    const sleeping = sleep && button === "c"; // its tile stays lit, and its meter shows where it's going
    drawNeedTile(cv, cx, tiles[button], level, sleeping || pet.pressed === button, pet.gone || sleep, sleeping ? sleep.rest : 0);
  }
  drawSideTile(cv, 42, BUTTON_Y.up, tiles.up, pet.pressed === "up");
  drawSideTile(cv, 128, BUTTON_Y.down, tiles.down, pet.pressed === "down");
  return encodePng(WIDTH, HEIGHT, cv.px);
}

const GOLD = [255, 205, 70];
const GREY = [150, 154, 170];
const PINK = [255, 140, 200];

/** What the buttons do in each of the prize screens (see flow.mjs). */
const FLOW_TILES = {
  menu: {
    a: { word: "New", icon: "star", colour: GOLD },
    b: { word: "Look", icon: "cup", colour: [255, 160, 64] },
    c: { word: "Back", icon: "cross", colour: GREY },
    down: { word: "Wow!", icon: "gift", colour: PINK },
  },
  wait: {
    a: { word: "Open", icon: "gift", colour: PINK },
    b: { word: "Open", icon: "gift", colour: PINK },
    c: { word: "Open", icon: "gift", colour: PINK },
  },
  look: {
    a: { word: "Menu", icon: "cup", colour: GREY },
    b: { word: "Menu", icon: "cup", colour: GREY },
    c: { word: "Done", icon: "cross", colour: GREY },
    up: { word: "Next", icon: "next", colour: [120, 172, 255] },
    down: { word: "Back", icon: "last", colour: [120, 172, 255] },
  },
};

/**
 * Draw one of the prize screens. `count` is how many prizes there are, and `prize` is the
 * one being looked at: { name, picture }.
 */
export function renderFlow(flow, { count = 0, prize } = {}) {
  const cv = new Canvas();
  cv.rect(0, 0, WIDTH, HEIGHT, BG);
  let text = flow.note;
  if (flow.mode === "look") {
    cv.prize(prize.picture, (WIDTH - SIDE_X) / 2);
    drawBanner(cv, flow.isNew ? "New prize!" : `Prize ${flow.number} of ${count}`, LIT);
    text = flow.isNew ? prizeText(prize.name) : prize.name;
  } else {
    const waiting = flow.mode === "wait";
    cv.rect(0, 0, SIDE_X, SCENE_BOTTOM, TILE);
    cv.icon(waiting ? "gift" : "cup", 16, 31, 6);
    cv.text(waiting ? "WAIT.." : "PRIZES", 104, 38, 4, LIT);
    const under = waiting ? "It won one!" : count === 1 ? "1 so far" : `${count} so far`;
    cv.text(under, 104, 78, 2, TEXT);
    text ??= waiting ? "Wrapping its prize! Press any button to open it." : "Get a new prize, or look at its prizes?";
  }
  const lines = wrap(text).slice(0, TEXT_ROWS);
  const top = (SCENE_BOTTOM + TILES_TOP) / 2 - lines.length * 8;
  lines.forEach((line, i) => cv.textCentered(line, SIDE_X / 2, top + i * 16, 2, TEXT));

  const tiles = FLOW_TILES[flow.mode];
  for (const [button, cx] of Object.entries(BUTTON_X)) {
    const tile = tiles[button];
    const x = cx - TILE_W / 2;
    drawTile(cv, x, TILES_TOP, TILE_W, HEIGHT - TILES_TOP, tile.colour, false);
    const w = 24 + 5 + textWidth(tile.word, 2);
    cv.icon(tile.icon, Math.round(cx - w / 2), TILES_TOP + 12);
    cv.text(tile.word, Math.round(cx - w / 2) + 29, TILES_TOP + 18, 2, TEXT);
    for (let i = 0; i < 4; i++) cv.rect(cx - 6 + i * 2, HEIGHT - 9 + i * 2, 12 - i * 4, 2, tile.colour);
  }
  if (tiles.up) drawSideTile(cv, 42, BUTTON_Y.up, tiles.up, false);
  if (tiles.down) drawSideTile(cv, 128, BUTTON_Y.down, tiles.down, false);
  return encodePng(WIDTH, HEIGHT, cv.px);
}
