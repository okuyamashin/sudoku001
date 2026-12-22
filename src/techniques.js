// 人間の手筋による判定。ブラウザと Node の両方で使える。
// 候補は数字 1〜9 をビット 0〜8 に対応させたマスクで持つ。

const ALL = 0x1ff;
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const bitOf = (d) => 1 << (d - 1);
const digitsOf = (mask) => DIGITS.filter((d) => mask & bitOf(d));

export const rowOf = (i) => Math.floor(i / 9);
export const colOf = (i) => i % 9;
export const boxOf = (i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);

const range9 = [...Array(9).keys()];
const cellsWhere = (f) => [...Array(81).keys()].filter(f);
const ROWS = range9.map((n) => ({ type: "row", name: `${n + 1}行目`, cells: cellsWhere((i) => rowOf(i) === n) }));
const COLS = range9.map((n) => ({ type: "col", name: `${n + 1}列目`, cells: cellsWhere((i) => colOf(i) === n) }));
const BOXES = range9.map((n) => ({ type: "box", name: `ブロック${n + 1}`, cells: cellsWhere((i) => boxOf(i) === n) }));
const LINES = [...ROWS, ...COLS];
export const HOUSES = [...BOXES, ...LINES];
const PEERS = [...Array(81).keys()].map((i) =>
  cellsWhere((j) => j !== i && (rowOf(i) === rowOf(j) || colOf(i) === colOf(j) || boxOf(i) === boxOf(j)))
);

export const cellName = (i) => `${rowOf(i) + 1}行${colOf(i) + 1}列`;

// ---- 盤面 ----

/** 数字だけの盤面から、ルール上ありえない候補を除いた状態を作る */
export function createState(puzzle) {
  if (!/^[0-9.]{81}$/.test(puzzle)) {
    throw new Error("盤面は 0〜9 または . の 81 文字で指定してください");
  }
  const state = { cells: new Array(81).fill(0), cands: new Array(81).fill(ALL), contradiction: false };
  Array.from(puzzle).forEach((c, i) => {
    if (c !== "." && c !== "0") place(state, i, Number(c));
  });
  return state;
}

function place(state, cell, digit) {
  if (!(state.cands[cell] & bitOf(digit))) state.contradiction = true;
  state.cells[cell] = digit;
  state.cands[cell] = 0;
  for (const p of PEERS[cell]) state.cands[p] &= ~bitOf(digit);
}

export function applyStep(state, step) {
  for (const { cell, digit } of step.placements) place(state, cell, digit);
  for (const { cell, digit } of step.eliminations) state.cands[cell] &= ~bitOf(digit);
}

/** 候補のない空きマスや、入る場所のない数字があれば矛盾 */
export function isContradictory(state) {
  if (state.contradiction) return true;
  if (state.cells.some((d, i) => !d && !state.cands[i])) return true;
  return HOUSES.some((h) => {
    let seen = 0;
    for (const i of h.cells) seen |= state.cells[i] ? bitOf(state.cells[i]) : state.cands[i];
    return seen !== ALL;
  });
}

// ---- 手筋の部品 ----

const placement = (house, cell, digit) => ({
  house: house && house.name, cells: [cell], digits: [digit], placements: [{ cell, digit }], eliminations: [],
});

const eliminationsIn = (state, targets, mask) =>
  targets.flatMap((cell) => digitsOf(state.cands[cell] & mask).map((digit) => ({ cell, digit })));

function combinations(items, k, visit, start = 0, chosen = []) {
  if (chosen.length === k) return visit(chosen);
  for (let i = start; i <= items.length - (k - chosen.length); i++) {
    chosen.push(items[i]);
    combinations(items, k, visit, i + 1, chosen);
    chosen.pop();
  }
}

