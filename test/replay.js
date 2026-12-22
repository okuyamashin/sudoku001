import test from "node:test";
import assert from "node:assert/strict";
import { TECHNIQUES, applyStep, createState, isContradictory, rate, solveByLogic } from "../src/techniques.js";
import { rows } from "./puzzles.js";

const singles = TECHNIQUES.filter((t) => t.rank === 1);
const PARTS = 4;

/** 時間がかかるので、全問題を 4 つのファイルに分けて並列に調べる */
export function replay(part) {
  test(`全問題が正解どおりに解け、仮置きの道筋がどれも本当に矛盾する (${part + 1}/${PARTS})`, () => {
    let checked = 0;
    for (const { puzzle, solution } of rows.filter((_, i) => i % PARTS === part)) {
      const { status, steps, state: end } = solveByLogic(puzzle);
      assert.equal(status, "solved", puzzle);
      assert.equal(end.cells.join(""), solution);
      const state = createState(puzzle);
      for (const s of steps) {
        if (s.technique === "trial") {
          // 道筋の各手が、その時点のシングルとして見つかることを確かめる
          const board = { ...state, cells: [...state.cells], cands: [...state.cands] };
          for (const [n, c] of [{ cell: s.cells[0], digit: s.digits[0] }, ...s.chain].entries()) {
            const found = n === 0 || singles.some((t) =>
              t.find(board).some((x) => x.placements.some((p) => p.cell === c.cell && p.digit === c.digit)));
            assert.ok(found, `根拠のない手: ${puzzle}`);
            applyStep(board, { placements: [c], eliminations: [] });
          }
          assert.ok(isContradictory(board), `矛盾していない: ${puzzle}`);
          checked++;
        }
        applyStep(state, s);
      }
    }
    assert.ok(checked > 0);
  });

  test(`必要ランクより下の手だけでは解けない (${part + 1}/${PARTS})`, () => {
    for (const { puzzle } of rows.filter((_, i) => i % (PARTS * 5) === part)) {
      const { rank } = rate(puzzle);
      if (rank === 1) continue;
      assert.equal(solveByLogic(puzzle, TECHNIQUES.filter((t) => t.rank < rank)).status, "stuck");
    }
  });
}
