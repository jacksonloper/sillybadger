import test from "node:test";
import assert from "node:assert/strict";
import * as jokes from "../src/jokes.mjs";
import { askForPrize, catchUp, grade, isAsleep, nap, newPet, press, scene, SURPRISE_COUNT } from "../src/pet.mjs";
import { pressInFlow } from "../src/flow.mjs";
import { createHandler, createPrizesHandler } from "../src/handler.mjs";
import { decodePng, encodePng } from "../src/png.mjs";
import { readPicture, shrink, tidyName } from "../src/prize.mjs";
import { PRIZE_H, PRIZE_W, renderFlow, renderScreen, TEXT_ROWS, wrap } from "../src/render.mjs";
import { SCENES } from "../src/scenes.mjs";

const HOUR = 60 * 60 * 1000;
const T = 1_000_000_000_000;
const noSurprise = () => 0.99;
const pet = (changes) => ({ ...newPet(T), ...changes });

test("feeding, playing and napping help, and time undoes it", () => {
  assert.ok(press(pet(), "a", T).food > pet().food);
  assert.ok(press(pet(), "b", T).fun > pet().fun);
  assert.ok(catchUp(press(pet(), "c", T), T + HOUR / 6).rest > 95);
  const later = catchUp(pet(), T + 9 * HOUR);
  assert.ok(later.food < 55 && later.fun < 50 && later.rest < 70 && later.messes === 1);
  assert.equal(press(later, "up", T + 9 * HOUR).messes, 0);
});

test("looking doesn't change how fast time passes", () => {
  let looked = pet();
  for (let h = 1; h <= 12; h++) looked = catchUp(looked, T + h * HOUR);
  const once = catchUp(pet(), T + 12 * HOUR);
  assert.equal(looked.messes, once.messes);
  assert.ok(Math.abs(looked.food - once.food) < 0.001);
});

test("a nap is worth the same whenever anyone looks", () => {
  const napping = press(pet(), "c", T);
  const once = catchUp(napping, T + 24 * HOUR);
  const twice = catchUp(catchUp(napping, T + HOUR / 6), T + 24 * HOUR);
  assert.ok(Math.abs(once.rest - twice.rest) < 0.001);
});

test("a nap lasts until it's over or someone is rude", () => {
  const napping = press(pet(), "c", T);
  assert.ok(isAsleep(napping, T + 1000) && !isAsleep(napping, T + HOUR));
  assert.ok(isAsleep(press(napping, "c", T + 1000), T + 1000));
  const woken = press(napping, "a", T + 1000);
  assert.ok(!isAsleep(woken, T + 1000) && woken.fun < napping.fun);
});

test("it leaves when ignored and comes back for an apology", () => {
  const gone = catchUp(pet(), T + 73 * HOUR);
  assert.ok(gone.gone);
  const back = press(pet(), "down", T + 73 * HOUR);
  assert.ok(!back.gone && !back.messes && back.food === 50);
  assert.ok(!catchUp(back, T + 74 * HOUR).gone);
});

test("an A takes every kind of care, and is announced once, to whoever earned it", () => {
  let p = pet();
  for (let i = 0; i < 30; i++) p = press(p, ["a", "up"][i % 2], T, noSurprise);
  assert.notEqual(grade(p), "A");
  p = press(pet(), "a", T, noSurprise);
  p = press(p, "b", T, noSurprise);
  p = press(p, "c", T, noSurprise);
  assert.notEqual(grade(p), "A"); // it has to have its nap first
  const later = T + HOUR / 5;
  p = press(p, "up", later, noSurprise);
  assert.ok(p.gotAnA && grade(p) === "A");
  assert.ok(!catchUp(p, later).gotAnA);
  assert.ok(!press(p, "up", later, noSurprise).gotAnA);
  const hungry = catchUp(p, later + 8 * HOUR);
  assert.notEqual(grade(hungry), "A");
  p = hungry;
  for (const button of ["up", "a", "b", "b"]) p = press(p, button, later + 8 * HOUR, noSurprise);
  assert.ok(p.hadAnA); // so it was announced again
});

test("a press that arrives late can't turn back time", () => {
  const p = press(pet({ messes: 1 }), "up", T - HOUR);
  assert.ok(p.messAt === T && p.seen === T);
});

test("everything it can say fits on the screen", () => {
  const texts = Object.values(jokes).flatMap((group) => Object.values(group)).flat();
  const states = [pet(), pet({ rest: 5 }), pet({ rest: 95 }), pet({ gone: true })];
  for (const state of states) {
    for (const button of ["a", "b", "c", "up", "down"]) texts.push(press(state, button, T).text);
  }
  texts.push(newPet(T).text, catchUp(pet(), T + 99 * HOUR).text);
  for (const text of texts) {
    assert.ok(text.length > 5 && !text.includes("undefined"), text);
    assert.ok(wrap(text).length <= TEXT_ROWS, text);
  }
});

