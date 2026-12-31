// Draws every screen into preview.html, to check them by eye: npm run preview
import { writeFileSync } from "node:fs";
import { EVENTS, FOODS, GAMES, OUTFITS, RARE } from "../src/jokes.mjs";
import { catchUp, newPet, press } from "../src/pet.mjs";
import { renderScreen } from "../src/render.mjs";

const HOUR = 60 * 60 * 1000;
const now = Date.now();
const pet = newPet(now);
const noSurprise = () => 0.99;

const screens = { "just moved in": [pet, now] };
for (const button of ["a", "b", "c", "up", "down"]) screens[`pressed ${button}`] = [press(pet, button, now, noSurprise), now];
for (const hours of [9, 20, 30, 80]) screens[`ignored for ${hours} hours`] = [catchUp(pet, now + hours * HOUR), now + hours * HOUR];
for (const minutes of [2, 6, 9]) {
  const time = now + minutes * 60 * 1000;
  screens[`asleep for ${minutes} minutes`] = [catchUp(press({ ...pet, rest: 20 }, "c", now, noSurprise), time), time];
}
screens["earned an A"] = [{ ...pet, gotAnA: true }, now];
for (const [doing, lines] of Object.entries({ ...FOODS, ...GAMES, ...OUTFITS, ...EVENTS, ...RARE })) {
  for (const text of lines) screens[`${doing}: ${text}`] = [{ ...pet, doing, doneAt: now + 1, text }, now];
}

const figures = Object.entries(screens).map(([title, [state, time]]) => {
  const png = renderScreen(state, time).toString("base64");
  return `<figure><img src="data:image/png;base64,${png}"><figcaption>${title}</figcaption></figure>`;
});
const style = "body{display:flex;flex-wrap:wrap;font:14px sans-serif}figure{margin:8px;width:320px}";
writeFileSync(new URL("../preview.html", import.meta.url), `<!DOCTYPE html><meta charset="utf-8"><title>Every screen</title><style>${style}</style>${figures.join("")}`);
console.log(`Drew ${figures.length} screens. Open preview.html to see them.`);
