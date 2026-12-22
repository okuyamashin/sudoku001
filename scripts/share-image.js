// X や LINE などに URL を貼ったときに出る画像 web/share.png（1200×630）を作る。使い方: node scripts/share-image.js
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { at, scenes } from "../videos/singles/scenes.js";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const [W, H, S, X, Y] = [1200, 630, 60, 612, 45];
const C = { ink: "#1d2733", soft: "#7f8b98", navy: "#14304f", line: "#f08c00", pale: "#ffb84d", green: "#1c7a37", blue: "#1f5fae" };
const mid = (i) => [X + (i % 9) * S + S / 2, Y + Math.floor(i / 9) * S + S / 2];

// 「左のブロックで、9はどこに入る？」の場面。盤と印は動画の台本で照合済み
const s = scenes.find((x) => x.rays && x.focus === 9), goal = at(6, 2), o = [];
const tint = (i, colour, alpha) => { const [x, y] = mid(i); o.push(`<rect x="${x - S / 2}" y="${y - S / 2}" width="${S}" height="${S}" fill="${colour}" opacity="${alpha}"/>`); };
const text = (t, i, size, colour, weight = 600) => { const [x, y] = mid(i); o.push(`<text x="${x}" y="${y + size * 0.36}" font-size="${size}" font-weight="${weight}" fill="${colour}" text-anchor="middle">${t}</text>`); };
o.push(`<rect x="${X}" y="${Y}" width="${S * 9}" height="${S * 9}" fill="#fff"/>`);
for (const i of s.bands[0]) if (i !== goal) tint(i, C.blue, 0.13);
tint(goal, C.green, 0.28);
for (let k = 0; k <= 9; k++) o.push(`<path d="M${X + k * S} ${Y}v${S * 9}M${X} ${Y + k * S}h${S * 9}" stroke="${C.ink}" stroke-width="${k % 3 ? 1.2 : 5}" stroke-linecap="square"/>`);
const sources = s.rays.map((r) => r.source);
for (const { cells, source } of s.rays) {
  const far = cells.filter((i) => s.crossed.includes(i)).sort((p, q) => Math.abs(q - source) - Math.abs(p - source))[0], [x, y] = mid(source), [x2, y2] = mid(far);
  o.push(`<path d="M${x} ${y}L${x2} ${y2}" stroke="${C.pale}" stroke-width="10" stroke-linecap="round"/>`);
}
for (let i = 0; i < 81; i++) {
  const [x, y] = mid(i);
  if (sources.includes(i)) { o.push(`<circle cx="${x}" cy="${y}" r="25" fill="${C.line}" stroke="#fff" stroke-width="4"/>`); text(9, i, 37, "#fff", 800); }
  else if (i === goal) text("?", i, 50, C.green, 800);
  else if (s.crossed.includes(i)) text("×", i, 38, C.ink, 700);
  else if (s.p[i] !== "0") text(s.p[i], i, 34, C.soft);
}
const words = [["どう解くか、分かる", 200, 54, "#ffd166"], ["数独の解説", 328, 100, "#fff"], ["盤を入れると、", 420, 44, "#fff"], ["1手ずつ説明します", 480, 44, "#fff"]]
  .map(([t, y, size, colour]) => `<text x="56" y="${y}" font-size="${size}" font-weight="800" fill="${colour}">${t}</text>`).join("");

const tmp = mkdtempSync(join(tmpdir(), "share-")), page = join(tmp, "p.html"), out = fileURLToPath(new URL("../web/share.png", import.meta.url));
try {
  writeFileSync(page, `<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0}svg{display:block;font-family:"Hiragino Sans","Noto Sans JP",sans-serif}</style><svg width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${C.navy}"/>${o.join("")}${words}</svg>`);
  execFileSync(CHROME, ["--headless=new", `--user-data-dir=${join(tmp, "profile")}`, "--no-first-run", "--hide-scrollbars", "--force-device-scale-factor=1", `--window-size=${W},${H}`, `--screenshot=${out}`, `file://${page}`], { stdio: "ignore" });
  console.log(out);
} finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
