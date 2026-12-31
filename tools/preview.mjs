// Draws every screen into preview.html, to check them by eye: npm run preview
import { writeFileSync } from "node:fs";
import { EVENTS, FOODS, GAMES, OUTFITS, RARE } from "../src/jokes.mjs";
import { catchUp, newPet, press } from "../src/pet.mjs";
import { PRIZE_H, PRIZE_W, renderFlow, renderScreen } from "../src/render.mjs";

const HOUR = 60 * 60 * 1000;
const now = Date.now();
const pet = newPet(now);
const noSurprise = () => 0.99;

const screens = { "just moved in": [pet, now] };
for (const button of ["a", "b", "c", "up", "down"]) screens[`pressed ${button}`] = [press(pet, button, now, noSurprise), now];
for (const hours of [9, 20, 30, 80]) screens[`ignored for ${hours} hours`] = [catchUp(pet, now + hours * HOUR), now + hours * HOUR];
for (const seconds of [4, 12, 18]) {
  const time = now + seconds * 1000;
  screens[`asleep for ${seconds} seconds`] = [catchUp(press({ ...pet, rest: 20 }, "c", now, noSurprise), time), time];
}
screens["earned an A"] = [{ ...pet, gotAnA: true }, now];
for (const [doing, lines] of Object.entries({ ...FOODS, ...GAMES, ...OUTFITS, ...EVENTS, ...RARE })) {
  for (const text of lines) screens[`${doing}: ${text}`] = [{ ...pet, doing, doneAt: now + 1, text }, now];
}
const prize = { id: 1, name: "Golden Sock Trophy", number: 12 };
const stripes = Buffer.from({ length: PRIZE_W * PRIZE_H * 3 }, (_, i) => (Math.floor(i / 3) % PRIZE_W < 80 ? 60 : 180)); // real ones are in the database
screens["found a prize"] = [press({ ...pet, prizeWaiting: prize }, "up", now, noSurprise), now, stripes];
for (const flow of [
  { mode: "menu" }, { mode: "menu", note: "It needs an A or B to win a prize. Look after it!" }, { mode: "wait" },
  { mode: "wait", note: "Nearly ready! Press again." }, { mode: "look", number: 12, isNew: true }, { mode: "look", number: 3 },
]) screens[`prize screens: ${flow.mode}${flow.note ? ", " + flow.note : flow.isNew ? ", new" : ""}`] = [flow];

const figures = Object.entries(screens).map(([title, [state, time, picture]]) => {
  const png = (state.mode ? renderFlow(state, { count: 12, prize: { name: prize.name, picture: stripes } }) : renderScreen(state, time, picture)).toString("base64");
  return `<figure><img src="data:image/png;base64,${png}"><figcaption>${title}</figcaption></figure>`;
});
const style = "body{display:flex;flex-wrap:wrap;font:14px sans-serif}figure{margin:8px;width:320px}";
writeFileSync(new URL("../preview.html", import.meta.url), `<!DOCTYPE html><meta charset="utf-8"><title>Every screen</title><style>${style}</style>${figures.join("")}`);
console.log(`Drew ${figures.length} screens. Open preview.html to see them.`);