/** 同じマス・同じ数字による手を 1 つにまとめる */
function merge(steps) {
  const byKey = new Map();
  for (const s of steps) {
    const key = `${s.cells}|${s.digits}`;
    const known = byKey.get(key);
    if (!known) {
      byKey.set(key, s);
      continue;
    }
    for (const e of s.eliminations) {
      if (!known.eliminations.some((k) => k.cell === e.cell && k.digit === e.digit)) known.eliminations.push(e);
    }
  }
  return [...byKey.values()];
}

// ---- 手筋。盤面が実際に進む箇所だけをすべて返す ----

function fullHouse(state) {
  const steps = [];
  for (const h of HOUSES) {
    const empty = h.cells.filter((i) => !state.cells[i]);
    if (empty.length !== 1) continue;
    const digits = digitsOf(state.cands[empty[0]]);
    if (digits.length === 1) steps.push(placement(h, empty[0], digits[0]));
  }
  return merge(steps);
}

function hiddenSingle(state) {
  const steps = [];
  for (const h of HOUSES) {
    for (const d of DIGITS) {
      const spots = h.cells.filter((i) => state.cands[i] & bitOf(d));
      if (spots.length === 1) steps.push(placement(h, spots[0], d));
    }
  }
  return merge(steps);
}

function nakedSingle(state) {
  const steps = [];
  state.cands.forEach((mask, i) => {
    const digits = digitsOf(mask);
    if (digits.length === 1) steps.push(placement(null, i, digits[0]));
  });
  return steps;
}

/** from の中の数字 d がすべて to にも含まれるなら、to の残りから d を消す */
function intersection(state, fromHouses, toHouses) {
  const steps = [];
  for (const from of fromHouses) {
    for (const d of DIGITS) {
      const spots = from.cells.filter((i) => state.cands[i] & bitOf(d));
      if (spots.length < 2) continue;
      for (const to of toHouses) {
        if (!spots.every((i) => to.cells.includes(i))) continue;
        const targets = to.cells.filter((i) => !from.cells.includes(i));
        const eliminations = eliminationsIn(state, targets, bitOf(d));
        if (eliminations.length) {
          steps.push({ house: from.name, target: to.name, cells: spots, digits: [d], placements: [], eliminations });
        }
      }
    }
  }
  return steps;
}

function nakedSubset(state, size) {
  const steps = [];
  for (const h of HOUSES) {
    const empty = h.cells.filter((i) => !state.cells[i]);
    const usable = empty.filter((i) => {
      const n = digitsOf(state.cands[i]).length;
      return n >= 2 && n <= size;
    });
    combinations(usable, size, (cells) => {
      const mask = cells.reduce((m, i) => m | state.cands[i], 0);
      const digits = digitsOf(mask);
      if (digits.length !== size) return;
      const eliminations = eliminationsIn(state, empty.filter((i) => !cells.includes(i)), mask);
      if (eliminations.length) steps.push({ house: h.name, cells: [...cells], digits, placements: [], eliminations });
    });
  }
  return merge(steps);
}

function hiddenSubset(state, size) {
  const steps = [];
  for (const h of HOUSES) {
    const spots = new Map(DIGITS.map((d) => [d, h.cells.filter((i) => state.cands[i] & bitOf(d))]));
    const usable = DIGITS.filter((d) => spots.get(d).length >= 2 && spots.get(d).length <= size);
    combinations(usable, size, (digits) => {
      const cells = h.cells.filter((i) => digits.some((d) => spots.get(d).includes(i)));
      if (cells.length !== size) return;
      const mask = digits.reduce((m, d) => m | bitOf(d), 0);
      const eliminations = eliminationsIn(state, cells, ALL & ~mask);
      if (eliminations.length) steps.push({ house: h.name, cells, digits: [...digits], placements: [], eliminations });
    });
  }
  return merge(steps);
}

const sees = (a, b) => PEERS[a].includes(b);
const commonPeers = (...cells) => PEERS[cells[0]].filter((i) => cells.every((c) => sees(i, c)));
const spotsOf = (state, house, d) => house.cells.filter((i) => state.cands[i] & bitOf(d));

