import test from "node:test";
import assert from "node:assert/strict";
import { explain, parseBoard, summarize } from "../src/explain.js";
import { TECHNIQUES, applyStep, createState, describe, rate } from "../src/techniques.js";
import { rows } from "./puzzles.js";

const sample = rows.filter((_, i) => i % 10 === 0);

test("選んだ道筋は、どの手もその時点で成り立ち、正解にたどり着く", () => {
  let explained = 0, before = 0, after = 0;
  for (const { puzzle, solution } of sample) {
    const rated = rate(puzzle);
    const result = explain(puzzle);
    if (rated.rank === 6) {
      assert.equal(result.kind, "needs-trial");
      continue;
    }
    assert.equal(result.kind, "ok");
    assert.equal(result.rank, rated.rank);
    const state = createState(puzzle);
    for (const s of result.steps) {
      const found = TECHNIQUES.find((t) => t.id === s.technique).find(state)
        .find((x) => `${x.cells}|${x.digits}` === `${s.cells}|${s.digits}`);
      assert.ok(found, `成り立たない手: ${puzzle} ${describe(s)}`);
      assert.deepEqual(s.eliminations, found.eliminations);
      assert.deepEqual(s.placements, found.placements);
      assert.doesNotMatch(describe(s), /undefined|null|NaN/);
      applyStep(state, s);
    }
    assert.equal(state.cells.join(""), solution);
    explained++;
    before += rated.steps.filter((s) => !s.placements.length).length;
    after += result.steps.filter((s) => !s.placements.length).length;
  }
  console.log(`${explained} 問: メモを消す手 ${before} → ${after}`);
  assert.ok(after < before);
});

test("仮置きが必要な問題も、仮置きを含めれば説明できる", () => {
  for (const { puzzle, solution } of rows.filter((_, i) => i >= 3000 && i % 40 === 0)) {
    const result = explain(puzzle);
    assert.equal(result.kind, result.rank === 6 ? "needs-trial" : "ok");
    const used = summarize(result.steps);
    assert.equal(used[0].rank, result.rank);
    assert.equal(used.reduce((n, u) => n + u.count, 0), result.steps.length);
    for (const u of used) assert.equal(result.steps[u.first].name, u.name);
    const state = createState(puzzle);
    for (const s of result.steps) {
      assert.doesNotMatch(describe(s), /undefined|null|NaN/);
      applyStep(state, s);
    }
    assert.equal(state.cells.join(""), solution);
  }
});

test("説明できない盤を見分ける", () => {
  assert.equal(explain("11" + "0".repeat(79)).kind, "clash");
  assert.equal(explain("0".repeat(81)).kind, "multiple");
  // 1行9列に入る数字がない
  assert.equal(explain("123456780" + "0".repeat(17) + "9" + "0".repeat(54)).kind, "none");
});

test("貼り付けの形式の違いを吸収する", () => {
  const { puzzle } = rows[0];
  const lines = puzzle.replace(/0/g, ".").replace(/(.{3})(.{3})(.{3})/g, "$1|$2|$3\n");
  assert.equal(parseBoard(lines), puzzle);
  assert.equal(parseBoard("123"), null);
});
