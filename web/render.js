// 1 つの場面を canvas に描く。
import { HOUSES } from "../src/techniques.js";

export const LAYOUTS = {
  wide: { width: 1280, height: 720, board: { x: 40, y: 40, size: 640 }, panel: { x: 730, y: 40, width: 510, height: 640 } },
  tall: { width: 720, height: 1280, board: { x: 30, y: 30, size: 660 }, panel: { x: 40, y: 730, width: 640, height: 520 } },
};

const C = {
  paper: "#fbfaf6", cell: "#ffffff", ink: "#1f2933", soft: "#66727f", line: "#c3cad1", heavy: "#1f2933",
  solved: "#1d5fa8", note: "#7b8794", house: "#e4eefa", target: "#fdf0d5", cause: "#cfe0f5",
  focus: "#1d5fa8", keep: "#1d5fa8", kill: "#c8322b", killSoft: "#fbdedb", put: "#1b7f4b", putSoft: "#d3f0df",
  otherColour: "#a4510b", trial: "#7340a8", trialSoft: "#ebe0f7",
};
const FONT = '"Hiragino Sans", "Noto Sans JP", "Yu Gothic", "Meiryo", sans-serif';
const has = (state, cell, digit) => (state.cands[cell] >> (digit - 1)) & 1;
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
function decorate({ type, state, step }) {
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

function drawBoard(ctx, scene, { x, y, size }) {
  const u = size / 9;
  const { fill, border, notes, ghosts } = decorate(scene);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < 81; i++) {
    const cx = x + (i % 9) * u, cy = y + Math.floor(i / 9) * u;
    ctx.fillStyle = fill.get(i) ?? C.cell;
    ctx.fillRect(cx, cy, u, u);
    const digit = scene.state.cells[i];
    const ghost = ghosts.get(i);
    if (digit) {
      const given = scene.puzzle[i] !== "0";
      const placed = scene.type === "result" && scene.step.placements.some((p) => p.cell === i);
      ctx.fillStyle = placed ? C.put : given ? C.ink : C.solved;
      ctx.font = `${given ? 700 : 500} ${u * 0.62}px ${FONT}`;
      ctx.fillText(digit, cx + u / 2, cy + u * 0.53);
    } else if (ghost) {
      ctx.fillStyle = C.trial;
      ctx.font = `600 ${u * 0.5}px ${FONT}`;
      ctx.fillText(ghost.digit, cx + u / 2, cy + u * 0.57);
      ctx.font = `600 ${u * 0.19}px ${FONT}`;
      ctx.textAlign = "left";
      ctx.fillText(ghost.order ? `${ghost.order}` : "仮", cx + u * 0.08, cy + u * 0.16);
      ctx.textAlign = "center";
    } else {
      for (let d = 1; d <= 9; d++) {
        if (!has(scene.state, i, d)) continue;
        const nx = cx + u * (0.2 + 0.3 * ((d - 1) % 3)), ny = cy + u * (0.2 + 0.3 * Math.floor((d - 1) / 3));
        const colour = notes.get(`${i}:${d}`);
        if (colour) {
          ctx.fillStyle = colour;
          ctx.beginPath();
          ctx.arc(nx, ny, u * 0.145, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = colour ? "#ffffff" : C.note;
        ctx.font = `${colour ? 700 : 400} ${u * 0.21}px ${FONT}`;
        ctx.fillText(d, nx, ny + u * 0.01);
        if (colour === C.kill) {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = u * 0.03;
          ctx.beginPath();
          ctx.moveTo(nx - u * 0.09, ny + u * 0.09);
          ctx.lineTo(nx + u * 0.09, ny - u * 0.09);
          ctx.stroke();
        }
      }
    }
  }
  for (const heavy of [false, true]) {
    ctx.strokeStyle = heavy ? C.heavy : C.line;
    ctx.lineWidth = heavy ? 3 : 1;
    ctx.beginPath();
    for (let n = 0; n <= 9; n++) {
      if ((n % 3 === 0) !== heavy) continue;
      ctx.moveTo(x + n * u, y);
      ctx.lineTo(x + n * u, y + size);
      ctx.moveTo(x, y + n * u);
      ctx.lineTo(x + size, y + n * u);
    }
    ctx.stroke();
  }
  for (const [i, colour] of border) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = 4;
    ctx.strokeRect(x + (i % 9) * u + 3, y + Math.floor(i / 9) * u + 3, u - 6, u - 6);
  }
}

/** 日本語向けの折り返し。「1行5列」などの途中と、行頭の句読点を避ける */
function wrap(ctx, text, width) {
  const words = text.match(/\d行\d列|\d[行列]目|ブロック\d|[A-Za-z-]+|./gu) ?? [];
  const lines = [""];
  for (const w of words) {
    const line = lines.at(-1);
    if (line && ctx.measureText(line + w).width > width && !/^[、。）」]$/.test(w)) lines.push(w.trimStart());
    else lines[lines.length - 1] += w;
  }
  return lines;
}

/** 幅と高さに収まる大きさまで縮めて書き、次の y を返す */
function paragraph(ctx, text, { x, y, width, height, size, weight, colour }) {
  let lines;
  for (; ; size -= 1) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    lines = wrap(ctx, text, width);
    if (lines.length * size * 1.55 <= height || size <= 11) break;
  }
  ctx.fillStyle = colour;
  lines.forEach((line, n) => ctx.fillText(line, x, y + n * size * 1.55));
  return y + lines.length * size * 1.55;
}

function drawPanel(ctx, scene, { x, y, width, height }) {
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const inStep = scene.step !== undefined;
  const done = scene.type === "outro" ? 1 : inStep ? (scene.index + (scene.type === "result" ? 1 : 0)) / scene.total : 0;
  ctx.fillStyle = C.line;
  ctx.fillRect(x, y + height - 6, width, 6);
  ctx.fillStyle = C.focus;
  ctx.fillRect(x, y + height - 6, width * done, 6);

  ctx.fillStyle = C.soft;
  ctx.font = `500 22px ${FONT}`;
  if (inStep) ctx.fillText(`${scene.index + 1} / ${scene.total}手目　ランク${scene.step.rank}`, x, y);
  const trial = scene.step?.technique === "trial";
  let next = paragraph(ctx, scene.title, {
    x, y: y + 38, width, height: 110, size: 42, weight: 700, colour: trial ? C.trial : C.ink,
  });
  next = paragraph(ctx, scene.reason, {
    x, y: next + 14, width, height: height * 0.42, size: 28, weight: 400, colour: C.ink,
  });
  if (scene.result && scene.type !== "focus") {
    const colour = scene.type === "intro" ? C.ink : scene.step.placements.length ? C.put : C.kill;
    paragraph(ctx, scene.type === "intro" ? scene.result : `→ ${scene.result}`, {
      x, y: next + 18, width, height: y + height - 24 - (next + 18), size: 28, weight: 600, colour,
    });
  }
}

export function drawScene(canvas, scene, layoutName) {
  const layout = LAYOUTS[layoutName];
  if (canvas.width !== layout.width || canvas.height !== layout.height) {
    canvas.width = layout.width;
    canvas.height = layout.height;
  }
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, layout.width, layout.height);
  drawBoard(ctx, scene, layout.board);
  drawPanel(ctx, scene, layout.panel);
}

