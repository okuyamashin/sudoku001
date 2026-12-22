import test from "node:test";
import assert from "node:assert/strict";
import { HOUSES, TECHNIQUES, solveByLogic } from "../src/techniques.js";
import { rows } from "./puzzles.js";

test("止まった盤面に、組・絞り込み・魚・リンク・XY(Z)-Wing の見落としがない", () => {
  // 手筋とは別の考え方で確かめる。1 つの行・列・ブロックの中だけで見て、
  // どの候補を選んでも残りのマスを埋められるなら、シングルや組の手筋は残っていない。
  const fillable = (masks) => {
    if (!masks.length) return true;
    const [first, ...rest] = [...masks].sort((a, b) => a.toString(2).replace(/0/g, "").length - b.toString(2).replace(/0/g, "").length);
    for (let bit = 1; bit < 512; bit <<= 1) {
      if (first & bit && fillable(rest.map((m) => m & ~bit))) return true;
    }
    return false;
  };
  const N9 = [...Array(9).keys()];
  const peers = (a, b) => a !== b && HOUSES.some((h) => h.cells.includes(a) && h.cells.includes(b));
  const PEER = [...Array(81).keys()].map((a) => [...Array(81).keys()].map((b) => peers(a, b)));
  const bits = (m) => [1, 2, 4, 8, 16, 32, 64, 128, 256].filter((b) => m & b);
  let stuck = 0;
  for (const { puzzle } of rows) {
    const { status, state } = solveByLogic(puzzle, TECHNIQUES.filter((t) => t.id !== "trial"));
    if (status !== "stuck") continue;
    stuck++;
    for (const h of HOUSES) {
      const empty = h.cells.filter((i) => !state.cells[i]);
      for (const i of empty) {
        for (let bit = 1; bit < 512; bit <<= 1) {
          if (!(state.cands[i] & bit)) continue;
          const rest = empty.filter((j) => j !== i).map((j) => state.cands[j] & ~bit);
          assert.ok(fillable(rest), `見落とし: ${puzzle} ${h.name}`);
        }
      }
    }
    // ブロックと列・行の絞り込みが残っていないこと
    for (const a of HOUSES) {
      for (const b of HOUSES) {
        const shared = a.cells.filter((i) => b.cells.includes(i));
        if (a === b || shared.length !== 3) continue;
        const only = (h) => h.cells.filter((i) => !shared.includes(i)).reduce((m, i) => m | state.cands[i], 0);
        const inShared = shared.reduce((m, i) => m | state.cands[i], 0);
        assert.equal(inShared & ~only(a) & only(b), 0, `見落とし: ${puzzle} ${a.name} ${b.name}`);
      }
    }
    for (const bit of bits(511)) {
      const has = (i) => state.cands[i] & bit;
      // X-Wing などの魚: 数字を行ごとに置く列の割り当てとして見て、使えない場所が残っていないこと
      const lines = N9.map((r) => N9.reduce((m, c) => m | (has(r * 9 + c) ? 1 << c : 0), 0)).filter(Boolean);
      lines.forEach((m, k) => {
        for (const c of bits(m)) {
          assert.ok(fillable(lines.filter((_, j) => j !== k).map((x) => x & ~c)), `魚の見落とし: ${puzzle}`);
        }
      });
      // 行・列の強いリンク 2 本を、見える片端どうしでつないだ形が残っていないこと
      const links = HOUSES.filter((h) => h.type !== "box").map((h) => h.cells.filter(has)).filter((x) => x.length === 2);
      for (const A of links) for (const B of links) {
        for (const [a1, a2] of [A, [A[1], A[0]]]) for (const [b1, b2] of [B, [B[1], B[0]]]) {
          if (new Set([a1, a2, b1, b2]).size !== 4 || !PEER[a1][b1]) continue;
          for (let i = 0; i < 81; i++) assert.ok(!(has(i) && PEER[i][a2] && PEER[i][b2]), `リンクの見落とし: ${puzzle}`);
        }
      }
    }
    // XY-Wing と XYZ-Wing: 軸と 2 マスの全通りを試し、必ず消える候補が残っていないこと
    const small = state.cands.map((m, i) => ({ i, d: bits(m) })).filter((x) => x.d.length === 2 || x.d.length === 3);
    for (const p of small) {
      const near = small.filter((x) => x.d.length === 2 && PEER[p.i][x.i]);
      for (const a of near) for (const b of near) {
        if (a.i >= b.i) continue;
        const fills = p.d.flatMap((x) => a.d.flatMap((y) => b.d.map((z) => [x, y, z])))
          .filter(([x, y, z]) => x !== y && x !== z && !(y === z && PEER[a.i][b.i]));
        for (let i = 0; i < 81; i++) {
          if (i === p.i || i === a.i || i === b.i) continue;
          const visible = [p.i, a.i, b.i].map((c) => PEER[i][c]);
          for (const bit of bits(state.cands[i])) {
            assert.ok(!fills.every((f) => f.some((v, k) => v === bit && visible[k])), `Wing の見落とし: ${puzzle}`);
          }
        }
      }
    }
  }
  assert.ok(stuck > 0);
});