test("each picture has its moment", () => {
  const moments = {
    content: pet(), asleep: press(pet(), "c", T), hungry: pet({ food: 10 }), tired: pet({ rest: 5 }),
    sad: pet({ fun: 0, rest: 30, food: 30 }), messy: pet({ messes: 1 }), gone: pet({ gone: true }),
  };
  const { FOODS, GAMES, SURPRISES } = jokes;
  for (const doing of Object.keys({ ...FOODS, ...GAMES, ...SURPRISES })) moments[doing] = pet({ doing, doneAt: T + 1 });
  assert.deepEqual(Object.keys(moments).sort(), Object.keys(SCENES).sort());
  for (const [name, state] of Object.entries(moments)) {
    assert.equal(scene(state, T), name);
    assert.ok(renderScreen(state, T).length > 2000);
  }
  const fed = press(pet(), "a", T, noSurprise);
  assert.ok(fed.doing in FOODS);
  assert.equal(scene(fed, T + HOUR / 30), "content"); // it stops eating
});

test("every surprise can be found, and is only new once", () => {
  let p = pet();
  let news = 0;
  for (let i = 0; i < 5000; i++) {
    const last = p.doing;
    p = press(p, "down", T);
    assert.notEqual(p.doing, last); // never the same twice running
    if (p.isNew) news++;
  }
  assert.equal(news, SURPRISE_COUNT);
  assert.equal(p.found.length, SURPRISE_COUNT);
  assert.ok(p.hat in jokes.OUTFITS);
  assert.ok(renderScreen({ ...p, isNew: true }, T).length > 2000);
});

test("surprises turn up on other buttons, but don't hide anything important", () => {
  const always = () => 0;
  assert.ok(press(pet(), "a", T, always).isNew);
  assert.ok(!press(pet(), "c", T, always).isNew);
  assert.ok(!press(pet({ napUntil: T + 1 }), "a", T, always).isNew);
  assert.match(press(pet(), "up", T + 73 * HOUR, always).text, /sorry/);
  const earned = press(pet({ food: 85, fun: 95, rest: 95 }), "a", T, always);
  assert.ok(earned.gotAnA && !earned.isNew);
  assert.ok(renderScreen(earned, T).length > 500);
  assert.ok(jokes.TOO_FULL.includes(press(pet({ food: 95 }), "a", T, always).text));
  assert.ok(jokes.TOO_SLEEPY.includes(press(pet({ rest: 5 }), "b", T, always).text));
  assert.notEqual(press(pet({ doing: "gold" }), "b", T, always).doing, "gold");
});

test("only the press that caused it lights up a button", () => {
  const p = press(pet(), "b", T, noSurprise);
  assert.equal(p.pressed, "b");
  assert.equal(catchUp(p, T).pressed, null);
  assert.notDeepEqual(renderScreen(p, T), renderScreen(catchUp(p, T), T));
});

test("a badger from before there were surprises still works", () => {
  const { found, isNew, ...old } = pet({ doing: "eat", doneAt: T + 1000, hat: "crown" });
  assert.ok(renderScreen(catchUp(old, T), T).length > 2000);
  assert.ok(press(old, "down", T).found.length === 1);
});

test("a nap counts down to the rest it promised", () => {
  const napping = press(pet({ rest: 20 }), "c", T, noSurprise);
  assert.deepEqual(nap(napping, T), { seconds: 20, rest: 65 });
  const halfway = catchUp(napping, T + 10000);
  assert.equal(nap(halfway, T + 10000).seconds, 10);
  assert.ok(Math.abs(nap(halfway, T + 10000).rest - 65) < 0.001);
  const again = press(halfway, "c", T + 10000, noSurprise); // changes nothing
  assert.equal(again.napUntil, napping.napUntil);
  assert.ok(Math.abs(catchUp(again, T + 20000).rest - 65) < 0.001);
});

test("a prize is only won while it's well, and one at a time", () => {
  const always = () => 0;
  const well = pet({ food: 90, fun: 90, rest: 90, hadAnA: true });
  const won = press(well, "up", T, always);
  assert.ok(won.wonPrize && !catchUp(won, T).wonPrize);
  assert.ok(!press(won, "up", T + 1000, always).wonPrize); // that one is still being made
  assert.ok(press(won, "up", T + HOUR / 6, always).wonPrize); // it never turned up
  assert.ok(!press(well, "up", T, noSurprise).wonPrize);
  assert.ok(!press(pet({ food: 30, fun: 30, rest: 30 }), "up", T, always).wonPrize);
  assert.ok(!press(well, "up", T + 73 * HOUR, always).wonPrize);
  assert.ok(!press(pet({ ...well, rest: 50 }), "c", T, always).wonPrize);
});

