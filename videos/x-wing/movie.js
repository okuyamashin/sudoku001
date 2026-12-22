// 声の発声時刻に合わせて、各場面を時刻 t の絵として描く。
import { has, scenes } from "./scenes.js";
import { TECHNIQUES, applyStep } from "../../src/techniques.js";

export const [W, H, FPS] = [1920, 1080, 30];
const LEAD = 0.35, TAIL = 0.6; // 声の前後の間（秒）
const C = { ink: "#1d2733", soft: "#6b7785", blue: "#1f5fae", line: "#e08a00", pale: "#f0b660", red: "#c0271d", green: "#1c7a37", bg: "#fbf9f5" };
const FONT = '"Hiragino Sans", "Noto Sans JP", sans-serif';
const [BX, BY, S] = [90, 60, 96];
const at = (r, c) => (r - 1) * 9 + c - 1;
const row = (r) => Array.from({ length: 9 }, (_, i) => at(r, i + 1));
const col = (c) => Array.from({ length: 9 }, (_, i) => at(i + 1, c));
const [a, b, c, d] = scenes[3].ring;
const q = scenes[11].ring;
const all = (cells, t = -9) => cells.map((i) => [i, t]);

// cue("語") は、その語を読み始める時刻。[マス, 時刻] の時刻に、その印が現れる
const plans = [
  (cue) => ({ mode: "all", big: cue("エックス"), heading: "" }),
  () => ({ mode: "focus", focusAt: 0.3, heading: "4だけを見る" }),
  (cue) => ({ bands: [[row(5), 0.2]], ring: [[a, cue("4列目")], [b, cue("8列目")]], heading: "5行目の4は、2か所だけ" }),
  (cue) => ({ bands: [[row(5), -9], [row(7), 0.2]], ring: [...all([a, b]), [c, cue("4列目")], [d, cue("8列目")]], box: cue("4つのマス"), heading: "7行目の4も、同じ2列だけ" }),
  (cue) => ({ ring: all([a, b, c, d]), yes: [[a, cue("左なら")], [d, cue("右に")]], no: [[b, cue("左なら") + 0.5], [c, cue("もう使えない")]], lines: [[a, d, cue("右に") + 0.2]], heading: "5行目が左なら、7行目は右" }),
  (cue) => ({ ring: all([a, b, c, d]), yes: [[b, cue("右なら")], [c, cue("左です")]], no: [[a, cue("右なら") + 0.4], [d, cue("7行目")]], lines: [[b, c, cue("左です") + 0.2]], heading: "5行目が右なら、7行目は左" }),
  (cue) => ({ ring: all([a, b, c, d]), bands: [[col(4), cue("4列目")], [col(8), cue("8列目")]], lines: [[a, d, cue("2本の")], [b, c, cue("2本の") + 0.5]], heading: "どちらでも、4は\nこの4マスに入る" }),
  (cue) => ({ ring: all([a, b, c, d]), bands: [[col(4), -9], [col(8), -9]], tint: scenes[7].gone.map((i) => [i, cue("ほかのマス")]), cut: scenes[7].gone.map((i, n) => [i, cue("3か所") + n * 0.4]), heading: "この2列の、ほかの4は\n消せる" }),
  (cue, end) => ({ bands: [[row(2), 0.2]], placed: cue("ここが"), fill: [cue("この先は"), end], heading: "2行目の4が決まる" }),
  (cue) => ({ bands: [[row(5), cue("次に")], [row(7), cue("次に") + 0.4]], ring: [[a, cue("2か所")], [b, cue("2か所") + 0.3], [c, cue("2本")], [d, cue("2本") + 0.3]], box: cue("列が"), cut: scenes[7].gone.map((i, n) => [i, cue("ほかのマス") + n * 0.3]), heading: "見つけ方", list: [cue("まず"), cue("次に"), cue("列が")] }),
  () => ({ heading: "2のX-Wingは\nどこにある？", wait: true }),
  (cue) => ({ bands: [[col(1), cue("1列目")], [col(9), cue("9列目")]], ring: [[q[0], cue("2行目")], [q[1], cue("2行目") + 0.3], [q[2], cue("7行目")], [q[3], cue("7行目") + 0.3]], box: cue("だけ"), tint: scenes[11].gone.map((i) => [i, cue("この2行")]), cut: scenes[11].gone.map((i, n) => [i, cue("消せます") + n * 0.3]), heading: "答えは\n1列目と9列目" }),
  (cue) => ({ mode: "all", placed: cue("イチに"), big: cue("エックス"), heading: "2行3列が1に決まる" }),
];

