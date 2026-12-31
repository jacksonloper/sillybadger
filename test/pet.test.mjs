import test from "node:test";
import assert from "node:assert/strict";
import { catchUp, grade, isAsleep, newPet, press, scene } from "../src/pet.mjs";
import { renderScreen, TEXT_ROWS, wrap } from "../src/render.mjs";
import { SCENES } from "../src/scenes.mjs";

const HOUR = 60 * 60 * 1000;
const T = 1_000_000_000_000;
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
  for (let i = 0; i < 30; i++) p = press(p, "x", ["a", "up"][i % 2], T, () => 0);
  assert.notEqual(grade(p), "A");
  p = press(pet(), "x", "a", T, () => 0);
  p = press(p, "x", "b", T, () => 0);
  p = press(p, "x", "c", T, () => 0);
  assert.notEqual(grade(p), "A"); // it has to have its nap first
  const later = T + HOUR / 5;
  p = press(p, "matt", "up", later, () => 0);
  assert.ok(p.gotAnA && grade(p) === "A");
  assert.ok(!catchUp(p, later).gotAnA);
  assert.ok(!press(p, "matt", "up", later, () => 0).gotAnA);
  const hungry = catchUp(p, later + 8 * HOUR);
  assert.notEqual(grade(hungry), "A");
  p = hungry;
  for (const button of ["up", "a", "b", "b"]) p = press(p, "x", button, later + 8 * HOUR, () => 0);
  assert.ok(p.hadAnA); // so it was announced again
});

test("a press that arrives late can't turn back time", () => {
  const p = press(pet({ messes: 1 }), "x", "up", T - HOUR);
  assert.ok(p.messAt === T && p.seen === T);
});

test("everything it can say fits on the screen", () => {
  const states = [pet(), pet({ food: 95 }), pet({ rest: 5 }), pet({ rest: 95 }), pet({ messes: 1 }),
    pet({ messes: 4 }), pet({ napUntil: T + 1 }), pet({ gone: true }), pet({ hat: "crown" })];
  for (const state of states) {
    for (const button of ["a", "b", "c", "up", "down"]) {
      for (let i = 0; i < 100; i++) {
        // The first number can choose between a hat and a trick, the second picks which
        for (const first of [i / 100, 0]) {
          const numbers = [first, i / 100];
          const after = press(state, "W".repeat(64), button, T, () => numbers.shift());
          assert.ok(wrap(after.text).length <= TEXT_ROWS, after.text);
          assert.ok(!after.text.includes("undefined"), after.text);
        }
      }
    }
  }
  for (const text of [newPet(T).text, catchUp(pet(), T + 99 * HOUR).text]) {
    assert.ok(wrap(text).length <= TEXT_ROWS, text);
  }
});

test("odd names are cleaned up", () => {
  assert.match(press(pet(), "<b>hi!</b> there", "c", T).text, /^bhib-?/);
  assert.match(press(pet(), "123456789\u{10428}", "c", T).text, /^123456789 /);
  assert.match(press(pet(), "!!!", "c", T).text, /^Someone /);
  assert.ok(renderScreen(pet({ gotAnA: true }), T).length > 500);
});

test("each picture has its moment", () => {
  const after = (button, changes) => press(pet(changes), "x", button, T, () => 0);
  const moments = {
    content: pet(), eat: after("a"), play: after("b"), asleep: after("c"), hungry: pet({ food: 10 }),
    sad: pet({ fun: 0, rest: 30, food: 30 }), tired: pet({ rest: 5 }), messy: pet({ messes: 1 }),
    party: pet({ hat: "party" }), top: pet({ hat: "top" }), crown: pet({ hat: "crown" }), gone: pet({ gone: true }),
  };
  assert.deepEqual(Object.keys(moments).sort(), Object.keys(SCENES).sort());
  for (const [name, state] of Object.entries(moments)) {
    assert.equal(scene(state, T), name);
    assert.ok(renderScreen(state, T).length > 2000);
  }
  assert.equal(scene(after("a"), T + HOUR / 30), "content"); // it stops eating
});
