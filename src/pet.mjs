// The rules of the game: one badger, looked after by every device. No drawing or
// storage here. Times are in milliseconds.
import {
  BEDTIMES, CAME_BACK, COMPLIMENTS, DREAMS, EVENTS, FOODS, GAMES, MOVED_IN, MOVED_OUT, NOT_SLEEPY, OUTFITS, RARE,
  SURPRISES, TIDIED, TOO_FULL, TOO_SLEEPY, WAKE_UPS,
} from "./jokes.mjs";

const HOUR = 60 * 60 * 1000;
const NAP = 20 * 1000; // short, so a small child can wait for it
const NAP_REST = 45; // gained over a whole nap
const GONE_AFTER = 72 * HOUR; // without a press before it moves out
const MESS_EVERY = 8 * HOUR;
const MAX_MESSES = 4;
const BUSY = 60 * 1000; // how long it goes on doing something
const LOSS_PER_HOUR = { food: 2, fun: 2.5, rest: 1.5 };

const SURPRISE_CHANCE = 1 / 6; // when feeding, playing or being nice. Down always gets one
const RARE_CHANCE = 1 / 25; // of a surprise being a rare one
const PRIZE_CHANCE = 1 / 20; // of a press winning a prize, while it's being looked after well
const PRIZE_WAIT = 5 * 60 * 1000; // after one is won, before another can be. They cost money to make
export const PRIZE_MAKING = 90 * 1000; // if it isn't made by then, it won't be

const clamp = (n) => Math.max(0, Math.min(100, n));
const pick = (list, random) => list[Math.floor(random() * list.length)];

export function newPet(now) {
  return {
    born: now, seen: now, food: 55, fun: 50, rest: 70, messes: 0, messAt: now, napUntil: 0, hat: "none",
    doing: null, doneAt: 0, found: [], isNew: false,
    text: MOVED_IN[0], hadAnA: false, gotAnA: false,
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
    pressed: null, // like gotAnA
    gotAnA: false, // only shown to whoever pressed the button
    wonPrize: false, // only true for the press that won it, so it's only made once
  };
  for (const need in LOSS_PER_HOUR) next[need] = clamp(pet[need] - LOSS_PER_HOUR[need] * hours);
  const rested = clamp(pet.rest + (napped / NAP) * NAP_REST);
  next.rest = clamp(rested - LOSS_PER_HOUR.rest * (hours - napped / HOUR));
  next.hadAnA = pet.hadAnA && grade(next) === "A";
  if (next.gone) next.text = MOVED_OUT[0];
  return next;
}

/** How many surprises there are to find. */
export const SURPRISE_COUNT = Object.keys(SURPRISES).length;

export const isAsleep = (pet, now) => now < pet.napUntil;

/** While it's asleep: how long is left, and how rested it will be if it's left alone. */
export function nap(pet, now) {
  const left = pet.napUntil - now;
  return { seconds: Math.ceil(left / 1000), rest: clamp(pet.rest + (left / NAP) * NAP_REST) };
}

/**
 * Somebody asks for a prize in the prize screens. Gives the pet afterwards and an answer:
 * "ok" if one should be made now, "ready" if one was waiting, "making", "unwell" or "soon".
 */
export function askForPrize(before, now) {
  const pet = catchUp(before, Math.max(now, before.seen));
  const since = now - pet.prizeAsked;
  if (pet.prizeWaiting) return { pet, answer: "ready", prize: pet.prizeWaiting };
  if (since < PRIZE_MAKING) return { pet, answer: "making", asked: pet.prizeAsked };
  if (pet.gone || grade(pet) > "B") return { pet, answer: "unwell" };
  if (since < PRIZE_WAIT) return { pet, answer: "soon", minutes: Math.ceil((PRIZE_WAIT - since) / 60000) };
  return { pet: { ...pet, prizeAsked: now }, answer: "ok" };
}

export const prizeText = (name) => `It won a prize! ${name}`;

/** Which picture in scenes.mjs shows how it's doing. The most urgent thing wins. */
export function scene(pet, now) {
  if (pet.gone) return "gone";
  if (isAsleep(pet, now)) return "asleep";
  if (now < pet.doneAt) return pet.doing; // "prize" isn't in scenes.mjs: its picture is in the database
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
export function press(before, button, now, random = Math.random) {
  now = Math.max(now, before.seen); // another press may have got in first
  const pet = catchUp(before, now);
  const last = before.doing;
  const add = (need, amount) => (pet[need] = clamp(pet[need] + amount));
  const say = (lines) => (pet.text = pick(lines, random));
  /** Do one of these things for a while, but not the same as last time. */
  const start = (things) => {
    pet.doing = pick(Object.keys(things).filter((thing) => thing !== pet.doing && thing !== last), random);
    pet.doneAt = now + BUSY;
    say(things[pet.doing]);
  };
  const surprise = () => {
    const rare = random() < RARE_CHANCE && !(last in RARE);
    start(rare ? RARE : { ...OUTFITS, ...EVENTS });
    if (pet.doing in OUTFITS) pet.hat = pet.doing;
    pet.isNew = !pet.found.includes(pet.doing);
    if (pet.isNew) pet.found = [...pet.found, pet.doing];
  };
  pet.doneAt = 0;
  pet.pressed = button;
  pet.isNew = false;
  const canSurprise = !pet.gone && !isAsleep(pet, now) && ["a", "b", "up"].includes(button);

  if (pet.gone) {
    Object.assign(pet, { gone: false, food: 50, fun: 50, rest: 50, messes: 0, messAt: now, napUntil: 0 });
    say(CAME_BACK);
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
      say(TOO_SLEEPY);
    } else {
      add("fun", 25);
      add("rest", -8);
      add("food", -5);
      start(GAMES);
    }
  } else if (button === "c") {
    if (pet.rest > 90) {
      say(NOT_SLEEPY);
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
  const wentWell = now < pet.doneAt || button === "up"; // not too full or too sleepy
  if (canSurprise && wentWell && !pet.gotAnA && random() < SURPRISE_CHANCE) surprise();

  // Prizes are made by src/prize.mjs, which takes a while. A press wins one, and a later
  // press finds it waiting. `prize` is { id, name, number }.
  const awake = !pet.gone && !isAsleep(pet, now);
  if (pet.prizeWaiting && awake && !pet.gotAnA) {
    Object.assign(pet, { prize: pet.prizeWaiting, prizeWaiting: null, doing: "prize", doneAt: now + BUSY, isNew: false });
    pet.text = prizeText(pet.prize.name);
  } else if (awake && grade(pet) <= "B" && !pet.prizeWaiting && !(now - pet.prizeAsked < PRIZE_WAIT) && random() < PRIZE_CHANCE) {
    pet.prizeAsked = now;
    pet.wonPrize = true;
  }
  return pet;
}
