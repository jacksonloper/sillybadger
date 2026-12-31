// The rules of the game: one badger, looked after by every device. No drawing or
// storage here. Times are in milliseconds.
import {
  BEDTIMES, COMPLIMENTS, DREAMS, EVENTS, FOODS, GAMES, OUTFITS, RARE, SURPRISES, TIDIED, TOO_FULL, WAKE_UPS,
} from "./jokes.mjs";

const HOUR = 60 * 60 * 1000;
const NAP = 10 * 60 * 1000;
const NAP_REST = 45; // gained over a whole nap
const GONE_AFTER = 72 * HOUR; // without a press before it moves out
const MESS_EVERY = 8 * HOUR;
const MAX_MESSES = 4;
const BUSY = 60 * 1000; // how long it goes on doing something
const LOSS_PER_HOUR = { food: 2, fun: 2.5, rest: 1.5 };

const SURPRISE_CHANCE = 1 / 6; // when feeding, playing or being nice. Down always gets one
const RARE_CHANCE = 1 / 25; // of a surprise being a rare one

const clamp = (n) => Math.max(0, Math.min(100, n));
const pick = (list, random) => list[Math.floor(random() * list.length)];
const name = (id) => id.replace(/[^A-Za-z0-9-]/g, "").slice(0, 10) || "Someone";

export function newPet(now) {
  return {
    born: now, seen: now, food: 55, fun: 50, rest: 70, messes: 0, messAt: now, napUntil: 0, hat: "none",
    doing: null, doneAt: 0, found: [], isNew: false,
    text: "A badger moved in! It's yours to look after.", hadAnA: false, gotAnA: false,
  };
}

/** The pet as it is now, after whatever has happened since it was last seen. */
export function catchUp(pet, now) {
  const hours = Math.max(0, now - pet.seen) / HOUR;
  const napped = Math.max(0, Math.min(now, pet.napUntil) - pet.seen);
  const newMesses = Math.floor(Math.max(0, now - pet.messAt) / MESS_EVERY);
  const next = {
    ...pet,
    seen: Math.max(now, pet.seen),
    messes: Math.min(MAX_MESSES, pet.messes + newMesses),
    messAt: pet.messAt + newMesses * MESS_EVERY,
    gone: pet.gone || now - pet.seen > GONE_AFTER,
    found: pet.found ?? [],
    gotAnA: false, // only shown to whoever pressed the button
  };
  for (const need in LOSS_PER_HOUR) next[need] = clamp(pet[need] - LOSS_PER_HOUR[need] * hours);
  const rested = clamp(pet.rest + (napped / NAP) * NAP_REST);
  next.rest = clamp(rested - LOSS_PER_HOUR.rest * (hours - napped / HOUR));
  next.hadAnA = pet.hadAnA && grade(next) === "A";
  if (next.gone) next.text = "It went to live with a raccoon! Press a button to say sorry.";
  return next;
}

/** How many surprises there are to find. */
export const SURPRISE_COUNT = Object.keys(SURPRISES).length;

export const isAsleep = (pet, now) => now < pet.napUntil;

/** Which picture in scenes.mjs shows how it's doing. The most urgent thing wins. */
export function scene(pet, now) {
  if (pet.gone) return "gone";
  if (isAsleep(pet, now)) return "asleep";
  if (now < pet.doneAt) return pet.doing;
  if (pet.food < 25) return "hungry";
  if (pet.rest < 15) return "tired";
  if (pet.messes) return "messy";
  if (grade(pet) > "C") return "sad";
  return pet.hat === "none" ? "content" : pet.hat;
}

export function grade(pet) {
  const needs = [pet.food, pet.fun, pet.rest];
  const average = (needs[0] + needs[1] + needs[2]) / 3;
  const score = (average + Math.min(...needs)) / 2 - pet.messes * 8; // one neglected need drags it down
  return score >= 75 ? "A" : score >= 60 ? "B" : score >= 40 ? "C" : score >= 20 ? "D" : "F";
}

/** The pet after a device presses a button. */
export function press(before, id, button, now, random = Math.random) {
  now = Math.max(now, before.seen); // another press may have got in first
  const pet = catchUp(before, now);
  const who = name(id);
  const add = (need, amount) => (pet[need] = clamp(pet[need] + amount));
  const say = (lines) => (pet.text = pick(lines, random).replace(/\bWHO\b/g, who));
  /** Do one of these things for a while, but not the same as last time. */
  const start = (things) => {
    pet.doing = pick(Object.keys(things).filter((thing) => thing !== pet.doing), random);
    pet.doneAt = now + BUSY;
    say(things[pet.doing]);
  };
  const surprise = () => {
    const rare = random() < RARE_CHANCE && !(pet.doing in RARE);
    start(rare ? RARE : { ...OUTFITS, ...EVENTS });
    if (pet.doing in OUTFITS) pet.hat = pet.doing;
    pet.isNew = !pet.found.includes(pet.doing);
    if (pet.isNew) pet.found = [...pet.found, pet.doing];
  };
  pet.doneAt = 0;
  pet.isNew = false;
  const canSurprise = !pet.gone && !isAsleep(pet, now) && ["a", "b", "up"].includes(button);

  if (pet.gone) {
    Object.assign(pet, { gone: false, food: 50, fun: 50, rest: 50, messes: 0, messAt: now, napUntil: 0 });
    pet.text = `${who} said sorry. It came back, with the raccoon's TV!`;
  } else if (isAsleep(pet, now)) {
    if (button === "c") {
      say(DREAMS);
    } else {
      pet.napUntil = 0;
      add("fun", -10);
      say(WAKE_UPS);
    }
  } else if (button === "a") {
    if (pet.food > 90) {
      add("fun", -5);
      say(TOO_FULL);
    } else {
      start(FOODS);
    }
    add("food", 30);
  } else if (button === "b") {
    if (pet.rest < 15) {
      pet.text = `Too sleepy to play. It fell over on ${who}!`;
    } else {
      add("fun", 25);
      add("rest", -8);
      add("food", -5);
      start(GAMES);
    }
  } else if (button === "c") {
    if (pet.rest > 90) {
      pet.text = `${who} said bedtime. It said NO!`;
    } else {
      pet.napUntil = now + NAP;
      say(BEDTIMES);
    }
  } else if (button === "up") {
    if (pet.messes) {
      say(TIDIED);
      Object.assign(pet, { messes: 0, messAt: now });
      add("fun", 10);
    } else {
      if (pet.fun < 60) add("fun", 4); // flattery only goes so far
      say(COMPLIMENTS);
    }
  } else {
    surprise();
  }
  const isAnA = grade(pet) === "A";
  pet.gotAnA = isAnA && !pet.hadAnA;
  pet.hadAnA = isAnA;
  if (canSurprise && !pet.gotAnA && random() < SURPRISE_CHANCE) surprise();
  return pet;
}
