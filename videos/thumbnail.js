// 動画と同じ盤面から YouTube 用のサムネイル（1280×720）を作る。使い方: node videos/thumbnail.js
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { has, scenes as xwing } from "./x-wing/scenes.js";
import { at, scenes as singles } from "./singles/scenes.js";
import { scenes as pointing } from "./pointing/scenes.js";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const C = { ink: "#1d2733", soft: "#8c97a3", navy: "#14304f", line: "#f08c00", red: "#d3302f", green: "#1c7a37", blue: "#1f5fae" };

/** 盤の一部を右端いっぱいに大きく描く。top/left は左上に来る行と列 */
function board({ left, top, cols, S }) {
  const X = 1280 - cols * S, o = [`<rect x="${X}" width="${cols * S}" height="720" fill="#fff"/>`];
  const xy = (i) => [X + ((i % 9) + 1 - left) * S, (Math.floor(i / 9) + 1 - top) * S];
  const mid = (i) => xy(i).map((v) => v + S / 2);
  const cells = Array.from({ length: 81 }, (_, i) => i).filter((i) => { const [x, y] = xy(i); return x >= X && x < 1280 && y >= 0 && y + S * 0.9 <= 720; });
  return {
    o, mid, cells,
    tint: (i, colour, alpha) => { const [x, y] = xy(i); o.push(`<rect x="${x}" y="${y}" width="${S}" height="${S}" fill="${colour}" opacity="${alpha}"/>`); },
    grid: () => {
      for (let k = 0; k <= cols; k++) o.push(`<path d="M${X + k * S} 0V720" stroke="${C.ink}" stroke-width="${(left - 1 + k) % 3 ? 2 : 8}"/>`);
      for (let k = 0; k * S <= 720; k++) o.push(`<path d="M${X} ${k * S}H1280" stroke="${C.ink}" stroke-width="${(top - 1 + k) % 3 ? 2 : 8}"/>`);
    },
    line: (p, q, colour, w) => { const [a, b] = mid(p), [c, d] = mid(q); o.push(`<path d="M${a} ${b}L${c} ${d}" stroke="${colour}" stroke-width="${w}" stroke-linecap="round"/>`); },
    disc: (i, r, fill, stroke) => { const [x, y] = mid(i); o.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="8"/>`); },
    text: (t, i, size, colour, weight = 600) => { const [x, y] = mid(i); o.push(`<text x="${x}" y="${y + size * 0.36}" font-size="${size}" font-weight="${weight}" fill="${colour}" text-anchor="middle">${t}</text>`); },
  };
}
const words = (list) => list.map(([t, y, size, colour]) => `<text x="52" y="${y}" font-size="${size}" font-weight="800" fill="${colour}">${t}</text>`).join("");

function xwingArt() {
  const s = xwing.find((x) => x.title === "4だけを見る").b, b = board({ left: 4, top: 2, cols: 6, S: 104 });
  const corners = [at(5, 4), at(5, 8), at(7, 4), at(7, 8)];
  for (const i of s.gone) b.tint(i, C.red, 0.16);
  b.grid();
  b.line(corners[0], corners[3], C.line, 20);
  b.line(corners[1], corners[2], C.line, 20);
  for (const i of b.cells) {
    if (s.before.cells[i]) b.text(s.before.cells[i], i, 58, C.soft);
    else if (corners.includes(i)) { b.disc(i, 45, C.line, "#fff"); b.text(4, i, 66, "#fff", 800); }
    else if (has(s.before, i, 4)) {
      const cut = s.gone.includes(i), [x, y] = b.mid(i);
      b.text(4, i, 58, cut ? C.red : C.blue, 800);
      if (cut) b.o.push(`<path d="M${x - 34} ${y + 32}L${x + 34} ${y - 32}" stroke="${C.red}" stroke-width="9" stroke-linecap="round"/>`);
    }
  }
  return b.o.join("") + words([["数独で行き詰まったら", 232, 52, "#ffd166"], ["X-Wing", 386, 132, "#fff"], ["4つのマスで候補を消す", 490, 48, "#fff"]]);
}

function singlesArt() {
  const s = singles.find((x) => x.rays && x.focus === 9), b = board({ left: 1, top: 2, cols: 6, S: 112 });
  const goal = at(6, 2);
  for (const i of [...s.crossed, at(5, 2)]) b.tint(i, C.blue, 0.13);
  b.tint(goal, C.green, 0.28);
  b.grid();
  const ends = s.rays.map(({ cells, source }) => [source, cells.filter((i) => s.crossed.includes(i)).sort((p, q) => Math.abs(q - source) - Math.abs(p - source))[0]]);
  for (const [p, q] of ends) b.line(p, q, "#ffb84d", 18);
  for (const i of b.cells) {
    if (ends.some(([p]) => p === i)) { b.disc(i, 47, C.line, "#fff"); b.text(9, i, 68, "#fff", 800); }
    else if (i === goal) b.text("?", i, 92, C.green, 800);
    else if (s.crossed.includes(i)) b.text("×", i, 70, C.ink, 700);
    else if (s.p[i] !== "0") b.text(s.p[i], i, 60, C.soft);
  }
  return b.o.join("") + words([["数独は、まずこれ", 232, 58, "#ffd166"], ["3つの手", 392, 134, "#fff"], ["9はどこに入る？", 494, 58, "#fff"]]);
}

function pointingArt() {
  const s = pointing.find((x) => x.title === "消せる場所"), b = board({ left: 1, top: 2, cols: 6, S: 100 }), before = s.b.before;
  for (const i of s.bands[0].filter((i) => i % 9 < 3)) b.tint(i, C.line, 0.16);
  for (const i of s.gone.filter((i) => b.cells.includes(i))) b.tint(i, C.red, 0.16);
  b.grid();
  const [x, y] = b.mid(s.ring[1]);
  b.o.push(`<path d="M${x} ${y}H1236" stroke="#ffb84d" stroke-width="22"/><path d="M1278 ${y}L1228 ${y - 44}V${y + 44}Z" fill="#ffb84d"/>`);
  for (const i of b.cells) {
    if (before.cells[i]) b.text(before.cells[i], i, 56, C.soft);
    else if (s.ring.includes(i)) { b.disc(i, 43, C.line, "#fff"); b.text(3, i, 64, "#fff", 800); }
    else if (has(before, i, 3)) {
      const cut = s.gone.includes(i), [cx, cy] = b.mid(i);
      b.text(3, i, 56, cut ? C.red : C.blue, 800);
      if (cut) b.o.push(`<path d="M${cx - 32} ${cy + 30}L${cx + 32} ${cy - 30}" stroke="${C.red}" stroke-width="9" stroke-linecap="round"/>`);
    }
  }
  return b.o.join("") + words([["シングルの次はこれ", 240, 58, "#ffd166"], ["ポインティング", 370, 84, "#fff"], ["並んだ候補が、消す合図", 480, 50, "#fff"]]);
}

const tmp = mkdtempSync(join(tmpdir(), "thumb-"));
try {
  for (const [name, art] of [["x-wing", xwingArt()], ["singles", singlesArt()], ["pointing", pointingArt()]]) {
    const page = join(tmp, `${name}.html`), out = fileURLToPath(new URL(`${name}/thumbnail.png`, import.meta.url));
    writeFileSync(page, `<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0}svg{display:block;font-family:"Hiragino Sans","Noto Sans JP",sans-serif}</style><svg width="1280" height="720" viewBox="0 0 1280 720"><rect width="1280" height="720" fill="${C.navy}"/>${art}</svg>`);
    execFileSync(CHROME, ["--headless=new", `--user-data-dir=${join(tmp, "profile")}`, "--no-first-run", "--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1280,720", `--screenshot=${out}`, `file://${page}`], { stdio: "ignore" });
    console.log(out);
  }
} finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
