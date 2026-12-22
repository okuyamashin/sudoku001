import test from "node:test";
import assert from "node:assert/strict";
import { explain } from "../src/explain.js";
import { findMistakes, isComplete, moveFor, moveOf, replay, usableTechniques } from "../src/play.js";
import { createState } from "../src/techniques.js";
import { rows } from "./puzzles.js";

const { puzzle, solution } = rows[0];
const empty = [...puzzle].indexOf("0");
const right = Number(solution[empty]);
const start = replay(puzzle, []);
const candidates = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => start.cands[empty] & (1 << (d - 1)));

test("最初から、ありえる候補がすべてメモに入っている", () => {
  assert.deepEqual(start.cands, createState(puzzle).cands);
  assert.deepEqual(start.cells, createState(puzzle).cells);
});

test("数字を消すと、その数字で減っていたメモも元に戻る", () => {
  assert.notDeepEqual(replay(puzzle, [{ place: [empty, right] }]).cands, start.cands);
  assert.deepEqual(replay(puzzle, [{ place: [empty, right] }, { erase: empty }]), start);
});

test("自分で消したメモは、数字を入れて消しても消えたまま。戻すことはできる", () => {
  const remove = { remove: [[empty, right]] };
  const later = replay(puzzle, [remove, { place: [empty, right] }, { erase: empty }]);
  assert.equal(later.cands[empty] & (1 << (right - 1)), 0);
  assert.deepEqual(moveFor(puzzle, later, { cell: empty, digit: right, memo: true }), { restore: [[empty, right]] });
  assert.deepEqual(replay(puzzle, [remove, { restore: [[empty, right]] }]), start);
  assert.deepEqual(replay(puzzle, [remove, { place: [empty, right] }, { reset: true }]), start);
});

test("問題の数字は変えられず、ありえないメモは書けない", () => {
  const given = [...puzzle].findIndex((c) => c !== "0");
  assert.equal(moveFor(puzzle, start, { cell: given, digit: 1, memo: false }), null);
  assert.equal(moveFor(puzzle, start, { cell: given, digit: 1, memo: true }), null);
  const impossible = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((d) => !candidates.includes(d));
  assert.equal(moveFor(puzzle, start, { cell: empty, digit: impossible, memo: true }), null);
});

test("違う数字と、消してはいけないメモを見つける", () => {
  const wrong = right === 1 ? 2 : 1;
  assert.deepEqual(findMistakes(start, solution), { wrong: [], lost: [] });
  assert.deepEqual(findMistakes(replay(puzzle, [{ place: [empty, wrong] }]), solution).wrong, [empty]);
  assert.deepEqual(findMistakes(replay(puzzle, [{ remove: [[empty, right]] }]), solution).lost, [empty]);
});

test("一覧のどのテクニックのどの場所も正しく、使い続けると完成する", () => {
  let slowest = 0;
  for (const row of rows.filter((_, i) => i % 100 === 0)) {
    const moves = [];
    for (;;) {
      const state = replay(row.puzzle, moves);
      if (isComplete(state, row.solution)) break;
      const began = performance.now();
      const usable = usableTechniques(state);
      slowest = Math.max(slowest, performance.now() - began);
      assert.ok(usable.length, `使える手がない: ${row.puzzle}`);
      for (const { steps } of usable) {
        for (const step of steps) {
          for (const p of step.placements) assert.equal(p.digit, Number(row.solution[p.cell]));
          for (const e of step.eliminations) assert.notEqual(e.digit, Number(row.solution[e.cell]));
        }
      }
      moves.push(moveOf(usable[0].steps[0]));
    }
  }
  console.log(`一覧を作る時間は最長 ${slowest.toFixed(1)}ms`);
});

test("解説に出てくるテクニックは、解説どおりに進めればその時点の一覧にも出る", () => {
  for (const row of rows.filter((_, i) => i % 200 === 0)) {
    const { steps } = explain(row.puzzle);
    const moves = [];
    for (const step of steps) {
      const usable = usableTechniques(replay(row.puzzle, moves));
      if (step.technique !== "trial") assert.ok(usable.some((t) => t.id === step.technique), step.name);
      moves.push(moveOf(step));
    }
  }
});
