// The rules of the game: one badger, looked after by every device. No drawing or
// storage here. Times are in milliseconds.

const HOUR = 60 * 60 * 1000;
const NAP = 10 * 60 * 1000;
const NAP_REST = 45; // gained over a whole nap
const GONE_AFTER = 72 * HOUR; // without a press before it moves out
const MESS_EVERY = 8 * HOUR;
const MAX_MESSES = 4;
const BUSY = 60 * 1000; // how long it goes on eating or playing
const LOSS_PER_HOUR = { food: 2, fun: 2.5, rest: 1.5 };

export const HATS = ["none", "party", "top", "crown"];

const PIZZAS = [
  "a pizza", "a pizza with nine worms", "your homework, on a pizza", "a sock pizza. It liked it",
  "cold pizza from Tuesday", "a pizza with one single pea", "your pizza. Yes, yours",
  "a birthday pizza. Not its birthday",
];
const SONGS = [
  "a drum solo. The neighbours moved", "a duet. It says you were the problem", "jazz. Nobody asked for jazz",
  "the same song nine times", "a wedding. They want a refund", "a lullaby. Loudly", "one note. It took a bow",
];
const PRAISE = ["It knows", "It blushed", "It wants that in writing", "It said the same about itself"];
const TRICKS = [
  "It did a backflip. Nobody saw", "It sneezed glitter", "It is telling everyone your secrets",
  "It joined a band", "It voted. Twice", "It has started a podcast", "It bought a boat with your card",
];

const clamp = (n) => Math.max(0, Math.min(100, n));
const pick = (list, random) => list[Math.floor(random() * list.length)];
const name = (id) => id.replace(/[^A-Za-z0-9-]/g, "").slice(0, 10) || "Someone";

export function newPet(now) {
  return {
    born: now, seen: now, food: 55, fun: 50, rest: 70, messes: 0, messAt: now, napUntil: 0, hat: "none",
    doing: null, doneAt: 0,
    text: "A badger has moved in. It is yours now. All of yours.", hadAnA: false, gotAnA: false,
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
    gotAnA: false, // only shown to whoever pressed the button
  };
  for (const need in LOSS_PER_HOUR) next[need] = clamp(pet[need] - LOSS_PER_HOUR[need] * hours);
  const rested = clamp(pet.rest + (napped / NAP) * NAP_REST);
  next.rest = clamp(rested - LOSS_PER_HOUR.rest * (hours - napped / HOUR));
  next.hadAnA = pet.hadAnA && grade(next) === "A";
  if (next.gone) next.text = "It moved in with a raccoon. Press any button to say sorry.";
  return next;
}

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
  const start = (doing) => Object.assign(pet, { doing, doneAt: now + BUSY });
  pet.doneAt = 0;

  if (pet.gone) {
    Object.assign(pet, { gone: false, food: 50, fun: 50, rest: 50, messes: 0, messAt: now, napUntil: 0 });
    pet.text = `${who} said sorry. It came back, and brought the raccoon's TV.`;
  } else if (isAsleep(pet, now)) {
    if (button === "c") {
      pet.text = `Shh, ${who}. It is asleep.`;
    } else {
      pet.napUntil = 0;
      add("fun", -10);
      pet.text = `${who} woke it up. Rude.`;
    }
  } else if (button === "a") {
    if (pet.food > 90) {
      add("fun", -5);
      pet.text = `${who} fed it again. It burped for a full minute.`;
    } else {
      pet.text = `${who} fed it ${pick(PIZZAS, random)}.`;
    }
    add("food", 30);
    start("eat");
  } else if (button === "b") {
    if (pet.rest < 15) {
      pet.text = `Too tired to play. It fell over on ${who}.`;
    } else {
      add("fun", 25);
      add("rest", -8);
      add("food", -5);
      start("play");
      pet.text = `${who} played ${pick(SONGS, random)}.`;
    }
  } else if (button === "c") {
    if (pet.rest > 90) {
      pet.text = `${who} said bedtime. It said no.`;
    } else {
      pet.napUntil = now + NAP;
      pet.text = `${who} tucked it in. Good night.`;
    }
  } else if (button === "up") {
    if (pet.messes) {
      pet.text = `${who} cleaned up ${pet.messes === 1 ? "a mess" : `${pet.messes} messes`}. What a hero.`;
      Object.assign(pet, { messes: 0, messAt: now });
      add("fun", 10);
    } else {
      if (pet.fun < 60) add("fun", 4); // flattery only goes so far
      pet.text = `${who} called it pretty. ${pick(PRAISE, random)}.`;
    }
  } else if (random() < 0.5) {
    pet.hat = pick(HATS.filter((hat) => hat !== pet.hat), random);
    pet.text = pet.hat === "none" ? `${who} took its hat. It will remember this.` : `${who} gave it a new hat. Fancy.`;
  } else {
    pet.text = `${pick(TRICKS, random)}. Thanks, ${who}.`;
  }

  const isAnA = grade(pet) === "A";
  pet.gotAnA = isAnA && !pet.hadAnA;
  pet.hadAnA = isAnA;
  return pet;
}
