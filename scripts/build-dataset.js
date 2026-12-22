// 問題集から各レベル同数を選び、解いて data/puzzles.csv に書き出す。
// 使い方: node scripts/build-dataset.js <問題集のフォルダ> [レベルごとの問題数]
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { findSolutions } from "../src/backtrack.js";

const [dir, countArg = "1000"] = process.argv.slice(2);
const perLevel = Number(countArg);
if (!dir || !Number.isInteger(perLevel) || perLevel < 1) {
  console.error("使い方: node scripts/build-dataset.js <問題集のフォルダ> [レベルごとの問題数]");
  process.exit(1);
}

const out = ["id,level,rating,clues,puzzle,solution"];
for (const level of ["easy", "medium", "hard", "diabolical"]) {
  // 難度の値ごとに分け、各値から順番に 1 問ずつ取って偏りを防ぐ
  const groups = new Map();
  for (const line of readFileSync(join(dir, `${level}.txt`), "utf8").split("\n")) {
    if (!line.trim()) continue;
    const [id, puzzle, rating] = line.trim().split(/\s+/);
    if (!groups.has(rating)) groups.set(rating, []);
    groups.get(rating).push({ id, puzzle, rating });
  }
  const lists = [...groups.values()];
  const picked = [];
  for (let n = 0; picked.length < perLevel && lists.some((g) => n < g.length); n++) {
    for (const g of lists) {
      if (n < g.length && picked.length < perLevel) picked.push(g[n]);
    }
  }
  picked.sort((a, b) => a.rating - b.rating || (a.id < b.id ? -1 : 1));

  let rejected = 0;
  const start = performance.now();
  for (const p of picked) {
    const solutions = findSolutions(p.puzzle, 2);
    if (solutions.length !== 1) {
      rejected++;
      continue;
    }
    const clues = p.puzzle.replace(/[0.]/g, "").length;
    out.push([p.id, level, p.rating, clues, p.puzzle, solutions[0]].join(","));
  }
  const ms = performance.now() - start;
  console.log(
    `${level}: ${picked.length - rejected} 問採用, 唯一解でない ${rejected} 問, ` +
      `平均 ${(ms / picked.length).toFixed(3)} ms/問`
  );
}
writeFileSync("data/puzzles.csv", out.join("\n") + "\n");
