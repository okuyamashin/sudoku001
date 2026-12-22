// 手筋ソルバーで判定する。
// 使い方: node scripts/analyze.js            data/puzzles.csv 全体を集計
//         node scripts/analyze.js <81文字>   1 問の解き方を表示
import { readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { findSolutions } from "../src/backtrack.js";
import { TECHNIQUES, MAX_RANK, describe, rate, readingDepth } from "../src/techniques.js";

/** 問題を分担して判定する。CPU は半分まで、最大 4 つ使う */
function rateAll(puzzles) {
  const count = Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2)));
  const jobs = [...Array(count).keys()].map((n) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: puzzles.filter((_, i) => i % count === n) });
    worker.once("message", resolve);
    worker.once("error", reject);
  }));
  return Promise.all(jobs).then((parts) => puzzles.map((_, i) => parts[i % count][Math.floor(i / count)]));
}

const puzzle = process.argv[2];
if (!isMainThread) {
  parentPort.postMessage(workerData.map((p) => {
    const start = performance.now();
    const { rank, hardSteps, steps } = rate(p);
    const ms = performance.now() - start;
    return { rank, hardSteps, depth: readingDepth(steps), names: [...new Set(steps.map((s) => s.name))], ms };
  }));
} else if (puzzle) {
  const r = rate(puzzle);
  r.steps.forEach((s, i) => console.log(`${i + 1}. [${s.name}] ${describe(s)}`));
  console.log(r.state.cells.join("").replace(/.{9}/g, "$&\n"));
  if (r.rank) {
    console.log(`解けた。必要ランク ${r.rank}、そのランクの手 ${r.hardSteps} 回`);
    if (readingDepth(r.steps)) console.log(`仮置きの読みは最長 ${readingDepth(r.steps)} 手`);
  } else if (r.status === "contradiction") {
    console.log("矛盾した。問題に解がない");
  } else {
    const n = findSolutions(puzzle, 2).length;
    const why = ["解がない", "唯一解なので、もっと高度な手筋が必要", "解が2つ以上あり、論理だけでは決まらない"][n];
    console.log(`途中で止まった。${why}`);
  }
} else {
  const rows = readFileSync(new URL("../data/puzzles.csv", import.meta.url), "utf8").trim().split("\n").slice(1);
  const table = { level: {}, rating: {} };
  const needed = Object.fromEntries(TECHNIQUES.map((t) => [t.name, 0]));
  const depths = {};
  const counts = {};
  const results = await rateAll(rows.map((row) => row.split(",")[4]));
  for (const [i, r] of results.entries()) {
    const [, level, rating] = rows[i].split(",");
    const key = r.rank ? `ランク${r.rank}` : "解けない";
    for (const [group, value] of [["level", level], ["rating", `SE ${rating}`]]) {
      table[group][value] ??= Object.fromEntries(
        [...Array(MAX_RANK).keys()].map((n) => [`ランク${n + 1}`, 0]).concat([["解けない", 0]])
      );
      table[group][value][key]++;
    }
    if (r.rank === MAX_RANK) {
      depths[r.depth] = (depths[r.depth] ?? 0) + 1;
      counts[r.hardSteps] = (counts[r.hardSteps] ?? 0) + 1;
    }
    if (r.rank) for (const name of r.names) needed[name]++;
  }
  console.log(`${rows.length} 問, 平均 ${(results.reduce((sum, r) => sum + r.ms, 0) / rows.length).toFixed(2)} ms/問, 最大 ${Math.max(...results.map((r) => r.ms)).toFixed(0)} ms`);
  console.table(table.level);
  console.table(table.rating);
  console.log("解けた問題のうち、その手筋を使った問題数");
  console.table(needed);
  console.log("仮置きが必要な問題: 最も長い読みの手数 → 問題数");
  console.log(depths);
  console.log("仮置きが必要な問題: 仮置きの回数 → 問題数");
  console.log(counts);
}