/** 数字 d の入る場所がちょうど 2 か所の行・列・ブロック（どちらか一方が必ず d） */
const strongLinks = (state, houses, d) =>
  houses.map((h) => ({ house: h, cells: spotsOf(state, h, d) })).filter((l) => l.cells.length === 2);

/** size 本の行にある d の候補が、同じ size 本の列に収まる形（行と列は逆でもよい） */
function fish(state, size) {
  const steps = [];
  for (const [bases, covers, coverOf] of [[ROWS, COLS, colOf], [COLS, ROWS, rowOf]]) {
    for (const d of DIGITS) {
      const lines = bases
        .map((h) => ({ house: h, cells: spotsOf(state, h, d) }))
        .filter((l) => l.cells.length >= 2 && l.cells.length <= size);
      combinations(lines, size, (chosen) => {
        const cells = chosen.flatMap((l) => l.cells);
        const crossing = [...new Set(cells.map(coverOf))].sort();
        if (crossing.length !== size) return;
        const targets = crossing.flatMap((n) => covers[n].cells).filter((i) => !cells.includes(i));
        const eliminations = eliminationsIn(state, targets, bitOf(d));
        if (!eliminations.length) return;
        steps.push({
          house: chosen.map((l) => l.house.name).join("、"),
          target: crossing.map((n) => covers[n].name).join("、"),
          cells, digits: [d], placements: [], eliminations,
        });
      });
    }
  }
  return merge(steps);
}

/** 2 本の強いリンクの片端どうしが同時には d にならないとき、残る両端のどちらかが d になる */
function linkedEnds(state, d, linkA, linkB, joined) {
  const steps = [];
  for (const [a1, a2] of [linkA.cells, [...linkA.cells].reverse()]) {
    for (const [b1, b2] of [linkB.cells, [...linkB.cells].reverse()]) {
      if (new Set([a1, a2, b1, b2]).size !== 4 || !joined(a1, b1)) continue;
      const eliminations = eliminationsIn(state, commonPeers(a2, b2), bitOf(d));
      if (!eliminations.length) continue;
      steps.push({
        house: `${linkA.house.name}と${linkB.house.name}`,
        cells: [a1, b1, a2, b2], digits: [d], placements: [], eliminations,
      });
    }
  }
  return steps;
}

function skyscraper(state) {
  const steps = [];
  for (const [houses, lineOf] of [[ROWS, colOf], [COLS, rowOf]]) {
    for (const d of DIGITS) {
      combinations(strongLinks(state, houses, d), 2, ([a, b]) => {
        steps.push(...linkedEnds(state, d, a, b, (x, y) => lineOf(x) === lineOf(y)));
      });
    }
  }
  return merge(steps);
}

function twoStringKite(state) {
  const steps = [];
  for (const d of DIGITS) {
    for (const row of strongLinks(state, ROWS, d)) {
      for (const col of strongLinks(state, COLS, d)) {
        steps.push(...linkedEnds(state, d, row, col, (x, y) => boxOf(x) === boxOf(y)));
      }
    }
  }
  return merge(steps);
}

function simpleColouring(state) {
  const steps = [];
  for (const d of DIGITS) {
    const next = new Map();
    for (const { cells: [a, b] } of strongLinks(state, HOUSES, d)) {
      next.set(a, [...(next.get(a) ?? []), b]);
      next.set(b, [...(next.get(b) ?? []), a]);
    }
    const colour = new Map();
    for (const first of next.keys()) {
      if (colour.has(first)) continue;
      const colours = [[first], []];
      const queue = [first];
      colour.set(first, 0);
      while (queue.length) {
        const i = queue.shift();
        for (const j of next.get(i)) {
          if (colour.has(j)) continue;
          colour.set(j, 1 - colour.get(i));
          colours[colour.get(j)].push(j);
          queue.push(j);
        }
      }
      const cells = colours.flat();
      if (cells.length < 3) continue; // 2 マスだけなら絞り込みと同じ
      const step = { cells, colours, digits: [d], placements: [] };
      // 同じ色どうしが見えるなら、その色はすべて誤り
      const wrong = colours.find((group) => group.some((a) => group.some((b) => sees(a, b))));
      if (wrong) {
        steps.push({ ...step, wrong, eliminations: eliminationsIn(state, wrong, bitOf(d)) });
        continue;
      }
      // 両方の色が見えるマスは d にならない
      const targets = [...Array(81).keys()].filter(
        (i) => !cells.includes(i) && colours.every((group) => group.some((c) => sees(i, c)))
      );
      const eliminations = eliminationsIn(state, targets, bitOf(d));
      if (eliminations.length) steps.push({ ...step, eliminations });
    }
  }
  return steps;
}

