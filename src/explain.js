// 盤を判定し、解説に使う道筋を 1 つ選ぶ。
import { findSolutions } from "./backtrack.js";
import {
  HOUSES, TECHNIQUES, applyStep, createState, isContradictory, label, tryCandidate,
} from "./techniques.js";

const TRIAL = TECHNIQUES.find((t) => t.id === "trial");
const NAMED = TECHNIQUES.filter((t) => t !== TRIAL);
const PLACING = TECHNIQUES.filter((t) => t.rank === 1);
const copy = (state) => ({ ...state, cells: [...state.cells], cands: [...state.cands] });
const isSolved = (state) => state.cells.every(Boolean);

/** 盤面の文字だけを取り出し、空白を 0 にそろえる。罫線や改行は無視する */
export const boardDigits = (text) =>
  text.normalize("NFKC").replace(/[_*・?]/g, ".").replace(/[^0-9.]/g, "").replace(/\./g, "0");

/** 貼り付けられた文字から 81 文字の盤面を作る。長さが違えば null */
export function parseBoard(text) {
  const board = boardDigits(text);
  return board.length === 81 ? board : null;
}

/** 同じ行・列・ブロックで重複しているマス */
export function findClashes(puzzle) {
  const clashes = new Set();
  for (const h of HOUSES) {
    for (const i of h.cells) {
      if (puzzle[i] !== "0" && h.cells.some((j) => j !== i && puzzle[j] === puzzle[i])) clashes.add(i);
    }
  }
  return [...clashes].sort((a, b) => a - b);
}

/** 直前の手と同じ行・列・ブロックにある手を優先し、視線があちこちに飛ばないようにする */
function pickNearest(steps, last) {
  if (!last) return steps[0];
  const near = (step) => HOUSES.filter((h) => h.cells.includes(last) && h.cells.includes(step.cells[0])).length;
  return steps.reduce((a, b) => (near(b) > near(a) ? b : a));
}

/** 候補を多く消せる手を優先する */
const pickStrongest = (steps) => steps.reduce((a, b) => (b.eliminations.length > a.eliminations.length ? b : a));

function buildPath(puzzle, techniques) {
  const state = createState(puzzle);
  const steps = [];
  let last = null;
  while (!isSolved(state)) {
    if (isContradictory(state)) return null;
    let next = null;
    for (const t of techniques) {
      const found = t.find(state);
      if (!found.length) continue;
      const chosen = t.rank === 1 ? pickNearest(found, last) : t === TRIAL ? found[0] : pickStrongest(found);
      next = label(t, chosen);
      break;
    }
    if (!next) return null;
    applyStep(state, next);
    steps.push(next);
    if (next.placements.length) last = next.placements[0].cell;
  }
  return steps;
}

/** 今の盤面で同じ手がまだ成り立つか調べ直す。成り立たなければ null */
function recheck(state, step) {
  if (step.technique === TRIAL.id) {
    const found = tryCandidate(state, step.cells[0], step.digits[0]);
    return found && label(TRIAL, found);
  }
  if (step.placements.length) {
    const [{ cell, digit }] = step.placements;
    for (const t of PLACING) {
      const same = t.find(state).filter((s) => s.placements[0].cell === cell && s.placements[0].digit === digit);
      if (same.length) return label(t, same[0]);
    }
    return null;
  }
  const t = TECHNIQUES.find((x) => x.id === step.technique);
  const key = `${step.cells}|${step.digits}`;
  const same = t.find(state).find((s) => `${s.cells}|${s.digits}` === key);
  return same ? label(t, same) : null;
}

/** 候補を消す手のうち、なくても最後まで解けるものを省く */
function prune(puzzle, steps) {
  const replay = (start, rest) => {
    const state = copy(start);
    const kept = [];
    for (const s of rest) {
      const now = recheck(state, s);
      if (!now) {
        if (s.placements.length) return null; // 数字の根拠が崩れるので省けない
        continue;
      }
      applyStep(state, now);
      kept.push(now);
    }
    return isSolved(state) ? kept : null;
  };
  let path = steps;
  for (let i = path.length - 1; i >= 0; i--) {
    if (i >= path.length || path[i].placements.length) continue;
    const before = createState(puzzle);
    for (const s of path.slice(0, i)) applyStep(before, s);
    const shorter = replay(before, path.slice(i + 1));
    if (shorter) path = [...path.slice(0, i), ...shorter];
  }
  return path;
}

/**
 * 盤を判定する。kind は次のどれか。
 * clash: 数字が重複 / none: 解なし / multiple: 解が 2 つ以上 /
 * needs-trial: 名前付きの手だけでは解けない / ok: steps ですべて説明できる
 */
export function explain(puzzle, { allowTrial = false } = {}) {
  const clashes = findClashes(puzzle);
  if (clashes.length) return { kind: "clash", puzzle, cells: clashes };
  const solutions = findSolutions(puzzle, 2);
  if (!solutions.length) return { kind: "none", puzzle };
  if (solutions.length > 1) {
    const [a, b] = solutions;
    return { kind: "multiple", puzzle, solutions, cells: [...a].flatMap((d, i) => (d === b[i] ? [] : [i])) };
  }
  const path = buildPath(puzzle, NAMED) ?? (allowTrial ? buildPath(puzzle, TECHNIQUES) : null);
  if (!path) return { kind: allowTrial ? "stuck" : "needs-trial", puzzle, solution: solutions[0] };
  const steps = prune(puzzle, path);
  return { kind: "ok", puzzle, solution: solutions[0], steps, rank: Math.max(1, ...steps.map((s) => s.rank)) };
}
