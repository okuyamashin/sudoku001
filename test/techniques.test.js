import test from "node:test";
import assert from "node:assert/strict";
import { TECHNIQUES, createState, rate } from "../src/techniques.js";

const technique = (id) => TECHNIQUES.find((t) => t.id === id);
const EMPTY = "0".repeat(81);

/** 指定したマスの候補だけを書き換えた空の盤面 */
function withCands(cands) {
  const state = createState(EMPTY);
  for (const [cell, digits] of Object.entries(cands)) {
    state.cands[cell] = digits.reduce((m, d) => m | (1 << (d - 1)), 0);
  }
  return state;
}
const without = (...ds) => [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => !ds.includes(d));

test("ポインティング: ブロック1の5が1行目だけにある", () => {
  const cands = {};
  for (const i of [9, 10, 11, 18, 19, 20]) cands[i] = without(5);
  const steps = technique("pointing").find(withCands(cands));
  assert.equal(steps.length, 1);
  assert.deepEqual(steps[0].eliminations.map((e) => e.cell), [3, 4, 5, 6, 7, 8]);
});

test("クレーミング: 1行目の5がブロック1だけにある", () => {
  const cands = {};
  for (const i of [3, 4, 5, 6, 7, 8]) cands[i] = without(5);
  const steps = technique("claiming").find(withCands(cands));
  assert.equal(steps.length, 1);
  assert.deepEqual(steps[0].eliminations.map((e) => e.cell), [9, 10, 11, 18, 19, 20]);
});

test("裸のペア: 行とブロックの両方で効くものは1手にまとまる", () => {
  const steps = technique("naked-pair").find(withCands({ 0: [3, 7], 1: [3, 7] }));
  assert.equal(steps.length, 1);
  assert.equal(steps[0].eliminations.length, 13 * 2);
});

test("隠れたクアッド: 4数字が4マスにしか入らない", () => {
  const cands = {};
  for (const i of [4, 5, 6, 7, 8]) cands[i] = without(1, 2, 3, 4);
  const steps = technique("hidden-quad").find(withCands(cands));
  assert.equal(steps.length, 1);
  assert.deepEqual(steps[0].cells, [0, 1, 2, 3]);
  assert.equal(steps[0].eliminations.length, 4 * 5);
});

test("X-Wing: 1行目と5行目の5が、同じ2列だけにある", () => {
  const cands = {};
  for (const r of [0, 4]) for (const c of [0, 1, 2, 4, 5, 6, 8]) cands[r * 9 + c] = without(5);
  const steps = technique("x-wing").find(withCands(cands));
  assert.equal(steps.length, 1);
  assert.equal(steps[0].eliminations.length, 14);
});

test("XY-Wing と XYZ-Wing: 消せる範囲が軸の候補で変わる", () => {
  // 軸 1行1列、翼 1行5列 と 2行2列
  const xy = technique("xy-wing").find(withCands({ 0: [1, 2], 4: [1, 3], 10: [2, 3] }));
  assert.deepEqual(xy.map((s) => s.eliminations.map((e) => e.cell)), [[1, 2, 12, 13, 14]]);
  const xyz = technique("xyz-wing").find(withCands({ 0: [1, 2, 3], 4: [1, 3], 10: [2, 3] }));
  assert.deepEqual(xyz.map((s) => s.eliminations.map((e) => e.cell)), [[1, 2]]);
});

test("W-Wing: 候補が同じ2マスを、9行目の1のリンクがつなぐ", () => {
  const cands = { 0: [1, 2], 31: [1, 2] };
  for (const c of [1, 2, 3, 5, 6, 7, 8]) cands[72 + c] = without(1);
  const steps = technique("w-wing").find(withCands(cands));
  assert.equal(steps.length, 1);
  assert.deepEqual(steps[0].eliminations, [{ cell: 4, digit: 2 }, { cell: 27, digit: 2 }]);
});

test("矛盾と、情報不足で止まる場合を区別する", () => {
  assert.equal(rate("11" + "0".repeat(79)).status, "contradiction");
  assert.equal(rate(EMPTY).status, "stuck");
  assert.equal(rate(EMPTY).rank, null);
});
