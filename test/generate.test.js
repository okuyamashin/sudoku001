import test from "node:test";
import assert from "node:assert/strict";
import { findSolutions } from "../src/backtrack.js";
import { MAX_GENERATED_RANK, SELECTABLE, generate } from "../src/generate.js";

// 毎回同じ問題になるよう、種を決めた乱数を使う（mulberry32）
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

function check(result) {
  assert.equal(result.kind, "ok");
  assert.deepEqual(findSolutions(result.puzzle, 2), [result.solution]);
}

test("ランクだけを指定すると、ちょうどそのランクの問題になる", () => {
  for (let rank = 1; rank <= MAX_GENERATED_RANK; rank++) {
    for (let seed = 0; seed < 5; seed++) {
      const result = generate({ rank }, seeded(seed));
      check(result);
      assert.equal(result.rank, rank);
    }
  }
});

test("指定したテクニックが解説に出てきて、指定ランク以下で解ける", () => {
  for (const { id, rank } of SELECTABLE) {
    const result = generate({ rank, technique: id }, seeded(1));
    check(result);
    assert.ok(result.rank <= rank);
    assert.ok(result.steps.some((s) => s.technique === id), id);
  }
});

test("テクニックより上のランクも指定できる", () => {
  const result = generate({ rank: 5, technique: "pointing" }, seeded(1));
  check(result);
  assert.ok(result.steps.some((s) => s.technique === "pointing"));
});

test("作れない条件は、作り続けずに断る", () => {
  assert.throws(() => generate({ rank: 6 }));
  assert.throws(() => generate({ rank: 3, technique: "x-wing" }));
  assert.throws(() => generate({ rank: 4, technique: "jellyfish" }));
});
