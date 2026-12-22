// 声の発声時刻に合わせて、各場面を時刻 t の絵として描く。
import { block, col, fillOrder, row, scenes } from "./scenes.js";

export const [W, H, FPS] = [1920, 1080, 30];
const LEAD = 0.35, TAIL = 0.6; // 声の前後の間（秒）
const C = { ink: "#1d2733", soft: "#6b7785", blue: "#1f5fae", line: "#e08a00", dark: "#a85f00", pale: "#f0b660", green: "#1c7a37", grey: "#8b95a1", bg: "#fbf9f5" };
const FONT = '"Hiragino Sans", "Noto Sans JP", sans-serif';
const [BX, BY, S] = [90, 60, 96];
const TITLE = "3つのシングル";
const [FULL, HIDDEN, NAKED] = ["フルハウス", "隠れたシングル", "裸のシングル"];
const each = (list, from, gap) => list.map((x, n) => [x, from + n * gap]);
const OLD = -9; // 場面の初めから出ている

// cue("語") は、その語を読み始める時刻。[もの, 時刻] の時刻に、その印が現れる
const plans = [
  (cue) => ({ list: each([[FULL], [HIDDEN], [NAKED]], cue("最初の"), 0.5), big: cue("1つに決まる") }),
  (cue) => ({ bands: [[row(2), cue("横の")], [col(7), cue("縦の")], [block(5), cue("太い")]], heading: "行・列・ブロックに\n1から9が1回ずつ" }),
  (cue) => ({ bands: [[block(5), cue("真ん中")]], ask: cue("空いている"), kicker: `1 ${FULL}`, heading: "空いているのは1マス" }),
  (cue) => ({ bands: [[block(5), OLD]], ask: OLD, strip: OLD, out: each([2, 3, 4, 5, 6, 7, 8, 9], cue("ニから"), 0.17), left: [1, cue("足りない")], placed: cue("だから"), kicker: `1 ${FULL}`, heading: "足りない数字を入れる" }),
  (cue) => ({ bands: [[block(4), cue("左の")]], focusAt: cue("キュウは"), kicker: `2 ${HIDDEN}`, heading: "数字を決めて、\n場所を探す" }),
  (cue) => ({ bands: [[block(4), OLD]], focusAt: OLD, rays: ["1列目", "3列目", "4行目"].map(cue), kicker: `2 ${HIDDEN}`, heading: "9が入らない場所を消す" }),
  (cue) => ({ bands: [[block(4), OLD]], focusAt: OLD, crossedAt: OLD, ask: cue("残ったのは"), placed: cue("キュウに決"), kicker: `2 ${HIDDEN}`, heading: "9の場所は、ここだけ" }),
  (cue) => ({ ask: cue("このマスを"), strip: cue("入る数字を"), kicker: `3 ${NAKED}`, heading: "マスを決めて、\n数字を探す" }),
  (cue) => ({ ask: OLD, strip: OLD, bands: [[row(2), cue("同じ行")], [col(7), cue("同じ列")], [block(3), cue("同じブロック")]], out: [[4, cue("ヨン")], [7, cue("ナナ")], [9, cue("キュウ")], [1, cue("イチ")], [3, cue("サン")], [5, cue("ゴ、")], [8, cue("ハチ")], [6, cue("ロク")]], kicker: `3 ${NAKED}`, heading: "使えない数字を消す" }),
  (cue) => ({ ask: OLD, strip: OLD, bands: [[row(2), OLD], [col(7), OLD], [block(3), OLD]], out: each([4, 7, 9, 1, 3, 5, 8, 6], OLD, 0), left: [2, cue("ニだけ")], placed: cue("だから"), kicker: `3 ${NAKED}`, heading: "残った数字は、1つだけ" }),
  (cue) => {
    const times = [cue("フルハウス"), cue("隠れた"), cue("裸の")];
    return { marks: scenes[10].marks.map((i, n) => [i, times[n]]), list: [[[FULL, "最後の1マスを埋める"], times[0]], [[HIDDEN, "数字を決めて、場所を探す"], times[1]], [[NAKED, "マスを決めて、数字を探す"], times[2]]], heading: "3つのちがい" };
  },
  (cue) => ({ lettersAt: { A: cue("エー"), B: cue("ビー") }, wait: true, kicker: "練習問題", heading: "AとBに入る数字は？\nどちらの手で決まる？" }),
  (cue) => ({ lettersAt: { A: OLD, B: OLD }, focusAt: cue("このブロック"), placed: cue("ニです"), bands: [[block(2), cue("このブロック")]], rays: each([0, 0, 0], cue("このブロック") + 0.3, 0.6).map(([, t]) => t), kicker: "答え", heading: `Aは2\n${HIDDEN}` }),
  (cue) => ({ lettersAt: { B: OLD }, placed: cue("ゴです"), strip: OLD, bands: [[row(7), cue("行と")], [col(1), cue("列と")], [block(7), cue("ブロックを")]], out: each([1, 2, 3, 4, 6, 7, 8, 9], cue("行と"), 0.2), left: [5, cue("残る数字")], kicker: "答え", heading: `Bは5\n${NAKED}` }),
  (cue) => ({ fill: [0.5, cue("まずは")], big: cue("次のテクニック"), heading: "3つの手だけで\n最後まで解ける" }),
];

