// 手の根拠と結果を、マスとメモの色で表す。解説の canvas と「遊ぶ」画面の両方で使う。
import { HOUSES } from "../src/techniques.js";

export const C = {
  paper: "#fbfaf6", cell: "#ffffff", ink: "#1f2933", soft: "#66727f", line: "#c3cad1", heavy: "#1f2933",
  solved: "#1d5fa8", note: "#7b8794", house: "#e4eefa", target: "#fdf0d5", cause: "#cfe0f5",
  focus: "#1d5fa8", keep: "#1d5fa8", kill: "#c8322b", killSoft: "#fbdedb", put: "#1b7f4b", putSoft: "#d3f0df",
  otherColour: "#a4510b", trial: "#7340a8", trialSoft: "#ebe0f7",
};

export const has = (state, cell, digit) => (state.cands[cell] >> (digit - 1)) & 1;
const namedHouses = (text) => (text ? HOUSES.filter((h) => text.includes(h.name)) : []);
const sees = (a, b) => a !== b && HOUSES.some((h) => h.cells.includes(a) && h.cells.includes(b));

/** シングルの根拠: 空きマスに数字を入れさせていない、すでに埋まったマス */
function causesOf(state, step) {
  const [cell] = step.cells;
  const [digit] = step.digits;
  const causes = new Set();
  if (step.technique === "hidden-single") {
    const [house] = namedHouses(step.house);
    for (const i of house.cells) {
      if (state.cells[i] || i === cell) continue;
      state.cells.forEach((d, j) => d === digit && sees(i, j) && causes.add(j));
    }
  } else if (step.technique === "naked-single") {
    state.cells.forEach((d, j) => d && sees(cell, j) && causes.add(j));
  }
  return causes;
}

/** 各マスの塗り・枠と、各メモの色を決める */
export function decorate({ type, state, step }) {
  const fill = new Map(), border = new Map(), notes = new Map(), ghosts = new Map();
  if (type !== "focus" && type !== "result") return { fill, border, notes, ghosts };
  const mark = (cell, digit, colour) => notes.set(`${cell}:${digit}`, colour);

  if (type === "result") {
    for (const p of step.placements) fill.set(p.cell, C.putSoft);
    for (const e of step.eliminations) fill.set(e.cell, C.killSoft);
    return { fill, border, notes, ghosts };
  }
  for (const h of namedHouses(step.target)) h.cells.forEach((i) => fill.set(i, C.target));
  for (const h of namedHouses(step.house)) h.cells.forEach((i) => fill.set(i, C.house));
  if (step.placements.length) {
    for (const i of causesOf(state, step)) fill.set(i, C.cause);
    for (const p of step.placements) {
      border.set(p.cell, C.put);
      mark(p.cell, p.digit, C.put);
    }
    return { fill, border, notes, ghosts };
  }
  if (step.technique === "trial") {
    const { house, cell } = step.conflict;
    if (house) namedHouses(house).forEach((h) => h.cells.forEach((i) => fill.set(i, C.killSoft)));
    else fill.set(cell, C.killSoft);
    [{ cell: step.cells[0], digit: step.digits[0] }, ...step.chain].forEach((c, n) => {
      fill.set(c.cell, C.trialSoft);
      ghosts.set(c.cell, { digit: c.digit, order: n });
    });
    border.set(step.cells[0], C.trial);
    return { fill, border, notes, ghosts };
  }
  for (const i of step.cells) {
    const colour = step.colours?.[1].includes(i) ? C.otherColour : C.keep;
    border.set(i, colour);
    for (const d of step.digits) if (has(state, i, d)) mark(i, d, colour);
  }
  for (const e of step.eliminations) {
    if (!border.has(e.cell)) fill.set(e.cell, C.killSoft);
    mark(e.cell, e.digit, C.kill);
  }
  return { fill, border, notes, ghosts };
}