/** voices: 場面ごとの { text, chars, starts, ends, duration } */
export function buildTimeline(voices, speak) {
  let clock = 0;
  return scenes.map((scene, n) => {
    const v = voices[n], text = v.chars.join("");
    if (text !== speak(scene.say)) throw new Error(`場面${n + 1}の声が台本と違う`);
    const cue = (word) => {
      const i = text.indexOf(word);
      if (i < 0) throw new Error(`場面${n + 1}に「${word}」がない`);
      return LEAD + v.starts[i];
    };
    const spokenEnd = LEAD + v.duration;
    let used = 0;
    const captions = scene.say.match(/[^。]+。/g).map((s) => {
      const from = LEAD + v.starts[used];
      used += speak(s).length;
      return [from, s];
    });
    const wait = scene.wait ?? 0, length = Math.ceil((spokenEnd + TAIL + wait) * FPS) / FPS;
    const plan = { mode: "focus", bands: [], ring: [], yes: [], no: [], lines: [], tint: [], cut: [], ...plans[n](cue, spokenEnd) };
    const item = { scene, plan, captions, start: clock, length, spokenEnd, voiceAt: clock + LEAD };
    clock += length;
    return item;
  });
}

const ease = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const shown = (t, from, len = 0.35) => (from === undefined ? 0 : ease((t - from) / len));
const xy = (i) => [BX + (i % 9) * S, BY + Math.floor(i / 9) * S];
const mid = (i) => xy(i).map((v) => v + S / 2);

const singles = TECHNIQUES.filter((t) => t.rank === 1);
const fills = new Map();
/** 決まった数字のあと、簡単な手で埋まる順番 */
function fillOrder(scene) {
  if (!fills.has(scene)) {
    const s = structuredClone(scene.b.before), order = [];
    for (let step; (step = singles.flatMap((t) => t.find(s))[0]);) {
      applyStep(s, step);
      for (const p of step.placements) order.push([p.cell, p.digit]);
    }
    fills.set(scene, order);
  }
  return fills.get(scene);
}

