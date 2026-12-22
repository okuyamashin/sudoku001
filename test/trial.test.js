import test from "node:test";
import assert from "node:assert/strict";
import { rate } from "../src/techniques.js";
import { rows } from "./puzzles.js";

test("解が2つある問題は、仮置きで埋まっても解けたことにしない", () => {
  // 完成盤面から、入れ替えても成り立つ 4 マスを抜く
  const { solution } = rows[0];
  let puzzle = null;
  for (let a = 0; a < 81 && !puzzle; a++) {
    for (let b = a + 1; b % 9 !== 0 && !puzzle; b++) {
      for (let r = 1; r < 9; r++) {
        const [c, d] = [a + r * 9, b + r * 9];
        if (d > 80 || solution[a] !== solution[d] || solution[b] !== solution[c]) continue;
        const box = (i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);
        if (new Set([a, b, c, d].map(box)).size !== 2) continue;
        puzzle = [...solution].map((x, i) => ([a, b, c, d].includes(i) ? "0" : x)).join("");
      }
    }
  }
  assert.ok(puzzle);
  assert.equal(rate(puzzle).status, "stuck");
});
