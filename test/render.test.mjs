import test from "node:test";
import assert from "node:assert/strict";
import { renderScreen } from "../src/render.mjs";

const screen = (last_button, a_count = 1) =>
  renderScreen({ id: "x", last_button, a_count, b_count: 0, c_count: 0, up_count: 0, down_count: 0 });

test("pressing a shows the message instead of the counts", () => {
  assert.ok(screen("a", 1).equals(screen("a", 2)));
  for (const button of [null, "b", "c", "up", "down"]) {
    assert.ok(!screen(button).equals(screen("a")));
    assert.ok(!screen(button, 1).equals(screen(button, 2)));
  }
});
