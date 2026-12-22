// X-Wing の説明動画の台本。書いてある事実は、読み込むたびに盤面と照合する。
import { TECHNIQUES, applyStep, createState, findAll, solveByLogic } from "../../src/techniques.js";

export const name = "X-Wing";

function check(ok, message = "台本と盤面が合わない") {
  if (!ok) throw new Error(message);
}
const same = (x, y, message) => check(JSON.stringify(x) === JSON.stringify(y), message);

const at = (r, c) => (r - 1) * 9 + c - 1;
const singles = TECHNIQUES.filter((t) => t.rank === 1);
const row = (r) => Array.from({ length: 9 }, (_, i) => at(r, i + 1));
const col = (c) => Array.from({ length: 9 }, (_, i) => at(i + 1, c));
export const has = (s, i, d) => !s.cells[i] && Boolean(s.cands[i] & (1 << (d - 1)));
const spots = (s, cells, d) => cells.filter((i) => has(s, i, d));

function prepare(puzzle, corners, digit) {
  const before = solveByLogic(puzzle, singles).state;
  const found = findAll(before);
  check(found.every((s) => s.rank >= 4), "簡単な手が残っている");
  const match = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
  const step = found.find((s) => s.technique === "x-wing" && s.digits[0] === digit && match(s.cells, corners));
  check(step, "X-Wing が見つからない");
  const after = structuredClone(before);
  applyStep(after, step);
  const rest = structuredClone(after);
  for (;;) {
    const next = singles.flatMap((t) => t.find(rest))[0];
    if (!next) break;
    applyStep(rest, next);
  }
  check(rest.cells.every(Boolean), "X-Wing のあと、簡単な手だけでは解けない");
  return { puzzle, before, after, gone: step.eliminations.map((e) => e.cell) };
}

// ---- 例題: 4 が 5行目と7行目で、4列目と8列目だけに入る ----
const [a, b, c, d] = [at(5, 4), at(5, 8), at(7, 4), at(7, 8)];
const main = prepare("000104000000962000904738601000000000601070208409080105005000800290000056043000910", [a, b, c, d], 4);
same(main.before.cells.filter((x) => !x).length, 23);
same(spots(main.before, row(5), 4), [a, b]);
same(spots(main.before, row(7), 4), [c, d]);
same([...main.gone].sort((x, y) => x - y), [at(2, 8), at(4, 4), at(4, 8)]);
same(spots(main.after, row(2), 4), [at(2, 9)]);

// ---- 練習問題: 2 が 1列目と9列目で、2行目と7行目だけに入る ----
const q = [at(2, 1), at(2, 9), at(7, 1), at(7, 9)];
const quiz = prepare("600704005000000000900268001020000090004030200007000600060040050000020000300906004", q, 2);
same(spots(quiz.before, col(1), 2), [q[0], q[2]]);
same(spots(quiz.before, col(9), 2), [q[1], q[3]]);
same([...quiz.gone].sort((x, y) => x - y), [at(2, 3), at(2, 8), at(7, 3)]);
same(quiz.after.cands[at(2, 3)], 1, "2行3列は 1 だけ");

const done = (s, i, n) => {
  const t = structuredClone(s);
  applyStep(t, { placements: [{ cell: i, digit: n }], eliminations: [] });
  return t;
};