/** XY-Wing (pivotSize = 2) と XYZ-Wing (pivotSize = 3) */
function bentTriple(state, pivotSize) {
  const steps = [];
  const sizeOf = (i) => digitsOf(state.cands[i]).length;
  for (let pivot = 0; pivot < 81; pivot++) {
    if (sizeOf(pivot) !== pivotSize) continue;
    const wings = PEERS[pivot].filter((i) => sizeOf(i) === 2);
    combinations(wings, 2, ([a, b]) => {
      const [p, ma, mb] = [state.cands[pivot], state.cands[a], state.cands[b]];
      const shared = ma & mb; // 両翼に共通する Z
      if (digitsOf(shared).length !== 1 || digitsOf(p | ma | mb).length !== 3) return;
      if (pivotSize === 2 && p & shared) return;
      const targets = pivotSize === 2 ? commonPeers(a, b) : commonPeers(pivot, a, b);
      const eliminations = eliminationsIn(state, targets, shared);
      if (!eliminations.length) return;
      const [z] = digitsOf(shared);
      const others = digitsOf((p | ma | mb) & ~shared);
      // 軸がこの数字なら、このマスが Z になる
      const branches = others.map((digit) => ({ digit, cell: ma & bitOf(digit) ? a : b }));
      steps.push({ cells: [pivot, a, b], digits: [...others, z], branches, placements: [], eliminations });
    });
  }
  return steps;
}

function wWing(state) {
  const steps = [];
  const pairs = [...Array(81).keys()].filter((i) => digitsOf(state.cands[i]).length === 2);
  const links = new Map(DIGITS.map((d) => [d, strongLinks(state, HOUSES, d)]));
  combinations(pairs, 2, ([a, b]) => {
    if (state.cands[a] !== state.cands[b] || sees(a, b)) return;
    const digits = digitsOf(state.cands[a]);
    for (const [x, y] of [digits, [...digits].reverse()]) {
      const eliminations = eliminationsIn(state, commonPeers(a, b), bitOf(y));
      if (!eliminations.length) continue;
      for (const { house, cells: [p, q] } of links.get(x)) {
        if ([p, q].includes(a) || [p, q].includes(b)) continue;
        if (!((sees(p, a) && sees(q, b)) || (sees(p, b) && sees(q, a)))) continue;
        steps.push({ house: house.name, cells: [a, b, p, q], digits: [x, y], placements: [], eliminations: [...eliminations] });
      }
    }
  });
  return merge(steps);
}

// ---- 仮置き ----

/**
 * コピーの上で cell に digit を仮に置き、数字が直接決まる手だけで進める。
 * 矛盾すれば、その矛盾に必要だった手だけを順番に並べた道筋を返す。しなければ null。
 */