test("a prize waits for the next press that finds it awake", () => {
  const prize = { id: 7, name: "Golden Sock Trophy", number: 3 };
  const waiting = pet({ prizeWaiting: prize });
  const asleep = press(waiting, "c", T, noSurprise);
  assert.deepEqual(asleep.prizeWaiting, prize);
  const shown = press(waiting, "a", T, () => 0);
  assert.equal(scene(shown, T), "prize");
  assert.ok(shown.text.includes(prize.name) && !shown.prizeWaiting && !shown.isNew && !shown.wonPrize);
  assert.ok(shown.food > waiting.food); // the press still counts
  const picture = Buffer.alloc(PRIZE_W * PRIZE_H * 3, 200);
  assert.notDeepEqual(renderScreen(shown, T, picture), renderScreen(shown, T, null));
  assert.ok(renderScreen(shown, T, Buffer.alloc(5)).length > 2000);
  assert.notEqual(scene(shown, T + HOUR), "prize");
});

test("a prize's name has to fit on the screen", () => {
  assert.equal(tidyName(" Best Burp Medal! "), "Best Burp Medal");
  assert.equal(tidyName("Señor’s  Cup"), "Seor's Cup");
  assert.equal(tidyName("The Extraordinarily Magnificent Trophy Of Everlasting Wiggles"), null);
  assert.equal(tidyName("Supercalifragilisticexpialidocious"), null);
  assert.equal(tidyName(""), null);
  assert.equal(tidyName(5), null);
});

test("pictures of any shape are read and shrunk to fit", () => {
  const big = { width: 400, height: 300, rgb: Buffer.alloc(400 * 300 * 3, 90) };
  big.rgb.fill(250, 0, 400 * 20 * 3); // a stripe along the top, which gets cropped off
  const read = readPicture(encodePng(big.width, big.height, big.rgb));
  assert.deepEqual(read, big);
  const small = shrink(read);
  assert.equal(small.length, PRIZE_W * PRIZE_H * 3);
  assert.ok(small.every((value) => value === 90));
  assert.throws(() => decodePng(Buffer.alloc(64)));
});

test("the press that wins a prize has it made, and the cabinet shows them", async () => {
  let made = 0;
  let waited = 0;
  const picture = Buffer.alloc(PRIZE_W * PRIZE_H * 3, 7);
  const store = {
    pressButton: async () => pet({ wonPrize: made === 0 }),
    makePrize: async () => { made++; },
    listPrizes: async () => [{ id: 1, name: "Best Burp Medal", wonAt: "2026-01-01T00:00:00.000Z" }],
    getPrizePicture: async (id) => (id === 1 ? picture : null),
  };
  const post = () => new Request("http://x/api/screen", { method: "POST", body: '{"id":1,"button":"a"}' });
  const context = { waitUntil: () => waited++ };
  assert.equal((await createHandler(store)(post(), context)).status, 200);
  assert.equal((await createHandler(store)(post(), context)).status, 200);
  assert.deepEqual([made, waited], [1, 1]);

  const cabinet = createPrizesHandler(store);
  assert.equal((await (await cabinet(new Request("http://x/api/prizes"))).json())[0].name, "Best Burp Medal");
  const res = await cabinet(new Request("http://x/api/prizes?id=1"));
  assert.deepEqual(decodePng(Buffer.from(await res.arrayBuffer())).rgb, picture);
  assert.equal((await cabinet(new Request("http://x/api/prizes?id=2"))).status, 404);
  assert.equal((await cabinet(new Request("http://x/api/prizes?id=1;drop"))).status, 404);
});

test("asking for a prize works when it's well, and not too often", () => {
  const well = pet({ food: 90, fun: 90, rest: 90 });
  const asked = askForPrize(well, T);
  assert.deepEqual([asked.answer, asked.pet.prizeAsked], ["ok", T]);
  assert.equal(askForPrize(asked.pet, T + 30000).answer, "making");
  assert.deepEqual(askForPrize(asked.pet, T + 120000), { pet: catchUp(asked.pet, T + 120000), answer: "soon", minutes: 3 });
  assert.equal(askForPrize(asked.pet, T + 6 * 60000).answer, "ok");
  assert.equal(askForPrize(pet({ food: 30, fun: 30, rest: 30 }), T).answer, "unwell");
  assert.equal(askForPrize(well, T + 80 * HOUR).answer, "unwell");
  const prize = { id: 4, name: "Flying Bike", number: 2 };
  assert.deepEqual(askForPrize(pet({ prizeWaiting: prize }), T).prize, prize);
});

