import test from "node:test";
import assert from "node:assert/strict";
import * as jokes from "../src/jokes.mjs";
import { catchUp, grade, isAsleep, newPet, press, scene, SURPRISE_COUNT } from "../src/pet.mjs";
import { renderScreen, TEXT_ROWS, wrap } from "../src/render.mjs";
import { SCENES } from "../src/scenes.mjs";

const HOUR = 60 * 60 * 1000;
const T = 1_000_000_000_000;
const noSurprise = () => 0.99;
const pet = (changes) => ({ ...newPet(T), ...changes });

test("feeding, playing and napping help, and time undoes it", () => {
  assert.ok(press(pet(), "x", "a", T).food > pet().food);
  assert.ok(press(pet(), "x", "b", T).fun > pet().fun);
  assert.ok(catchUp(press(pet(), "x", "c", T), T + HOUR / 6).rest > 95);
  const later = catchUp(pet(), T + 9 * HOUR);
  assert.ok(later.food < 55 && later.fun < 50 && later.rest < 70 && later.messes === 1);
  assert.equal(press(later, "x", "up", T + 9 * HOUR).messes, 0);
});

test("looking doesn't change how fast time passes", () => {
  let looked = pet();
  for (let h = 1; h <= 12; h++) looked = catchUp(looked, T + h * HOUR);
  const once = catchUp(pet(), T + 12 * HOUR);
  assert.equal(looked.messes, once.messes);
  assert.ok(Math.abs(looked.food - once.food) < 0.001);
});

test("a nap is worth the same whenever anyone looks", () => {
  const napping = press(pet(), "x", "c", T);
  const once = catchUp(napping, T + 24 * HOUR);
  const twice = catchUp(catchUp(napping, T + HOUR / 6), T + 24 * HOUR);
  assert.ok(Math.abs(once.rest - twice.rest) < 0.001);
});

test("a nap lasts until it's over or someone is rude", () => {
  const napping = press(pet(), "x", "c", T);
  assert.ok(isAsleep(napping, T + 1000) && !isAsleep(napping, T + HOUR));
  assert.ok(isAsleep(press(napping, "x", "c", T + 1000), T + 1000));
  const woken = press(napping, "x", "a", T + 1000);
  assert.ok(!isAsleep(woken, T + 1000) && woken.fun < napping.fun);
});

test("it leaves when ignored and comes back for an apology", () => {
  const gone = catchUp(pet(), T + 73 * HOUR);
  assert.ok(gone.gone);
  const back = press(pet(), "x", "down", T + 73 * HOUR);
  assert.ok(!back.gone && !back.messes && back.food === 50);
  assert.ok(!catchUp(back, T + 74 * HOUR).gone);
});

test("an A takes every kind of care, and is announced once, to whoever earned it", () => {
  let p = pet();
  for (let i = 0; i < 30; i++) p = press(p, "x", ["a", "up"][i % 2], T, noSurprise);
  assert.notEqual(grade(p), "A");
  p = press(pet(), "x", "a", T, noSurprise);
  p = press(p, "x", "b", T, noSurprise);
  p = press(p, "x", "c", T, noSurprise);
  assert.notEqual(grade(p), "A"); // it has to have its nap first
  const later = T + HOUR / 5;
  p = press(p, "matt", "up", later, noSurprise);
  assert.ok(p.gotAnA && grade(p) === "A");
  assert.ok(!catchUp(p, later).gotAnA);
  assert.ok(!press(p, "matt", "up", later, noSurprise).gotAnA);
  const hungry = catchUp(p, later + 8 * HOUR);
  assert.notEqual(grade(hungry), "A");
  p = hungry;
  for (const button of ["up", "a", "b", "b"]) p = press(p, "x", button, later + 8 * HOUR, noSurprise);
  assert.ok(p.hadAnA); // so it was announced again
});

test("a press that arrives late can't turn back time", () => {
  const p = press(pet({ messes: 1 }), "x", "up", T - HOUR);
  assert.ok(p.messAt === T && p.seen === T);
});

test("everything it can say fits on the screen", () => {
  const texts = Object.values(jokes).flatMap((group) => Object.values(group)).flat();
  const states = [pet(), pet({ rest: 5 }), pet({ rest: 95 }), pet({ gone: true })];
  for (const state of states) {
    for (const button of ["a", "b", "c", "up", "down"]) texts.push(press(state, "WHO", button, T).text);
  }
  texts.push(newPet(T).text, catchUp(pet(), T + 99 * HOUR).text);
  for (const text of texts) {
    assert.ok(text.length > 5 && !text.includes("undefined"), text);
    assert.ok(wrap(text.replaceAll("WHO", "W".repeat(10))).length <= TEXT_ROWS, text);
  }
});

test("odd names are cleaned up", () => {
  const whoosh = press(pet(), "hoy", "down", T, () => (Object.keys(jokes.EVENTS).indexOf("skateboard") + 7.5) / 18);
  assert.equal(whoosh.text, "WHOOSH! Look, hoy, no hands!");
  assert.match(press(pet(), "<b>hi!</b> there", "c", T).text, /^bhib-?/);
  assert.match(press(pet(), "123456789\u{10428}", "c", T).text, /^123456789 /);
  assert.match(press(pet(), "!!!", "c", T).text, /^Someone /);
  assert.ok(renderScreen(pet({ gotAnA: true }), T).length > 500);
});

test("each picture has its moment", () => {
  const moments = {
    content: pet(), asleep: press(pet(), "x", "c", T), hungry: pet({ food: 10 }), tired: pet({ rest: 5 }),
    sad: pet({ fun: 0, rest: 30, food: 30 }), messy: pet({ messes: 1 }), gone: pet({ gone: true }),
  };
  const { FOODS, GAMES, SURPRISES } = jokes;
  for (const doing of Object.keys({ ...FOODS, ...GAMES, ...SURPRISES })) moments[doing] = pet({ doing, doneAt: T + 1 });
  assert.deepEqual(Object.keys(moments).sort(), Object.keys(SCENES).sort());
  for (const [name, state] of Object.entries(moments)) {
    assert.equal(scene(state, T), name);
    assert.ok(renderScreen(state, T).length > 2000);
  }
  const fed = press(pet(), "x", "a", T, noSurprise);
  assert.ok(fed.doing in FOODS);
  assert.equal(scene(fed, T + HOUR / 30), "content"); // it stops eating
});

test("every surprise can be found, and is only new once", () => {
  let p = pet();
  let news = 0;
  for (let i = 0; i < 5000; i++) {
    const last = p.doing;
    p = press(p, "x", "down", T);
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
  assert.ok(press(pet(), "x", "a", T, always).isNew);
  assert.ok(!press(pet(), "x", "c", T, always).isNew);
  assert.ok(!press(pet({ napUntil: T + 1 }), "x", "a", T, always).isNew);
  assert.match(press(pet(), "x", "up", T + 73 * HOUR, always).text, /sorry/);
  const earned = press(pet({ food: 85, fun: 95, rest: 95 }), "x", "a", T, always);
  assert.ok(earned.gotAnA && !earned.isNew);
});

test("a badger from before there were surprises still works", () => {
  const { found, isNew, ...old } = pet({ doing: "eat", doneAt: T + 1000, hat: "crown" });
  assert.ok(renderScreen(catchUp(old, T), T).length > 2000);
  assert.ok(press(old, "x", "down", T).found.length === 1);
});