/** voices: 場面ごとの { chars, starts, duration } */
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
    let used = 0;
    const captions = scene.say.match(/[^。]+。/g).map((s) => {
      const from = LEAD + v.starts[used];
      used += speak(s).length;
      return [from, s];
    });
    const spokenEnd = LEAD + v.duration, length = Math.ceil((spokenEnd + TAIL + (scene.wait ?? 0)) * FPS) / FPS;
    const plan = { bands: [], out: [], marks: [], rays: [], ...plans[n](cue) };
    const item = { scene, plan, captions, start: clock, length, spokenEnd, voiceAt: clock + LEAD };
    clock += length;
    return item;
  });
}

const ease = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const shown = (t, from, len = 0.35) => (from === undefined ? 0 : ease((t - from) / len));
const xy = (i) => [BX + (i % 9) * S, BY + Math.floor(i / 9) * S];
const mid = (i) => xy(i).map((v) => v + S / 2);
const filling = new Map(fillOrder.map(([i, n], k) => [i, [n, k / fillOrder.length]]));

export function draw(g, item, t) {
  const { scene, plan } = item;
  const text = (s, x, y, size, colour, weight = 400, alpha = 1) => {
    if (alpha <= 0) return;
    g.globalAlpha = alpha; g.fillStyle = colour; g.font = `${weight} ${size}px ${FONT}`; g.fillText(s, x, y); g.globalAlpha = 1;
  };
  const tint = (i, colour, alpha) => { const [x, y] = xy(i); g.globalAlpha = alpha; g.fillStyle = colour; g.fillRect(x, y, S, S); g.globalAlpha = 1; };
  g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
  g.fillStyle = "#fff"; g.fillRect(BX, BY, S * 9, S * 9);
  g.textAlign = "center"; g.textBaseline = "middle"; g.lineCap = "round";

  // 行・列・ブロックが重なっても濃くしない
  const bands = new Map();
  for (const [cells, from] of plan.bands) for (const i of cells) bands.set(i, Math.max(bands.get(i) ?? 0, shown(t, from)));
  for (const [i, k] of bands) tint(i, C.blue, 0.13 * k);
  const placed = shown(t, plan.placed);
  // 決まるマス: 注目しているマス、または A・B の印
  const target = scene.placed ?? scene.ask?.[0];
  const letterOf = (i) => (scene.letters?.[i] ?? (i === scene.placed && plan.lettersAt ? (scene.title === "答えA" ? "A" : "B") : null));
  for (let i = 0; i < 81; i++) {
    const l = letterOf(i), on = l ? shown(t, plan.lettersAt[l]) : i === target ? shown(t, plan.ask) : 0;
    if (on) tint(i, C.line, 0.25 * on * (i === scene.placed ? 1 - placed : 1));
  }
  if (scene.placed !== undefined) tint(scene.placed, C.green, 0.22 * placed);
  for (const [i, from] of plan.marks) tint(i, C.green, 0.22 * shown(t, from));

  g.strokeStyle = C.ink;
  for (let k = 0; k <= 9; k++) {
    g.lineWidth = k % 3 ? 1.5 : 5;
    g.beginPath(); g.moveTo(BX + k * S, BY); g.lineTo(BX + k * S, BY + S * 9); g.moveTo(BX, BY + k * S); g.lineTo(BX + S * 9, BY + k * S); g.stroke();
  }

  // 数字から伸びる線と、当たったマスの ×
  const cross = new Map((scene.crossed ?? []).map((i) => [i, shown(t, plan.crossedAt)]));
  (plan.rays ?? []).forEach((from, n) => {
    const { cells, source } = scene.rays[n], hit = cells.filter((i) => cross.has(i)), far = hit.reduce((p, i) => (Math.abs(i - source) > Math.abs(p - source) ? i : p));
    const k = shown(t, from, 0.6), [x, y] = mid(source), [x2, y2] = mid(far);
    if (!k) return;
    g.strokeStyle = C.pale; g.lineWidth = 12; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x2 - x) * k, y + (y2 - y) * k); g.stroke();
    g.globalAlpha = shown(t, from, 0.2); g.fillStyle = "#fff"; g.strokeStyle = C.line; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 38, 0, 7); g.fill(); g.stroke(); g.globalAlpha = 1;
    for (const i of hit) cross.set(i, Math.max(cross.get(i), shown(t, from + 0.35, 0.3)));
  });

  const focus = shown(t, plan.focusAt);
  for (let i = 0; i < 81; i++) {
    const [x, y] = mid(i), n = scene.s.cells[i], given = scene.p[i] !== "0", l = letterOf(i);
    if (i === scene.placed) {
      const before = 1 - placed;
      if (l) text(l, x, y + 2, 54, C.dark, 700, before);
      else text("?", x, y + 2, 54, C.dark, 700, before * shown(t, plan.ask));
      text(n, x, y + 3, 40 + 24 * placed, C.green, 700, placed);
    } else if (plan.fill && filling.has(i)) {
      const [d, k] = filling.get(i);
      text(d, x, y + 3, 58, C.green, 400, shown(t, plan.fill[0] + (plan.fill[1] - plan.fill[0]) * k, 0.25));
    } else if (n) {
      const mark = shown(t, plan.marks.find(([j]) => j === i)?.[1]);
      text(n, x, y + 3, 58, given ? C.ink : C.soft, given ? 700 : 400, 1 - mark);
      text(n, x, y + 3, 58, C.green, 700, mark);
      if (n === scene.focus) text(n, x, y + 3, 58, "#c56f00", 700, focus);
    } else if (l) text(l, x, y + 2, 54, C.dark, 700, shown(t, plan.lettersAt[l]));
    else if (i === target) text("?", x, y + 2, 54, C.dark, 700, shown(t, plan.ask));
    else if (cross.has(i)) text("×", x, y, 54, C.grey, 700, cross.get(i));
  }

  // 右側: 見出し、1〜9 の列、一覧
  const px = 1040, pw = 800;
  g.textAlign = "left";
  if (plan.heading) text(plan.kicker ?? TITLE, px, 96, 36, plan.kicker ? C.dark : C.soft, 700);
  (plan.heading ?? "").split("\n").forEach((l, k) => text(l, px, 190 + k * 78, 56, C.ink, 700));
  g.textAlign = "center";
  const strip = shown(t, plan.strip);
  if (strip) for (let n = 1; n <= 9; n++) {
    const x = px + (n - 1) * 88, y = 400, out = shown(t, plan.out.find(([d]) => d === n)?.[1], 0.25), left = plan.left?.[0] === n ? shown(t, plan.left[1]) : 0;
    g.globalAlpha = strip * (1 - 0.6 * out); g.fillStyle = "#fff"; g.strokeStyle = "#b9c0c8"; g.lineWidth = 2; g.fillRect(x, y, 76, 76); g.strokeRect(x, y, 76, 76);
    if (left) { g.globalAlpha = left; g.fillStyle = C.green; g.fillRect(x, y, 76, 76); }
    g.globalAlpha = 1;
    text(n, x + 38, y + 41, 42, C.ink, 700, strip * (1 - 0.7 * out) * (1 - left)); text(n, x + 38, y + 41, 42, "#fff", 700, left);
    if (out) { g.strokeStyle = C.grey; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 12, y + 62); g.lineTo(x + 12 + 52 * out, y + 62 - 48 * out); g.stroke(); }
  }
  (plan.list ?? []).forEach(([[name, note], from], k) => {
    const on = shown(t, from), y = (plan.heading ? 330 : 270) + k * 180;
    g.globalAlpha = on; g.fillStyle = C.line; g.beginPath(); g.arc(px + 34, y, 34, 0, 7); g.fill(); g.globalAlpha = 1;
    g.textAlign = "center"; text(k + 1, px + 34, y + 2, 38, "#fff", 700, on); g.textAlign = "left";
    text(name, px + 96, y + 2 - (note ? 28 : 0), 48, C.ink, 700, on);
    if (note) text(note, px + 96, y + 34, 40, C.ink, 400, on);
  });
  if (plan.wait && t > item.spokenEnd) {
    const left = Math.max(0, 1 - (t - item.spokenEnd) / scene.wait);
    g.fillStyle = "#e2ded4"; g.fillRect(px, 380, pw, 10); g.fillStyle = C.line; g.fillRect(px, 380, pw * left, 10);
  }
  g.textAlign = "center";
  if (plan.big) {
    const k = shown(t, plan.big, 0.5);
    g.globalAlpha = 0.92 * k; g.fillStyle = C.bg; g.fillRect(0, 0, W, H - 116); g.globalAlpha = 1;
    text(TITLE, W / 2, 450, 150, C.ink, 700, k); text("数独のテクニック", W / 2, 610, 50, C.soft, 400, k);
  }
  const caption = plan.wait && t > item.spokenEnd + 0.3 ? null : item.captions.findLast(([from]) => t >= from - 0.1);
  if (caption) text(caption[1], W / 2, 1014, caption[1].length > 38 ? 40 : 44, C.ink);
}
