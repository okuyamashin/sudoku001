// ポインティングの説明動画の台本。書いてある事実は、読み込むたびに盤面と照合する。
import { TECHNIQUES, applyStep, boxOf, createState, findAll, solveByLogic } from "../../src/techniques.js";

export const name = "ポインティング";

function check(ok, message = "台本と盤面が合わない") {
  if (!ok) throw new Error(message);
}
const same = (x, y, message = "台本と盤面が合わない") => check(JSON.stringify(x) === JSON.stringify(y), `${message}: ${JSON.stringify(x)}`);
export const at = (r, c) => (r - 1) * 9 + c - 1;
export const row = (r) => Array.from({ length: 9 }, (_, i) => at(r, i + 1));
export const col = (c) => Array.from({ length: 9 }, (_, i) => at(i + 1, c));
export const block = (n) => Array.from({ length: 81 }, (_, i) => i).filter((i) => boxOf(i) === n - 1);
const singles = TECHNIQUES.filter((t) => t.rank === 1);
export const has = (s, i, d) => !s.cells[i] && Boolean(s.cands[i] & (1 << (d - 1)));
const spots = (s, cells, d) => cells.filter((i) => has(s, i, d));
const empty = (s, cells) => cells.filter((i) => !s.cells[i]);

function prepare(puzzle, pair, digit) {
  const before = solveByLogic(puzzle, singles).state;
  check(singles.every((t) => !t.find(before).length), "数字が決まる場所が残っている");
  const found = findAll(before).filter((s) => s.technique === "pointing");
  same(found.length, 1, "ポインティングが1つではない");
  same([found[0].cells, found[0].digits], [pair, [digit]]);
  const after = structuredClone(before);
  applyStep(after, found[0]);
  const rest = structuredClone(after);
  for (let next; (next = singles.flatMap((t) => t.find(rest))[0]);) applyStep(rest, next);
  check(rest.cells.every(Boolean), "このあと、簡単な手だけでは解けない");
  return { puzzle, before, after, rest, gone: found[0].eliminations.map((e) => e.cell) };
}

// ---- 例題: ブロック4で、3は 5行目にだけ入る ----
const [L, R] = [at(5, 1), at(5, 3)];
const main = prepare("000000000710805046900040001029070460000000000401000705040030080205000107608010904", [L, R], 3);
same(main.before.cells.filter((x) => !x).length, 35);
const low = at(6, 2), source = at(9, 2), goal = at(4, 9);
same(empty(main.before, block(4)), [L, R, low]);
same(main.before.cells[source], 3);
same(spots(main.before, block(4), 3), [L, R]);
same(main.gone, [at(5, 4), at(5, 6), at(5, 7), at(5, 9)]);
same(spots(main.before, block(6), 3).length, 3);
same(spots(main.after, block(6), 3), [goal]);

// ---- 練習問題: ブロック7で、8は 1列目にだけ入る ----
const [U, D] = [at(7, 1), at(8, 1)];
const quiz = prepare("040300000000400790000067230500000900100090005006000007071930000065002000000008060", [U, D], 8);
const answer = at(3, 3);
same(quiz.gone, [at(3, 1), at(6, 1)]);
same(empty(quiz.before, block(7)).filter((i) => i !== U && i !== D), [at(9, 1), at(9, 2), at(9, 3)]);
same(quiz.before.cells[at(9, 6)], 8);
same(spots(quiz.after, block(1), 8), [answer]);

const done = (b, i, n) => {
  const s = structuredClone(b.after);
  applyStep(s, { placements: [{ cell: i, digit: n }], eliminations: [] });
  return { ...b, before: s };
};