function refute(state, cell, digit) {
  const cells = [...state.cells];
  const cands = [...state.cands];
  const order = new Map(); // 仮置き以降に埋めたマス → 何番目か
  const reasons = new Map(); // 埋めたマス → 根拠になったマス

  const put = (i, d, reason) => {
    order.set(i, order.size);
    reasons.set(i, reason);
    cells[i] = d;
    cands[i] = 0;
    for (const p of PEERS[i]) cands[p] &= ~bitOf(d);
  };
  // マス i から候補 d が消えた原因。最も早く埋まったマスを選ぶ
  const causeOf = (i, d) => {
    let best = order.has(i) ? i : -1;
    for (const p of PEERS[i]) {
      if (cells[p] === d && order.has(p) && (best < 0 || order.get(p) < order.get(best))) best = p;
    }
    return best;
  };
  const whyCell = (i, except) =>
    digitsOf(state.cands[i]).filter((d) => d !== except).map((d) => causeOf(i, d));
  const whyHouse = (h, d, except) =>
    h.cells.filter((i) => i !== except && state.cands[i] & bitOf(d)).map((i) => causeOf(i, d));
  const trace = (from) => {
    const needed = new Set([cell]);
    const queue = [...from];
    while (queue.length) {
      const i = queue.pop();
      if (needed.has(i)) continue;
      needed.add(i);
      queue.push(...reasons.get(i));
    }
    return [...needed].sort((a, b) => order.get(a) - order.get(b)).slice(1).map((i) => ({ cell: i, digit: cells[i] }));
  };

  put(cell, digit, []);
  for (;;) {
    const singles = []; // この時点で決まる数字
    const conflicts = [];
    for (let i = 0; i < 81; i++) {
      if (cells[i]) continue;
      const mask = cands[i];
      if (!mask) conflicts.push({ cell: i });
      else if (!(mask & (mask - 1))) singles.push({ cell: i, digit: digitsOf(mask)[0] });
    }
    for (const h of HOUSES) {
      let placed = 0, once = 0, twice = 0;
      for (const i of h.cells) {
        if (cells[i]) placed |= bitOf(cells[i]);
        twice |= once & cands[i];
        once |= cands[i];
      }
      for (const d of digitsOf(ALL & ~placed & ~once)) conflicts.push({ house: h, digit: d });
      for (const d of digitsOf(once & ~twice)) {
        singles.push({ cell: h.cells.find((i) => cands[i] & bitOf(d)), digit: d, house: h });
      }
    }
    if (conflicts.length) {
      return conflicts
        .map((c) => ({
          chain: trace(c.house ? whyHouse(c.house, c.digit) : whyCell(c.cell)),
          conflict: c.house ? { house: c.house.name, digit: c.digit } : { cell: c.cell },
        }))
        .reduce((a, b) => (b.chain.length < a.chain.length ? b : a));
    }
    if (!singles.length) return null; // 矛盾しない。何も分からなかった
    // 根拠はこの時点の盤面で決めてから、まとめて埋める
    const reasoned = singles.map((x) => ({
      ...x, reason: x.house ? whyHouse(x.house, x.digit, x.cell) : whyCell(x.cell, x.digit),
    }));
    for (const x of reasoned) {
      if (!cells[x.cell] && cands[x.cell] & bitOf(x.digit)) put(x.cell, x.digit, x.reason);
    }
  }
}

/** 候補 1 つだけを仮置きで調べる。消せなければ null */
export function tryCandidate(state, cell, digit) {
  if (!(state.cands[cell] & bitOf(digit))) return null;
  const found = refute(state, cell, digit);
  return found && { cells: [cell], digits: [digit], ...found, placements: [], eliminations: [{ cell, digit }] };
}

/** 仮置き。矛盾した候補を消す手だけを、矛盾までの手数が少ない順に返す */
function trial(state) {
  const steps = [];
  state.cands.forEach((mask, cell) => {
    for (const digit of digitsOf(mask)) {
      const step = tryCandidate(state, cell, digit);
      if (step) steps.push(step);
    }
  });
  return steps.sort((a, b) => a.chain.length - b.chain.length);
}

