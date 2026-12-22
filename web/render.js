// 1 つの場面を canvas に描く。
import { C, decorate, has } from "./decorate.js";

export const LAYOUTS = {
  wide: { width: 1280, height: 720, board: { x: 40, y: 40, size: 640 }, panel: { x: 730, y: 40, width: 510, height: 640 } },
  tall: { width: 720, height: 1280, board: { x: 30, y: 30, size: 660 }, panel: { x: 40, y: 730, width: 640, height: 520 } },
};

const FONT = '"Hiragino Sans", "Noto Sans JP", "Yu Gothic", "Meiryo", sans-serif';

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

