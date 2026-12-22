import test from "node:test";
import assert from "node:assert/strict";
import { applyStep, createState, findAll, solveByLogic } from "../src/techniques.js";
import { rows } from "./puzzles.js";

test("手を使う順番を変えても、止まる盤面は同じ", () => {
  let seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (const { puzzle } of rows.filter((_, i) => i % 20 === 0)) {
    const expected = solveByLogic(puzzle).state;
    const state = createState(puzzle);
    for (;;) {
      const steps = findAll(state);
      if (!steps.length) break;
      applyStep(state, steps[Math.floor(random() * steps.length)]);
    }
    assert.deepEqual(state, expected);
  }
});