/** やさしい順に並べた手筋の一覧 */
export const TECHNIQUES = [
  { id: "full-house", name: "最後の1マス", rank: 1, find: fullHouse },
  { id: "hidden-single", name: "隠れたシングル", rank: 1, find: hiddenSingle },
  { id: "naked-single", name: "裸のシングル", rank: 1, find: nakedSingle },
  { id: "pointing", name: "ポインティング", rank: 2, find: (s) => intersection(s, BOXES, LINES) },
  { id: "claiming", name: "クレーミング", rank: 2, find: (s) => intersection(s, LINES, BOXES) },
  { id: "naked-pair", name: "裸のペア", rank: 3, find: (s) => nakedSubset(s, 2) },
  { id: "hidden-pair", name: "隠れたペア", rank: 3, find: (s) => hiddenSubset(s, 2) },
  { id: "naked-triple", name: "裸のトリプル", rank: 3, find: (s) => nakedSubset(s, 3) },
  { id: "hidden-triple", name: "隠れたトリプル", rank: 3, find: (s) => hiddenSubset(s, 3) },
  { id: "naked-quad", name: "裸のクアッド", rank: 3, find: (s) => nakedSubset(s, 4) },
  { id: "hidden-quad", name: "隠れたクアッド", rank: 3, find: (s) => hiddenSubset(s, 4) },
  { id: "x-wing", name: "X-Wing", rank: 4, find: (s) => fish(s, 2) },
  { id: "skyscraper", name: "スカイスクレイパー", rank: 4, find: skyscraper },
  { id: "two-string-kite", name: "2本のたこ糸", rank: 4, find: twoStringKite },
  { id: "swordfish", name: "ソードフィッシュ", rank: 4, find: (s) => fish(s, 3) },
  { id: "simple-colouring", name: "単純な色分け", rank: 4, find: simpleColouring },
  { id: "jellyfish", name: "ジェリーフィッシュ", rank: 4, find: (s) => fish(s, 4) },
  { id: "xy-wing", name: "XY-Wing", rank: 5, find: (s) => bentTriple(s, 2) },
  { id: "xyz-wing", name: "XYZ-Wing", rank: 5, find: (s) => bentTriple(s, 3) },
  { id: "w-wing", name: "W-Wing", rank: 5, find: wWing },
  { id: "trial", name: "仮置き", rank: 6, find: trial },
];
export const MAX_RANK = Math.max(...TECHNIQUES.map((t) => t.rank));

// ---- 判定 ----

export const label = (t, step) => ({ technique: t.id, name: t.name, rank: t.rank, ...step });

/** 今の盤面に当てはまる手をすべて返す。仮置きは、他の手が 1 つもないときだけ調べる */
export function findAll(state, techniques = TECHNIQUES) {
  const find = (ts) => ts.flatMap((t) => t.find(state).map((s) => label(t, s)));
  const steps = find(techniques.filter((t) => t.id !== "trial"));
  return steps.length ? steps : find(techniques.filter((t) => t.id === "trial"));
}

/**
 * いつも一番やさしい手から使い、埋まるか止まるまで進める。
 * status は solved / stuck / contradiction。
 */
export function solveByLogic(puzzle, techniques = TECHNIQUES) {
  const state = createState(puzzle);
  const steps = [];
  for (;;) {
    if (isContradictory(state)) return { status: "contradiction", state, steps };
    if (state.cells.every(Boolean)) return { status: "solved", state, steps };
    let next = null;
    for (const t of techniques) {
      const found = t.find(state);
      if (found.length) {
        next = label(t, found[0]);
        break;
      }
    }
    if (!next) return { status: "stuck", state, steps };
    applyStep(state, next);
    steps.push(next);
  }
}

/** 仮置きの手のうち、矛盾まで最も長く読む必要があった手数。仮置きがなければ 0 */
export const readingDepth = (steps) => Math.max(0, ...steps.map((s) => s.chain?.length ?? 0));

/**
 * 解けるようになる最小のランク。どのランクでも解けなければ rank は null。
 * やさしい手がなくなったときだけ上のランクを使うので、使った最高のランクがそのまま必要ランクになる。
 */
