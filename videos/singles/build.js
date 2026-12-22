// ランク1のまとめ動画の絵コンテを作る。使い方: node videos/singles/build.js
import { writeFileSync } from "node:fs";
import { scenes, speak } from "./scenes.js";

const S = 40, M = 6;
const xy = (i) => [M + (i % 9) * S, M + Math.floor(i / 9) * S];
const mid = (i) => xy(i).map((v) => v + S / 2);

function board(s) {
  const o = [];
  const rect = (i, fill, alpha) => { const [x, y] = xy(i); o.push(`<rect x="${x}" y="${y}" width="${S}" height="${S}" fill="${fill}" opacity="${alpha}"/>`); };
  for (const i of new Set((s.bands ?? []).flat())) rect(i, "#1f5fae", 0.13);
  for (const i of [s.placed, ...(s.marks ?? [])]) if (i !== undefined) rect(i, "#1c7a37", 0.22);
  for (const i of s.ask ?? []) rect(i, "#e08a00", 0.25);
  for (let k = 0; k <= 9; k++) {
    const p = M + k * S, e = M + 9 * S;
    o.push(`<path d="M${p} ${M}V${e}M${M} ${p}H${e}" stroke="#1d2733" stroke-width="${k % 3 ? 0.6 : 2}"/>`);
  }
  for (const { cells, source } of s.rays ?? []) {
    const far = [...cells].filter((i) => s.crossed.includes(i)).sort((p, q) => Math.abs(q - source) - Math.abs(p - source))[0];
    const [x, y] = mid(source), [x2, y2] = mid(far);
    o.push(`<path d="M${x} ${y}L${x2} ${y2}" stroke="#f0b660" stroke-width="5" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="16" fill="#fff" stroke="#e08a00" stroke-width="2.5"/>`);
  }
  const text = (t, i, size, colour, weight = 400) => { const [x, y] = mid(i); o.push(`<text x="${x}" y="${y + size * 0.36}" font-size="${size}" font-weight="${weight}" fill="${colour}">${t}</text>`); };
  for (let i = 0; i < 81; i++) {
    const n = s.s.cells[i], given = s.p[i] !== "0";
    if (n) {
      const hot = i === s.placed || s.marks?.includes(i) || (s.solved && !given);
      text(n, i, 25, hot ? "#1c7a37" : n === s.focus ? "#c56f00" : given ? "#1d2733" : "#6b7785", given || (hot && !s.solved) ? 700 : 400);
    } else if (s.letters?.[i]) {
      rect(i, "#e08a00", 0.25);
      text(s.letters[i], i, 24, "#a85f00", 700);
    } else if (s.ask?.includes(i)) text("?", i, 24, "#a85f00", 700);
    else if (s.crossed?.includes(i)) text("×", i, 22, "#9aa4af", 700);
  }
  return `<svg viewBox="0 0 ${S * 9 + M * 2} ${S * 9 + M * 2}" text-anchor="middle" role="img" aria-label="${s.title}">${o.join("")}</svg>`;
}
const strip = ({ out, left }) => `<p class="strip">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<span class="${out.includes(n) ? "out" : n === left ? "left" : ""}">${n}</span>`).join("")}</p>`;

let clock = 0;
const time = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
const cards = scenes.map((s, n) => {
  const from = time(clock);
  clock += s.seconds;
  return `<section><div class="b">${board(s)}</div><div><p class="t">${from} から ${s.seconds}秒</p><h2>${n + 1}. ${s.title}</h2>
<p class="say">${s.say}</p>${s.strip ? strip(s.strip) : ""}${s.list ? `<ol>${s.list.map((l) => `<li>${l}</li>`).join("")}</ol>` : ""}<p class="note">${s.note}</p></div></section>`;
}).join("\n");
const letters = scenes.reduce((n, s) => n + speak(s.say).length, 0);

writeFileSync(new URL("storyboard.html", import.meta.url), `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ランク1のまとめ動画の絵コンテ</title>
<style>
body { margin: 0 auto; max-width: 900px; padding: 32px 20px 64px; font: 16px/1.8 "Hiragino Sans", "Noto Sans JP", sans-serif; color: #1d2733; background: #fbf9f5; }
h1 { font-size: 26px; margin: 0; } .sum { color: #5b6673; margin: 4px 0 24px; }
section { display: grid; grid-template-columns: 340px 1fr; gap: 28px; padding: 24px 0; border-top: 1px solid #d9d5cc; }
.b { background: #fff; } svg { display: block; width: 100%; font-family: inherit; }
h2 { font-size: 19px; line-height: 1.5; margin: 0 0 8px; } .t { margin: 0; color: #5b6673; font-size: 14px; }
.say { margin: 0 0 12px; font-size: 17px; } .note { margin: 0; color: #5b6673; font-size: 14px; } ol { margin: 0 0 12px; padding-left: 1.4em; }
.strip { display: flex; gap: 6px; margin: 0 0 12px; } .strip span { width: 34px; height: 34px; line-height: 34px; text-align: center; border: 1px solid #b9c0c8; border-radius: 4px; background: #fff; font-weight: 700; }
.strip .out { color: #b3bac2; border-color: #e2ded4; background: none; text-decoration: line-through; } .strip .left { color: #fff; background: #1c7a37; border-color: #1c7a37; }
@media (max-width: 700px) { section { grid-template-columns: 1fr; gap: 14px; } }
</style></head><body>
<h1>ランク1のまとめ動画の絵コンテ</h1>
<p class="sum">題名「3つのシングル」。約${time(clock)}、${scenes.length}場面。読み上げ${letters}文字。大きい文字が台本、小さい文字が画面の動きです。</p>
${cards}
</body></html>
`);
console.log(`${scenes.length}場面 ${time(clock)} ${letters}文字`);
