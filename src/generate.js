// 指定したランクやテクニックで解ける問題を作る。ブラウザと Node の両方で使える。
import { findSolutions } from "./backtrack.js";
import { explain } from "./explain.js";
import { TECHNIQUES, solveByLogic } from "./techniques.js";

/** 作れる問題のランクの上限。仮置きが必要な問題は作らない */
export const MAX_GENERATED_RANK = 5;

// めったに出てこず、作るのに時間がかかりすぎるもの
const TOO_RARE = ["naked-triple", "hidden-triple", "naked-quad", "hidden-quad", "swordfish", "jellyfish"];

/** 指定できるテクニック */
export const SELECTABLE = TECHNIQUES.filter((t) =>
  t.rank >= 2 && t.rank <= MAX_GENERATED_RANK && !TOO_RARE.includes(t.id));

function shuffle(items, random) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** 完成した盤を作る。互いに影響しない対角の3ブロックを乱数で埋め、残りは解いて埋める */
function randomSolution(random) {
  const cells = new Array(81).fill(0);
  for (const corner of [0, 30, 60]) {
    shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], random).forEach((digit, k) => {
      cells[corner + Math.floor(k / 3) * 9 + (k % 3)] = digit;
    });
  }
  return findSolutions(cells.join(""), 1)[0];
}

/** 指定ランク以下の手だけで解けるまま、消せる数字をすべて消す。論理だけで解けるので、解は必ず1つになる */
function dig(solution, rank, random) {
  const techniques = TECHNIQUES.filter((t) => t.rank <= rank);
  const cells = [...solution];
  for (const i of shuffle([...cells.keys()], random)) {
    cells[i] = "0";
    if (solveByLogic(cells.join(""), techniques).status !== "solved") cells[i] = solution[i];
  }
  return cells.join("");
}

/**
 * 条件に合うまで作り直し、explain の結果を返す。
 * technique があれば、rank 以下で解けて、解説にそのテクニックが出てくる問題。
 * なければ、必要ランクがちょうど rank の問題。
 */
export function generate({ rank, technique = null }, random = Math.random) {
  if (!Number.isInteger(rank) || rank < 1 || rank > MAX_GENERATED_RANK) throw new Error(`作れないランクです: ${rank}`);
  if (technique && !SELECTABLE.some((t) => t.id === technique && t.rank <= rank)) {
    throw new Error(`ランク${rank}では指定できないテクニックです: ${technique}`);
  }
  for (;;) {
    const result = explain(dig(randomSolution(random), rank, random));
    if (technique ? result.steps.some((s) => s.technique === technique) : result.rank === rank) return result;
  }
}