export function rate(puzzle) {
  const result = solveByLogic(puzzle);
  if (result.status !== "solved") return { rank: null, hardSteps: 0, ...result };
  const rank = Math.max(1, ...result.steps.map((s) => s.rank));
  return { rank, hardSteps: result.steps.filter((s) => s.rank === rank).length, ...result };
}

const listCells = (cells) => cells.map(cellName).join("、");

/** 手の結果を日本語にする */
export function describeResult(step) {
  if (step.placements.length) {
    return step.placements.map((p) => `${cellName(p.cell)}に${p.digit}が入る`).join("、");
  }
  const byDigit = Map.groupBy(step.eliminations, (e) => e.digit);
  return [...byDigit].sort((a, b) => a[0] - b[0])
    .map(([d, es]) => `${listCells(es.map((e) => e.cell))}の${d}`).join("と、") + "を消す";
}

/** 手の理由を日本語にする */
export function describeReason(step) {
  const cells = listCells(step.cells);
  const digits = step.digits.join("・");
  switch (step.technique) {
    case "full-house":
      return `${step.house}の空きは${cells}だけ`;
    case "hidden-single":
      return `${step.house}で${digits}が入る場所は${cells}だけ`;
    case "naked-single":
      return `${cells}に入る数字は${digits}だけ`;
    case "pointing":
    case "claiming":
      return `${step.house}の${digits}は、${step.target}と重なる部分にしか入らない`;
    case "x-wing":
    case "swordfish":
    case "jellyfish":
      return `${step.house}の${digits}は、${step.target}にしか入らない`;
    case "skyscraper":
    case "two-string-kite": {
      const [a1, b1, a2, b2] = step.cells.map(cellName);
      const [first, second] = step.house.split("と");
      return `${first}の${digits}は${a1}か${a2}、${second}の${digits}は${b1}か${b2}。${a1}と${b1}は同時には${digits}にならないので、${a2}か${b2}のどちらかは必ず${digits}`;
    }
    case "simple-colouring": {
      if (step.wrong) {
        const wrong = listCells(step.wrong);
        return `${digits}は、${wrong}の組か、もう一方の組のどちらかにすべて入る。しかし${wrong}の組は同じ行・列・ブロックで重なるので誤り`;
      }
      const [a, b] = step.colours.map(listCells);
      return `${digits}は、${a}の組か、${b}の組のどちらかにすべて入る。消すマスは、どちらの組からも見えている`;
    }
    case "xy-wing":
    case "xyz-wing": {
      const pivot = cellName(step.cells[0]);
      const z = step.digits[2];
      const cases = step.branches.map((b) => `${b.digit}なら${cellName(b.cell)}が${z}`);
      if (step.technique === "xyz-wing") cases.push(`${z}ならそのマス自身が${z}`);
      return `${pivot}が${cases.join("、")}になる。どの場合も、この${cases.length}マスのどれかは必ず${z}`;
    }
    case "w-wing": {
      const [a, b] = step.cells.map(cellName);
      return `${a}と${b}がどちらも${step.digits[0]}だと、${step.house}に${step.digits[0]}の入る場所がなくなる。だから、どちらかは必ず${step.digits[1]}`;
    }
    case "trial": {
      const chain = step.chain.map((c) => `${cellName(c.cell)}が${c.digit}`).join(" → ");
      const end = step.conflict.house
        ? `${step.conflict.house}に${step.conflict.digit}の入る場所がなくなる`
        : `${cellName(step.conflict.cell)}に入る数字がなくなる`;
      return `${cells}を${digits}とすると、${chain ? `${chain} となり、` : ""}${end}（${step.chain.length}手読み）`;
    }
    default:
      return step.technique.startsWith("naked")
        ? `${step.house}の${cells}は、${digits}だけで埋まる`
        : `${step.house}で${digits}が入るのは、${cells}だけ`;
  }
}

/** 手の理由と結果をまとめて日本語にする */
export const describe = (step) => `${describeReason(step)}。→ ${describeResult(step)}`;
