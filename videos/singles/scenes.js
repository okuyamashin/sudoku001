// ランク1のまとめ動画の台本。書いてある事実は、読み込むたびに盤面と照合する。
import { TECHNIQUES, applyStep, boxOf, createState } from "../../src/techniques.js";

function check(ok, message = "台本と盤面が合わない") {
  if (!ok) throw new Error(message);
}
const same = (x, y, message) => check(JSON.stringify(x) === JSON.stringify(y), `${message ?? "台本と盤面が合わない"}: ${JSON.stringify(x)}`);
export const at = (r, c) => (r - 1) * 9 + c - 1;
export const row = (r) => Array.from({ length: 9 }, (_, i) => at(r, i + 1));
export const col = (c) => Array.from({ length: 9 }, (_, i) => at(i + 1, c));
export const block = (n) => Array.from({ length: 81 }, (_, i) => i).filter((i) => boxOf(i) === n - 1);
const digits = (s, cells) => [...new Set(cells.map((i) => s.cells[i]).filter(Boolean))].sort();
const empty = (s, cells) => cells.filter((i) => !s.cells[i]);
const singles = TECHNIQUES.filter((t) => t.rank === 1);
/** そのマスが決まる手の名前。1 種類だけで決まる例を使う */
const ways = (s, cell) => singles.filter((t) => t.find(s).some((x) => x.placements[0].cell === cell)).map((t) => t.id);

function put(s, cell, digit) {
  const next = structuredClone(s);
  check(next.cands[cell] & (1 << (digit - 1)));
  applyStep(next, { placements: [{ cell, digit }], eliminations: [] });
  return next;
}

/** ブロックの中で digit が入る場所が cell だけになる理由を、行と列だけで確かめる */
function onlyPlace(s, blockNo, digit, cell, lines) {
  const out = new Set(lines.flatMap(([cells, source]) => {
    check(cells.includes(source) && s.cells[source] === digit);
    return cells;
  }));
  same(empty(s, block(blockNo)).filter((i) => !out.has(i)), [cell], "残るマスが違う");
  return empty(s, block(blockNo)).filter((i) => i !== cell);
}

// ---- 例題: 最初の盤のまま、3つの手がすべて使える ----
const puzzle = "008000570409070000203000846000289000080704050000563000945000108000040305026000700";
const s0 = createState(puzzle);
const F = at(5, 5), H = at(6, 2), N = at(2, 7);
same(empty(s0, block(5)), [F]);
check(ways(s0, F).includes("full-house"));
same(digits(s0, block(5)), [2, 3, 4, 5, 6, 7, 8, 9]);
const s1 = put(s0, F, 1);
same(ways(s1, H), ["hidden-single"]);
const crossedH = onlyPlace(s1, 4, 9, H, [[col(1), at(7, 1)], [col(3), at(2, 3)], [row(4), at(4, 6)]]);
check(s1.cands[H].toString(2).split("1").length - 1 >= 3, "ほかの数字も入りそうに見える、とは言えない");
const s2 = put(s1, H, 9);
same(ways(s2, N), ["naked-single"]);
same(digits(s2, row(2)), [4, 7, 9]);
same(digits(s2, col(7)).filter((d) => ![4, 7, 9].includes(d)), [1, 3, 5, 8]);
same(digits(s2, block(3)).filter((d) => ![4, 7, 9, 1, 3, 5, 8].includes(d)), [6]);
const s3 = put(s2, N, 2);
const rest = structuredClone(s3);
export const fillOrder = [];
for (let step; (step = singles.flatMap((t) => t.find(rest))[0]);) {
  applyStep(rest, step);
  for (const p of step.placements) fillOrder.push([p.cell, p.digit]);
}
check(rest.cells.every(Boolean), "3つの手だけでは解けない");

// ---- 練習問題 ----
const quizPuzzle = "420000907087000026105007380009871000000206000000439200072900103960000750801000092";
const q0 = createState(quizPuzzle);
const A = at(3, 5), B = at(7, 1);
same(ways(q0, A), ["hidden-single"]);
same(ways(q0, B), ["naked-single"]);
const crossedA = onlyPlace(q0, 2, 2, A, [[row(1), at(1, 2)], [row(2), at(2, 8)], [col(4), at(5, 4)]]);
const q1 = put(q0, A, 2);
same(digits(q1, [...row(7), ...col(1), ...block(7)]), [1, 2, 3, 4, 6, 7, 8, 9]);
const q2 = put(q1, B, 5);

