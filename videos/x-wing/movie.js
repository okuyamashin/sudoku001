// X-Wing の説明動画の動き。
import { createMovie } from "../candidates.js";
import * as script from "./scenes.js";

export { FPS, H, W } from "../candidates.js";
const { scenes } = script;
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

export const { buildTimeline, draw } = createMovie(script, plans);
