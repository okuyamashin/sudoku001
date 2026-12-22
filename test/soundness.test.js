import test from "node:test";
import assert from "node:assert/strict";
import { TECHNIQUES, applyStep, createState, findAll, isContradictory } from "../src/techniques.js";
import { rows } from "./puzzles.js";

test("全問題の全局面で、見つかった手がすべて正解と矛盾しない", () => {
  const used = new Set();
  for (const { puzzle, solution } of rows) {
    const state = createState(puzzle);
    for (;;) {
      const steps = findAll(state);
      if (!steps.length) break;
      for (const s of steps) {
        used.add(s.technique);
        for (const p of s.placements) assert.equal(Number(solution[p.cell]), p.digit, `${s.technique} ${puzzle}`);
        for (const e of s.eliminations) assert.notEqual(Number(solution[e.cell]), e.digit, `${s.technique} ${puzzle}`);
      }
      // 見つかった手をまとめて適用する（同じマスへの重複配置は除く）
      for (const s of steps) {
        if (s.placements.some((p) => state.cells[p.cell])) continue;
        applyStep(state, s);
      }
    }
    assert.equal(isContradictory(state), false);
  }
  assert.deepEqual(TECHNIQUES.map((t) => t.id).filter((id) => !used.has(id)), []);
});