export const scenes = [
  { title: "つまずく", b: main, say: "3つのシングルで進めて、残りは35マス。でも、数字が1つに決まる場所は、もうありません。そんなときの次の一手が、ポインティングです。", note: "全部の候補を表示。最後の文で題名「ポインティング」を大きく出す" },
  { title: "3だけを見る", b: main, focus: 3, say: "数字の3だけに注目しましょう。小さい青い3は、3が入るかもしれない場所。候補といいます。", note: "ほかの候補を消し、3だけを残す" },
  { title: "ブロックを1つ選ぶ", b: main, focus: 3, bands: [block(4)], ray: [source, low], no: [low], say: "左側の、真ん中のブロックを見てください。空きは3マス。でも、下のマスには入りません。同じ列に、もう3があるからです。", note: "ブロックに色を付ける → 下の3から線を伸ばし、当たったマスに×を付ける" },
  { title: "候補が横に並ぶ", b: main, focus: 3, bands: [block(4)], ring: [L, R], say: "残った候補は、2つ。どちらも、5行目に並んでいます。ここがポイントです。", note: "2つの3を順に囲む" },
  { title: "もし左が3なら", b: main, focus: 3, bands: [row(5)], ring: [L, R], yes: [L], no: [R, ...main.gone], say: "もし、左のマスが3なら。5行目には、もう3は入りません。", note: "左に3を置き、5行目のほかの候補に×を付ける" },
  { title: "もし右が3なら", b: main, focus: 3, bands: [row(5)], ring: [L, R], yes: [R], no: [L, ...main.gone], say: "右のマスが3でも、同じこと。5行目のほかのマスに、3は入りません。", note: "3を右へ移す。右側の×は動かないので、結果が同じだと見て分かる" },
  { title: "消せる場所", b: main, focus: 3, bands: [row(5)], ring: [L, R], arrow: [R, at(5, 9)], gone: main.gone, say: "どちらになっても、5行目の3は、このブロックの中。だから、ブロックの外の3は消せます。並んだ候補が、消す方向を指しているので、ポインティングです。", note: "囲んだ2マスから右へ矢印を伸ばし、通った赤い3を1つずつ消す" },
  { title: "次の数字が決まる", b: done(main, goal, 3), focus: 3, bands: [block(6)], placed: goal, say: "すると、右側の、真ん中のブロックで3が入るのは、ここだけ。3に決まります。この先は、簡単な手だけで最後まで解けます。", note: "3を置いたあと、残りのマスを早送りで埋めて完成させる" },
  { title: "見つけ方のまとめ", b: main, focus: 3, bands: [block(4)], ring: [L, R], arrow: [R, at(5, 9)], list: ["数字とブロックを、1つずつ選ぶ", "候補が、1本の行か列に並んでいるか見る", "並んでいたら、ブロックの外の候補を消す"], say: "見つけ方です。まず、数字とブロックを1つずつ選びます。次に、その候補が、1本の行か列に並んでいるかを見ます。並んでいたら、その行や列の、ブロックの外の候補を消します。", note: "3つの文を、声に合わせて1つずつ出す" },
  { title: "練習問題", b: quiz, focus: 8, wait: 7, say: "では問題です。今度は、縦に並ぶ8を探してください。どのブロックで、どの8が消せるでしょう。", note: "読み終わったら7秒待つ。残り時間を細い線で見せる" },
  { title: "答え", b: quiz, focus: 8, bands: [block(7)], ring: [U, D], arrow: [U, at(1, 1)], gone: quiz.gone, say: "答えは、左下のブロックです。8の候補は、どちらも1列目。だから、1列目の上にある、2つの8を消せます。", note: "2つの8を囲む → 上へ矢印を伸ばす → 赤い8を消す、の順" },
  { title: "しめくくり", b: done(quiz, answer, 8), focus: 8, bands: [block(1)], placed: answer, say: "おかげで、左上のブロックの8が決まりました。行き詰まったら、ブロックの中で並んだ候補。ポインティングを探してみてください。", note: "8を置く。最後に題名を出して終わる" },
];

/** 読み間違えやすい単独の数字を、読みで書く */
const READ = { 3: "サン", 8: "ハチ" };
export const speak = (text) => text.replace(/(?<!\d)([38])(?=[がはをだにのでな、])/g, (_, n) => READ[n]);
for (const s of scenes) s.seconds = Math.round(speak(s.say).length / 6.3 + 1 + (s.wait ?? 0));