const inside = (cells, source) => ({ cells, source });
export const scenes = [
  { title: "はじめに", p: puzzle, s: s0, say: "数独には、いろいろなテクニックがあります。でも、いちばん大事なのは、最初の3つ。どれも、答えが1つに決まる場所を見つけるだけです。", note: "盤を見せ、右に3つの名前を順に出す。最後に題名「3つのシングル」" , list: ["フルハウス", "隠れたシングル", "裸のシングル"] },
  { title: "ルールの確認", p: puzzle, s: s0, bands: [row(2), col(7), block(5)], say: "ルールはこれだけ。横の行、縦の列、太い枠のブロック。どこにも、1から9が1回ずつ入ります。", note: "読みに合わせて、行 → 列 → ブロックの順に1つずつ色を付ける" },
  { title: "フルハウス: 空きは1つ", p: puzzle, s: s0, bands: [block(5)], ask: [F], say: "1つ目は、フルハウス。真ん中のブロックを見てください。空いているマスは、1つだけです。", note: "真ん中のブロックに色を付け、空きマスを「?」にする" },
  { title: "フルハウス: 足りない数字", p: puzzle, s: s1, bands: [block(5)], placed: F, strip: { out: [2, 3, 4, 5, 6, 7, 8, 9], left: 1 }, say: "2から9は、もう全部あります。足りないのは1。だから、ここは1に決まります。", note: "右の1〜9の列から、ある数字を順に消していき、残った1を盤に置く" },
  { title: "隠れたシングル: 数字を決めて、場所を探す", p: puzzle, s: s1, bands: [block(4)], focus: 9, say: "2つ目は、隠れたシングル。今度は、数字を1つ決めて、入る場所を探します。左のブロックで、9はどこに入るでしょう。", note: "左のブロックに色を付け、盤の9をすべて目立たせる" },
  { title: "隠れたシングル: 入らない場所を消す", p: puzzle, s: s1, bands: [block(4)], focus: 9, rays: [inside(col(1), at(7, 1)), inside(col(3), at(2, 3)), inside(row(4), at(4, 6))], crossed: crossedH, say: "1列目には、もう9があります。3列目にも、4行目にもあります。だから、この3本の線の上に、9は入りません。", note: "9から線を1本ずつ伸ばし、当たったマスに×を付ける" },
  { title: "隠れたシングル: 残った1マス", p: puzzle, s: s2, bands: [block(4)], focus: 9, crossed: crossedH, placed: H, say: "残ったのは、ここだけ。ほかの数字も入りそうに見えますが、9の場所は、ここしかありません。だから、9に決まります。", note: "残ったマスを光らせ、9を置く。「隠れた」の意味がここで伝わる" },
  { title: "裸のシングル: マスを決めて、数字を探す", p: puzzle, s: s2, ask: [N], say: "3つ目は、裸のシングル。今度は反対に、マスを1つ決めて、入る数字を探します。このマスを見てみましょう。", note: "右上のブロックのマスを「?」にし、右に1〜9を並べる", strip: { out: [], left: 0 } },
  { title: "裸のシングル: 使えない数字を消す", p: puzzle, s: s2, ask: [N], bands: [row(2), col(7), block(3)], strip: { out: [4, 7, 9, 1, 3, 5, 8, 6], left: 0 }, say: "同じ行に、4、7、9があります。同じ列を見ると、1、3、5、8も使えません。同じブロックに、6もあります。", note: "行 → 列 → ブロックと色を付け、右の1〜9から読んだ数字を消す" },
  { title: "裸のシングル: 残った1つ", p: puzzle, s: s3, placed: N, strip: { out: [4, 7, 9, 1, 3, 5, 8, 6], left: 2 }, say: "残った数字は、2だけ。だから、このマスは2に決まります。", note: "右に残った2を、盤のマスへ動かす" },
  { title: "3つのちがい", p: puzzle, s: s3, say: "まとめます。フルハウスは、最後の1マスを埋める。隠れたシングルは、数字を決めて、場所を探す。裸のシングルは、マスを決めて、数字を探す。見つけやすいのも、この順番です。", note: "今置いた3つの数字を順に光らせ、右の文を1つずつ出す", marks: [F, H, N], list: ["フルハウス: 最後の1マス", "隠れたシングル: 数字を決めて、場所を探す", "裸のシングル: マスを決めて、数字を探す"] },
  { title: "練習問題", p: quizPuzzle, s: q0, letters: { [A]: "A", [B]: "B" }, wait: 12, say: "では問題です。AとBに入る数字は、何でしょう。隠れたシングルと裸のシングル、どちらで決まるかも考えてみてください。", note: "読み終わったら12秒待つ。2マスあるので、X-Wingの7秒より長くする" },
  { title: "答えA", p: quizPuzzle, s: q1, bands: [block(2)], focus: 2, rays: [inside(row(1), at(1, 2)), inside(row(2), at(2, 8)), inside(col(4), at(5, 4))], crossed: crossedA, placed: A, letters: { [B]: "B" }, say: "Aは、2です。このブロックで、2が入る場所はここだけ。隠れたシングルでした。", note: "3本の線で×を付け、2を置く" },
  { title: "答えB", p: quizPuzzle, s: q2, bands: [row(7), col(1), block(7)], placed: B, strip: { out: [1, 2, 3, 4, 6, 7, 8, 9], left: 5 }, say: "Bは、5です。行と列とブロックを合わせると、残る数字は5だけ。裸のシングルでした。", note: "右の1〜9をまとめて消し、残った5を置く" },
  { title: "しめくくり", p: puzzle, s: rest, solved: true, say: "最初の盤は、この3つだけで最後まで解けます。まずはこの3つ。それで行き詰まったら、次のテクニックの出番です。", note: "最初の盤に戻り、残りのマスを順に埋めて完成させる。最後に題名" },
];

const READ = { 1: "イチ", 2: "ニ", 3: "サン", 4: "ヨン", 5: "ゴ", 6: "ロク", 7: "ナナ", 8: "ハチ", 9: "キュウ" };
/** 読み間違えやすい単独の数字と英字を、読みで書く */
export const speak = (text) => text
  .replace(/(?<!\d)([1-9])(?=[がはをだにのもで、。]|から|しか)/g, (_, n) => READ[n])
  .replace(/A(?=[とは])/g, "エー").replace(/B(?=[には])/g, "ビー");
for (const s of scenes) s.seconds = Math.round(speak(s.say).length / 6 + 1 + (s.wait ?? 0));
