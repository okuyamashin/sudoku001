// テクニック説明動画の絵コンテを作る。使い方: node videos/storyboard.js x-wing
import { writeFileSync } from "node:fs";

const folder = new URL(`${process.argv[2]}/`, import.meta.url);
const { has, name, scenes, speak } = await import(new URL("scenes.js", folder));

// ---- 描画 ----
const S = 40, M = 6;
const xy = (i) => [M + (i % 9) * S, M + Math.floor(i / 9) * S];
const mid = (i) => xy(i).map((v) => v + S / 2);

function board(s) {
  const st = s.b.before, o = [];
  const rect = (i, fill, extra = "") => { const [x, y] = xy(i); o.push(`<rect x="${x}" y="${y}" width="${S}" height="${S}" fill="${fill}" ${extra}/>`); };
  for (const i of new Set((s.bands ?? []).flat())) rect(i, "#1f5fae", 'opacity=".12"');
  for (const i of s.gone ?? []) rect(i, "#fbdad7");
  if (s.placed !== undefined) rect(s.placed, "#cfe8d4");
  for (let k = 0; k <= 9; k++) {
    const w = k % 3 ? 0.6 : 2, p = M + k * S, e = M + 9 * S;
    o.push(`<path d="M${p} ${M}V${e}M${M} ${p}H${e}" stroke="#1d2733" stroke-width="${w}"/>`);
  }
  // 線は数字の後ろに描く
  if (s.box) { const [x, y] = mid(Math.min(...s.ring)), [x2, y2] = mid(Math.max(...s.ring)); o.push(`<rect x="${x}" y="${y}" width="${x2 - x}" height="${y2 - y}" fill="none" stroke="#f0b660" stroke-width="2.5" stroke-dasharray="6 4"/>`); }
  for (const [p, r] of s.line ?? []) { const [x, y] = mid(p), [x2, y2] = mid(r); o.push(`<path d="M${x} ${y}L${x2} ${y2}" stroke="#f0b660" stroke-width="5"/>`); }
  if (s.ray) { const [x, y] = mid(s.ray[0]), [x2, y2] = mid(s.ray[1]); o.push(`<path d="M${x} ${y}L${x2} ${y2}" stroke="#f0b660" stroke-width="5"/><circle cx="${x}" cy="${y}" r="16" fill="#fff" stroke="#e08a00" stroke-width="2.5"/>`); }
  if (s.arrow) {
    const [x, y] = mid(s.arrow[0]), [x2, y2] = mid(s.arrow[1]), [ux, uy] = [Math.sign(x2 - x), Math.sign(y2 - y)], [ex, ey] = [x2 + ux * 6, y2 + uy * 6];
    o.push(`<path d="M${x} ${y}L${ex} ${ey}" stroke="#f0b660" stroke-width="6"/><path d="M${ex + ux * 14} ${ey + uy * 14}L${ex + uy * 11} ${ey + ux * 11}L${ex - uy * 11} ${ey - ux * 11}Z" fill="#f0b660"/>`);
  }
  for (let i = 0; i < 81; i++) {
    const [x, y] = mid(i);
    if (s.no?.includes(i) && !s.ring?.includes(i)) o.push(`<text x="${x}" y="${y + 8}" font-size="22" font-weight="700" fill="#9aa4af">×</text>`);
    if (st.cells[i]) {
      const given = s.b.puzzle[i] !== "0", hot = i === s.placed;
      o.push(`<text x="${x}" y="${y + 9}" font-size="25" font-weight="${given || hot ? 700 : 400}" fill="${hot ? "#1c7a37" : given ? "#1d2733" : "#6b7785"}">${st.cells[i]}</text>`);
      continue;
    }
    if (s.focus) {
      if (!has(st, i, s.focus) || s.yes?.includes(i) || s.no?.includes(i)) continue;
      const cut = s.gone?.includes(i);
      o.push(`<text x="${x}" y="${y + 6}" font-size="17" font-weight="700" fill="${cut ? "#c0271d" : "#1f5fae"}">${s.focus}</text>`);
      if (cut) o.push(`<path d="M${x - 9} ${y + 8}L${x + 9} ${y - 8}" stroke="#c0271d" stroke-width="2"/>`);
    } else {
      for (let n = 1; n <= 9; n++) if (has(st, i, n)) o.push(`<text x="${x + (((n - 1) % 3) - 1) * 12}" y="${y + (Math.floor((n - 1) / 3) - 1) * 12 + 4}" font-size="10" fill="#6b7785">${n}</text>`);
    }
  }
  for (const i of s.ring ?? []) {
    const [x, y] = mid(i), yes = s.yes?.includes(i), no = s.no?.includes(i);
    o.push(`<circle cx="${x}" cy="${y}" r="15" fill="${yes ? "#e08a00" : "#fff"}" stroke="#e08a00" stroke-width="2.5"/>`);
    o.push(`<text x="${x}" y="${y + 6}" font-size="17" font-weight="700" fill="${yes ? "#fff" : no ? "#9aa4af" : "#1f5fae"}">${no ? "×" : s.focus}</text>`);
  }
  return `<svg viewBox="0 0 ${S * 9 + M * 2} ${S * 9 + M * 2}" text-anchor="middle" role="img" aria-label="${s.title}">${o.join("")}</svg>`;
}

let clock = 0;
const time = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
const cards = scenes.map((s, n) => {
  const from = time(clock);
  clock += s.seconds;
  return `<section><div class="b">${board(s)}</div><div><p class="t">${from} から ${s.seconds}秒</p><h2>${n + 1}. ${s.title}</h2>
<p class="say">${s.say}</p>${s.list ? `<ol>${s.list.map((l) => `<li>${l}</li>`).join("")}</ol>` : ""}<p class="note">${s.note}</p></div></section>`;
}).join("\n");
const letters = scenes.reduce((n, s) => n + speak(s.say).length, 0);

writeFileSync(new URL("storyboard.html", folder), `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${name} 説明動画の絵コンテ</title>
<style>
body { margin: 0 auto; max-width: 900px; padding: 32px 20px 64px; font: 16px/1.8 "Hiragino Sans", "Noto Sans JP", sans-serif; color: #1d2733; background: #fbf9f5; }
h1 { font-size: 26px; margin: 0; } .sum { color: #5b6673; margin: 4px 0 24px; }
section { display: grid; grid-template-columns: 340px 1fr; gap: 28px; padding: 24px 0; border-top: 1px solid #d9d5cc; }
.b { background: #fff; } svg { display: block; width: 100%; font-family: inherit; }
h2 { font-size: 19px; margin: 0 0 8px; } .t { margin: 0; color: #5b6673; font-size: 14px; }
.say { margin: 0 0 12px; font-size: 17px; } .note { margin: 0; color: #5b6673; font-size: 14px; } ol { margin: 0 0 12px; padding-left: 1.4em; }
@media (max-width: 700px) { section { grid-template-columns: 1fr; gap: 14px; } }
</style></head><body>
<h1>${name} 説明動画の絵コンテ</h1>
<p class="sum">約${time(clock)}、${scenes.length}場面。読み上げ${letters}文字。大きい文字が台本、小さい文字が画面の動きです。</p>
${cards}
</body></html>
`);
console.log(`${scenes.length}場面 ${time(clock)} ${letters}文字`);
