// 解説を場面の並びにする。ページの再生と動画の書き出しで同じものを使う。
import { applyStep, cellName, createState, describeReason, describeResult } from "../src/techniques.js";

const copy = (s) => ({ ...s, cells: [...s.cells], cands: [...s.cands] });

/** 文字数に応じた表示秒数。ランク 2 以上の手で使う */
const readingTime = (text) => 2 + text.length * 0.1;
/** ランク 1 の手は説明せず、流れだけを見せる */
const QUICK = { focus: 0.7, result: 0.4 };

const LETTERS = { X: "エックス", Y: "ワイ", Z: "ゼット", W: "ダブリュー" };

const forVoice = (text) => text
  .replace(/([WXYZ]+)-Wing/g, (_, letters) => [...letters].map((c) => LETTERS[c]).join("") + "ウイング")
  .replace(/・/g, "、").replace(/ → /g, "、").replace(/（.*?）/g, "");

/** 読み上げる文。耳で追えるように、マスが多いときは数だけを言う */
function narrate(step) {
  const [digit] = step.digits;
  let reason = describeReason(step);
  if (step.technique === "simple-colouring") {
    reason = `${digit}の候補を2つの組に分けると、どちらか一方の組がすべて正解になる。`
      + (step.wrong ? "片方の組は、同じ列やブロックで重なるので誤り" : "消すマスは、どちらの組からも見えている");
  } else if (step.technique === "trial" && step.chain.length > 3) {
    const { house, digit: missing } = step.conflict;
    reason = `${cellName(step.cells[0])}を${digit}とすると、${step.chain.length}手先で、`
      + (house ? `${house}に${missing}の入る場所がなくなる` : "入る数字のないマスができる");
  }
  const count = step.eliminations.length;
  const result = count > 3 ? `そこで、${count}か所のメモを消す` : `そこで、${describeResult(step)}`;
  return { focus: forVoice(`${step.name}。${reason}。`), result: forVoice(`${result}。`) };
}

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
    const quick = step.rank === 1;
    const speech = quick ? {} : narrate(step);
    scenes.push({
      ...text, type: "focus", state: copy(state), speech: speech.focus,
      seconds: quick ? QUICK.focus : readingTime(text.reason),
    });
    applyStep(state, step);
    scenes.push({
      ...text, type: "result", state: copy(state), speech: speech.result,
      seconds: quick ? QUICK.result : Math.min(5, readingTime(text.result)),
    });
  });
  scenes.push({
    type: "outro", state: copy(state), title: "完成",
    reason: `${steps.length}手すべてに理由がありました。`, result: "", seconds: 4,
  });
  return scenes.map((s) => ({ ...s, puzzle, total: steps.length }));
}
