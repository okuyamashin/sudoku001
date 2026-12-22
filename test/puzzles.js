import { readFileSync } from "node:fs";

export const rows = readFileSync(new URL("../data/puzzles.csv", import.meta.url), "utf8")
  .trim().split("\n").slice(1)
  .map((l) => {
    const [, , , , puzzle, solution] = l.split(",");
    return { puzzle, solution };
  });
