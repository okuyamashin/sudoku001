// バックトラッキングによるソルバー。ブラウザと Node の両方で使える。
// 盤面は 81 文字の文字列（左上から行ごと、空白は 0 または .）。

const ALL = 0x1ff; // 数字 1〜9 をビット 0〜8 で表す

function popcount(x) {
  let n = 0;
  while (x) {
    x &= x - 1;
    n++;
  }
  return n;
}

/**
 * 解を最大 limit 個まで探す。
 * limit = 2 のとき、結果が 1 個なら唯一解であることの証明になる。
 * @returns {string[]} 見つかった解
 */
export function findSolutions(puzzle, limit = 2) {
  if (!/^[0-9.]{81}$/.test(puzzle)) {
    throw new Error("盤面は 0〜9 または . の 81 文字で指定してください");
  }
  const cells = Array.from(puzzle, (c) => (c === "." ? 0 : Number(c)));
  const rows = new Array(9).fill(0); // 使用済みの数字
  const cols = new Array(9).fill(0);
  const boxes = new Array(9).fill(0);
  const rowOf = (i) => Math.floor(i / 9);
  const colOf = (i) => i % 9;
  const boxOf = (i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);

  const empty = [];
  for (let i = 0; i < 81; i++) {
    if (!cells[i]) {
      empty.push(i);
      continue;
    }
    const bit = 1 << (cells[i] - 1);
    const r = rowOf(i), c = colOf(i), b = boxOf(i);
    if ((rows[r] | cols[c] | boxes[b]) & bit) return []; // ヒント同士が矛盾
    rows[r] |= bit;
    cols[c] |= bit;
    boxes[b] |= bit;
  }

  const solutions = [];

  // empty[depth..] が未確定のマス
  function search(depth) {
    if (depth === empty.length) {
      solutions.push(cells.join(""));
      return;
    }
    // 候補が最も少ないマスを選ぶ
    let best = -1, bestMask = 0, bestCount = 10;
    for (let k = depth; k < empty.length; k++) {
      const i = empty[k];
      const mask = ALL & ~(rows[rowOf(i)] | cols[colOf(i)] | boxes[boxOf(i)]);
      const n = popcount(mask);
      if (n < bestCount) {
        best = k;
        bestMask = mask;
        bestCount = n;
        if (n <= 1) break;
      }
    }
    if (bestCount === 0) return; // 矛盾。直前の分岐に戻る

    const i = empty[best];
    empty[best] = empty[depth];
    empty[depth] = i;
    const r = rowOf(i), c = colOf(i), b = boxOf(i);
    for (let d = 1; d <= 9 && solutions.length < limit; d++) {
      const bit = 1 << (d - 1);
      if (!(bestMask & bit)) continue;
      cells[i] = d;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[b] |= bit;
      search(depth + 1);
      rows[r] ^= bit;
      cols[c] ^= bit;
      boxes[b] ^= bit;
    }
    cells[i] = 0;
    empty[depth] = empty[best];
    empty[best] = i;
  }

  search(0);
  return solutions;
}
