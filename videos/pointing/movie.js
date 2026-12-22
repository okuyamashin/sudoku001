// ポインティングの説明動画の動き。
import { createMovie } from "../candidates.js";
import * as script from "./scenes.js";
export { FPS, H, W } from "../candidates.js";

const { at, block, row, scenes } = script;
const [L, R] = scenes[3].ring;
const [U, D] = scenes[10].ring;
const [gone, goneQuiz] = [scenes[6].gone, scenes[10].gone];
const OLD = -9; // 場面の初めから出ている
const each = (cells, from, gap = 0) => cells.map((i, n) => [i, from + n * gap]);

// cue("語") は、その語を読み始める時刻。[マス, 時刻] の時刻に、その印が現れる
const plans = [
  (cue) => ({ mode: "all", big: cue("ポインティング"), heading: "" }),
  () => ({ focusAt: 0.3, heading: "3だけを見る" }),
  (cue) => ({ bands: [[block(4), cue("真ん中")]], ray: [...scenes[2].ray, cue("同じ列")], no: each(scenes[2].no, cue("同じ列") + 0.5), heading: "3は、どこに入る？" }),
  (cue) => ({ bands: [[block(4), OLD]], no: each(scenes[2].no, OLD), ring: [[L, cue("2つ")], [R, cue("2つ") + 0.35]], heading: "候補は2つ。\nどちらも5行目" }),
  (cue) => ({ bands: [[row(5), cue("5行目")]], ring: each([L, R], OLD), yes: [[L, cue("サンなら")]], no: [[R, cue("5行目")], ...each(gone, cue("5行目") + 0.3, 0.2)], heading: "もし、左が3なら" }),
  (cue) => ({ bands: [[row(5), OLD]], ring: each([L, R], OLD), yes: [[R, cue("サンでも")]], no: [[L, cue("サンでも")], ...each(gone, OLD)], heading: "右が3でも、同じ" }),
  (cue) => ({ bands: [[row(5), OLD]], ring: each([L, R], OLD), arrow: [R, at(5, 9), cue("ブロックの外")], tint: each(gone, cue("ブロックの外") + 0.3, 0.2), cut: each(gone, cue("消せます"), 0.25), heading: "ブロックの外の3は\n消せる" }),
  (cue, end) => ({ bands: [[block(6), cue("右側")]], placed: cue("サンに決"), fill: [cue("この先は"), end], heading: "次の3が決まる" }),
  (cue) => ({ bands: [[block(4), cue("数字と")]], ring: [[L, cue("その候補")], [R, cue("その候補") + 0.3]], arrow: [R, at(5, 9), cue("ブロックの外")], cut: each(gone, cue("消します"), 0.2), heading: "見つけ方", list: [cue("まず"), cue("次に"), cue("並んでいたら")] }),
  () => ({ heading: "縦に並ぶ8は、\nどのブロック？", wait: true }),
  (cue) => ({ bands: [[block(7), cue("左下")]], ring: [[U, cue("ハチの候補")], [D, cue("ハチの候補") + 0.35]], arrow: [U, at(1, 1), cue("1列目の上")], tint: each([...goneQuiz].reverse(), cue("1列目の上") + 0.4, 0.4), cut: each([...goneQuiz].reverse(), cue("消せます"), 0.3), heading: "答えは\n左下のブロック" }),
  (cue) => ({ bands: [[block(1), cue("左上")]], placed: cue("ハチが"), big: cue("ポインティング"), heading: "左上の8が決まる" }),
];

export const { buildTimeline, draw } = createMovie(script, plans);