export function draw(g, item, t) {
  const { scene, plan } = item, st = scene.b.before;
  const text = (s, x, y, size, colour, weight = 400, alpha = 1) => {
    if (alpha <= 0) return;
    g.globalAlpha = alpha; g.fillStyle = colour; g.font = `${weight} ${size}px ${FONT}`; g.fillText(s, x, y); g.globalAlpha = 1;
  };
  const box = (i, colour, alpha) => { const [x, y] = xy(i); g.globalAlpha = alpha; g.fillStyle = colour; g.fillRect(x, y, S, S); g.globalAlpha = 1; };
  g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
  g.fillStyle = "#fff"; g.fillRect(BX, BY, S * 9, S * 9);
  g.textAlign = "center"; g.textBaseline = "middle"; g.lineCap = "round";

  for (const [cells, from] of plan.bands) for (const i of cells) box(i, C.blue, 0.13 * shown(t, from));
  for (const [i, from] of plan.tint) box(i, C.red, 0.16 * shown(t, from));
  if (plan.placed) box(scene.placed, C.green, 0.2 * shown(t, plan.placed));

  g.strokeStyle = C.ink;
  for (let k = 0; k <= 9; k++) {
    g.lineWidth = k % 3 ? 1.5 : 5;
    g.beginPath(); g.moveTo(BX + k * S, BY); g.lineTo(BX + k * S, BY + S * 9); g.moveTo(BX, BY + k * S); g.lineTo(BX + S * 9, BY + k * S); g.stroke();
  }
  if (plan.box) {
    const cells = plan.ring.map(([i]) => i), [x, y] = mid(Math.min(...cells)), [x2, y2] = mid(Math.max(...cells));
    g.globalAlpha = shown(t, plan.box); g.strokeStyle = C.pale; g.lineWidth = 6; g.setLineDash([14, 12]); g.strokeRect(x, y, x2 - x, y2 - y); g.setLineDash([]); g.globalAlpha = 1;
  }
  for (const [p, r, from] of plan.lines) {
    const k = shown(t, from, 0.5); if (!k) continue;
    const [x, y] = mid(p), [x2, y2] = mid(r);
    g.strokeStyle = C.pale; g.lineWidth = 12; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x2 - x) * k, y + (y2 - y) * k); g.stroke();
  }

  const order = plan.fill ? fillOrder(scene) : [];
  const filled = new Map(order.map(([i, n], k) => [i, [n, plan.fill[0] + ((plan.fill[1] - plan.fill[0]) * k) / order.length]]));
  const time = (list, i) => list.find(([j]) => j === i)?.[1];
  const focusing = plan.mode === "all" ? 0 : plan.focusAt === undefined ? 1 : shown(t, plan.focusAt, 0.6);
  for (let i = 0; i < 81; i++) {
    const [x, y] = mid(i), ringed = shown(t, time(plan.ring, i));
    if (st.cells[i] && i !== scene.placed) {
      const given = scene.b.puzzle[i] !== "0";
      text(st.cells[i], x, y + 3, 58, given ? C.ink : C.soft, given ? 700 : 400);
      continue;
    }
    if (i === scene.placed) {
      const k = shown(t, plan.placed);
      text(st.cells[i], x, y + 3, 40 + 24 * k, C.green, 700, k);
      if (scene.focus) text(scene.focus, x, y + 2, 38, C.blue, 700, 1 - k);
      continue;
    }
    const f = filled.get(i), solved = f ? shown(t, f[1], 0.25) : 0;
    if (f) text(f[0], x, y + 3, 58, C.green, 400, solved);
    if (focusing < 1) for (let n = 1; n <= 9; n++) if (has(st, i, n)) text(n, x + (((n - 1) % 3) - 1) * 29, y + (Math.floor((n - 1) / 3) - 1) * 28 + 2, 24, C.soft, 400, 1 - focusing);
    if (!focusing || !has(st, i, scene.focus)) continue;
    const yes = shown(t, time(plan.yes, i)), no = shown(t, time(plan.no, i)), cut = shown(t, time(plan.cut, i));
    if (ringed) {
      g.globalAlpha = ringed; g.fillStyle = "#fff"; g.strokeStyle = C.line; g.lineWidth = 6;
      g.beginPath(); g.arc(x, y, 36, 0, 7); g.fill(); g.stroke();
      if (yes) { g.globalAlpha = yes; g.fillStyle = C.line; g.beginPath(); g.arc(x, y, 36, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    }
    text(scene.focus, x, y + 2, 40, cut ? C.red : C.blue, 700, focusing * (1 - solved) * (1 - yes) * (1 - no));
    text(scene.focus, x, y + 2, 40, "#fff", 700, yes);
    text("×", x, y, 48, "#8b95a1", 700, no);
    if (cut) { g.strokeStyle = C.red; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 24, y + 22); g.lineTo(x - 24 + 48 * cut, y + 22 - 44 * cut); g.stroke(); }
  }

  // 右側の見出しと手順
  g.textAlign = "left";
  const px = 1040, pw = 800;
  text("X-Wing", px, 96, 34, C.soft, 700, scene.title === "つまずく" ? 0 : 1);
  plan.heading.split("\n").forEach((l, k) => text(l, px, 190 + k * 78, 56, C.ink, 700));
  if (plan.list) scene.list.forEach((l, k) => {
    const on = shown(t, plan.list[k]), y = 330 + k * 170;
    g.globalAlpha = on; g.fillStyle = C.line; g.beginPath(); g.arc(px + 30, y, 30, 0, 7); g.fill(); g.globalAlpha = 1;
    g.textAlign = "center"; text(k + 1, px + 30, y + 2, 34, "#fff", 700, on); g.textAlign = "left";
    const cutAt = l.length > 15 ? l.indexOf("、") + 1 : 0;
    (cutAt ? [l.slice(0, cutAt), l.slice(cutAt)] : [l]).forEach((p, m, ps) => text(p, px + 84, y + 2 + (m - (ps.length - 1) / 2) * 54, 40, C.ink, 400, on));
  });
  if (plan.wait && t > item.spokenEnd) {
    const left = Math.max(0, 1 - (t - item.spokenEnd) / scene.wait);
    g.fillStyle = "#e2ded4"; g.fillRect(px, 380, pw, 10); g.fillStyle = C.line; g.fillRect(px, 380, pw * left, 10);
  }
  if (plan.big) {
    const k = shown(t, plan.big, 0.5);
    g.globalAlpha = 0.9 * k; g.fillStyle = C.bg; g.fillRect(0, 0, W, H - 116); g.globalAlpha = 1;
    g.textAlign = "center"; text("X-Wing", W / 2, 450, 190, C.ink, 700, k); text("数独のテクニック", W / 2, 620, 50, C.soft, 400, k);
  }
  // 字幕
  const caption = plan.wait && t > item.spokenEnd + 0.3 ? null : item.captions.findLast(([from]) => t >= from - 0.1);
  if (caption) { g.textAlign = "center"; const size = caption[1].length > 38 ? 40 : 44; text(caption[1], W / 2, 1014, size, C.ink, 400); }
}