export const scenes = [
  { title: "つまずく", b: main, say: "残りは23マス。でも、数字が1つに決まる場所は、もうどこにもありません。こんなときに使えるのが、X-Wingです。", note: "全部の候補を表示。2文目で盤を少し暗くし、題名「X-Wing」を大きく出す" },
  { title: "4だけを見る", b: main, focus: 4, say: "数字の4だけに注目しましょう。青い4は、4が入るかもしれない場所です。", note: "ほかの候補を消し、4だけを残す" },
  { title: "1本目の行", b: main, focus: 4, bands: [row(5)], ring: [a, b], say: "5行目で4が入るのは、4列目と8列目の、2か所だけです。", note: "5行目に帯を引き、2マスを順に囲む" },
  { title: "2本目の行", b: main, focus: 4, bands: [row(5), row(7)], ring: [a, b, c, d], box: true, say: "7行目を見ると、こちらも同じ、4列目と8列目だけ。4つのマスが、きれいな長方形になりました。", note: "7行目の帯を引き、4マスを長方形で結ぶ" },
  { title: "もし左上が4なら", b: main, focus: 4, ring: [a, b, c, d], yes: [a, d], no: [b, c], line: [[a, d]], say: "もし、5行目の4が左なら。4列目はもう使えないので、7行目の4は右に決まります。", note: "左上に4を置く → 左下に× → 右下に4、の順に1つずつ" },
  { title: "もし右上が4なら", b: main, focus: 4, ring: [a, b, c, d], yes: [b, c], no: [a, d], line: [[b, c]], say: "反対に、5行目の4が右なら、7行目の4は左です。", note: "前の画面と対になる動き。ここは短く" },
  { title: "どちらでも同じこと", b: main, focus: 4, bands: [col(4), col(8)], ring: [a, b, c, d], line: [[a, d], [b, c]], say: "どちらになっても、4列目と8列目の4は、この4マスのどこかに入ります。2本の斜めの線が、Xの形ですね。", note: "2本の対角線を重ねてXにし、4列目と8列目に帯を引く" },
  { title: "消せる場所", b: main, focus: 4, bands: [col(4), col(8)], ring: [a, b, c, d], gone: main.gone, say: "だから、この2列のほかのマスに、4は入りません。3か所の4を消せます。", note: "赤い4を1つずつ消す" },
  { title: "次の数字が決まる", b: { ...main, before: done(main.after, at(2, 9), 4) }, focus: 4, bands: [row(2)], placed: at(2, 9), say: "すると、2行目で4が入るのは、9列目だけ。ここが4に決まります。この先は、簡単な手だけで最後まで解けます。", note: "4を置いたあと、残りのマスを早送りで埋めて完成させる" },
  { title: "見つけ方のまとめ", b: main, focus: 4, bands: [row(5), row(7)], ring: [a, b, c, d], box: true, list: ["1つの数字に注目する", "その数字が2か所だけの行を、2本探す", "列がそろっていたら、その2列のほかのマスから消す"], say: "見つけ方です。まず、1つの数字に注目します。次に、その数字が2か所にしか入らない行を、2本探します。列がそろっていたら、その2列のほかのマスから消せます。", note: "3つの文を、声に合わせて1つずつ出す" },
  { title: "練習問題", b: quiz, focus: 2, wait: 7, say: "行と列を入れ替えても、同じことができます。では問題です。今度は縦に見て、2のX-Wingを探してください。", note: "読み終わったら7秒待つ。残り時間を細い線で見せる" },
  { title: "答え", b: quiz, focus: 2, bands: [col(1), col(9)], ring: q, box: true, gone: quiz.gone, say: "答えは、1列目と9列目です。どちらも、2が入るのは2行目と7行目だけ。だから、この2行のほかの2を消せます。", note: "1列目、9列目の帯 → 長方形 → 赤い2を消す、の順" },
  { title: "しめくくり", b: { ...quiz, before: done(quiz.after, at(2, 3), 1) }, placed: at(2, 3), say: "おかげで、2行3列は1に決まりました。行き詰まったら、2か所だけの行を2本。X-Wingを探してみてください。", note: "全部の候補に戻して1を置く。最後に題名を出して終わる" },
];

/** 読み間違えやすいところを、読みで書く。単独の数字は「し」「しち」「く」と読ませない */
const READ = { 1: "イチ", 2: "ニ", 4: "ヨン" };
export const speak = (text) => text
  .replace(/X-Wing/g, "エックスウイング").replace(/Xの/g, "エックスの")
  .replace(/(?<!\d)([124])(?=[がはをだにの、])/g, (_, n) => READ[n]);
for (const s of scenes) s.seconds = Math.round(speak(s.say).length / 6.5 + 1 + (s.wait ?? 0));
