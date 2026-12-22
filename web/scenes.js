// 解説を場面の並びにする。ページの再生と動画の書き出しで同じものを使う。
import { applyStep, createState, describeReason, describeResult } from "../src/techniques.js";

const copy = (s) => ({ ...s, cells: [...s.cells], cands: [...s.cands] });

/** 文字数に応じた表示秒数 */
const readingTime = (text) => 1.4 + text.length * 0.09;

export function makeScenes({ puzzle, steps, rank }) {
  const state = createState(puzzle);
  const hard = [...new Map(steps.filter((s) => s.rank > 1).map((s) => [s.technique, s.name])).values()];
  const intro = hard.length ? `使うテクニック: ${hard.join("、")}` : "数字が直接決まる手だけで解けます";
  const scenes = [{
    type: "intro", state: copy(state), title: "この問題を解いていきます",
    reason: `解は1つだけ。全部で${steps.length}手、必要ランクは${rank}です。`, result: intro,
    seconds: 5,
  }];
  steps.forEach((step, i) => {
    const text = { index: i, step, title: step.name, reason: describeReason(step), result: describeResult(step) };
    scenes.push({ ...text, type: "focus", state: copy(state), seconds: readingTime(text.reason) });
    applyStep(state, step);
    scenes.push({ ...text, type: "result", state: copy(state), seconds: Math.min(4, 0.6 + text.result.length * 0.05) });
  });
  scenes.push({
    type: "outro", state: copy(state), title: "完成",
    reason: `${steps.length}手すべてに理由がありました。`, result: "", seconds: 4,
  });
  return scenes.map((s) => ({ ...s, puzzle, total: steps.length }));
}
