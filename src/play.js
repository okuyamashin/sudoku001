// 「遊ぶ」の計算。盤面は、問題と操作の記録（moves）から毎回作り直す。
// 操作は { place: [マス, 数字] } / { erase: マス } / { remove: [[マス, 数字], ...] } / { restore: [[マス, 数字], ...] } / { reset: true }
import { TECHNIQUES, createState, findAll } from "./techniques.js";

const bitOf = (digit) => 1 << (digit - 1);

/** 操作をすべて行ったあとの盤面。メモには、ルール上ありえず、自分でも消していない候補がすべて入る */
export function replay(puzzle, moves) {
  let cells = [...puzzle];
  let removed = new Array(81).fill(0);
  for (const move of moves) {
    if (move.place) cells[move.place[0]] = String(move.place[1]);
    if ("erase" in move) cells[move.erase] = "0";
    for (const [cell, digit] of move.remove ?? []) removed[cell] |= bitOf(digit);
    for (const [cell, digit] of move.restore ?? []) removed[cell] &= ~bitOf(digit);
    if (move.reset) {
      cells = [...puzzle];
      removed = new Array(81).fill(0);
    }
  }
  const state = createState(cells.join(""));
  state.cands = state.cands.map((mask, i) => mask & ~removed[i]);
  return { ...state, removed };
}

/** 数字キーで行う操作。何も変わらないなら null */
export function moveFor(puzzle, state, { cell, digit, memo }) {
  if (puzzle[cell] !== "0") return null;
  if (!memo) return state.cells[cell] === digit ? null : { place: [cell, digit] };
  if (state.cells[cell]) return null;
  if (state.cands[cell] & bitOf(digit)) return { remove: [[cell, digit]] };
  return state.removed[cell] & bitOf(digit) ? { restore: [[cell, digit]] } : null;
}

/** テクニックの手を、1 回で取り消せる 1 つの操作にする */
export function moveOf(step) {
  if (step.placements.length) return { place: [step.placements[0].cell, step.placements[0].digit] };
  return { remove: step.eliminations.map((e) => [e.cell, e.digit]) };
}

export const isComplete = (state, solution) => state.cells.join("") === solution;

/** 正解と食い違うマス。wrong は違う数字、lost は正解のメモを消してしまったマス */
export function findMistakes(state, solution) {
  const all = [...solution].map(Number);
  const wrong = all.flatMap((d, i) => (state.cells[i] && state.cells[i] !== d ? [i] : []));
  const lost = all.flatMap((d, i) => (!state.cells[i] && state.removed[i] & bitOf(d) ? [i] : []));
  return { wrong, lost };
}

/** 今の盤面で使えるテクニックを、やさしい順に { id, name, rank, steps } で返す。盤面に間違いがないときだけ正しい */
export function usableTechniques(state) {
  const steps = Map.groupBy(findAll(state), (s) => s.technique);
  return TECHNIQUES.filter((t) => steps.has(t.id)).map(({ id, name, rank }) => ({
    id, name, rank,
    steps: steps.get(id).sort((a, b) => b.eliminations.length - a.eliminations.length), // 多く消せる手から見せる
  }));
}