/** A pretend state.mjs, and a device going through the prize screens with it. */
function prizeScreens({ prizes = [], answer = "ok" } = {}) {
  const picture = Buffer.alloc(PRIZE_W * PRIZE_H * 3, 7);
  const made = { started: 0, taken: [], pressed: [] };
  let flow = null;
  const store = {
    prizes,
    getPet: async () => pet(),
    pressButton: async (button) => (made.pressed.push(button), pet()),
    makePrize: async () => { made.started++; },
    askForPrize: async () => ({ answer, minutes: 4, prize: { id: 30, number: 3 } }),
    takePrize: async (id) => { made.taken.push(id); },
    countPrizes: async () => prizes.length,
    getPrize: async (number) => (prizes[number - 1] ? { id: number * 10, name: prizes[number - 1], picture } : null),
    getFlow: async () => flow,
    setFlow: async (id, next) => { flow = next; },
  };
  const handler = createHandler(store);
  const press = async (button) => {
    const res = await handler(new Request("http://x/api/screen", { method: "POST", body: JSON.stringify({ id: 1, button }) }), { waitUntil() {} });
    assert.equal(res.status, 200);
    assert.equal(Buffer.from(await res.arrayBuffer()).readUInt32BE(16), 320);
    assert.equal((await handler(new Request("http://x/api/screen?id=1"))).status, 200);
    return flow;
  };
  return { press, made, store };
}

test("Down opens the prize screens, which have their own buttons", async () => {
  const { press, made } = prizeScreens({ prizes: ["Flying Bike", "Asleep Donut", "Yawning Igloo"] });
  assert.deepEqual(await press("down"), { mode: "menu" });
  assert.deepEqual(await press("b"), { mode: "look", number: 3 }); // the newest first
  assert.equal((await press("up")).number, 2);
  assert.equal((await press("up")).number, 1);
  assert.equal((await press("up")).number, 3);
  assert.equal((await press("down")).number, 1);
  assert.equal((await press("a")).mode, "menu");
  assert.equal(await press("c"), null);
  assert.deepEqual(made.pressed, []); // none of that was done to the badger

  await press("a");
  await press("down");
  assert.equal(await press("down"), null); // twice is a surprise, as Down always used to be
  assert.deepEqual(made.pressed, ["a", "down"]);
  await press("down");
  await press("b");
  assert.equal(await press("c"), null);
  assert.deepEqual(made.pressed, ["a", "down"]);
});

test("a new prize is waited for, and opened with any button", async () => {
  const { press, made, store } = prizeScreens({ prizes: ["Flying Bike"] });
  await press("down");
  const waiting = await press("a");
  assert.deepEqual([waiting.mode, waiting.had, made.started], ["wait", 1, 1]);
  assert.match((await press("b")).note, /Nearly/);
  store.prizes.push("Asleep Donut");
  assert.deepEqual(await press("up"), { mode: "look", number: 2, isNew: true });
  assert.deepEqual(made.taken, [20]);
  assert.deepEqual(made.pressed, []);

  const lost = { mode: "wait", asked: T, had: 5 };
  assert.match((await pressInFlow(store, lost, "a", T + 120000)).flow.note, /lost/);
});

test("the prize screens say why there's no new prize", async () => {
  for (const [answer, says] of [["unwell", /A or B/], ["soon", /4 min/], ["none", /No new prizes/]]) {
    const { press, made } = prizeScreens({ answer });
    await press("down");
    const flow = await press("a");
    assert.equal(flow.mode, "menu");
    assert.match(flow.note, says);
    assert.ok(wrap(flow.note).length <= TEXT_ROWS && made.started === 0);
    assert.match((await press("b")).note, /No prizes yet/);
  }
  const { press, made } = prizeScreens({ answer: "ready", prizes: ["a", "b", "c"] });
  await press("down");
  assert.deepEqual(await press("a"), { mode: "look", number: 3, isNew: true }); // one was already waiting
  assert.deepEqual([made.taken, made.started], [[30], 0]);
  assert.ok(renderFlow({ mode: "wait" }).length > 1000);
});

test("Down still wakes it and says sorry, without opening anything", async () => {
  for (const state of [pet({ napUntil: Date.now() + 60000 }), pet({ gone: true })]) {
    const { press, made, store } = prizeScreens();
    store.getPet = async () => state;
    assert.equal(await press("down"), null);
    assert.deepEqual(made.pressed, ["down"]);
  }
});
