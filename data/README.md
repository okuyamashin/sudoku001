# 問題データ

`puzzles.csv` は、問題と解答のペア 4,000 件。

| 列 | 内容 |
|---|---|
| `id` | 元データの識別子 |
| `level` | 元データの区分（easy / medium / hard / diabolical、各1,000問） |
| `rating` | 元データに付いている難度。Sukaku Explainer による判定 |
| `clues` | 最初から入っている数字の個数 |
| `puzzle` | 問題。左上から行ごとに81文字、空白は `0` |
| `solution` | 解答。`src/backtrack.js` で求め、唯一解であることを確認したもの |

各区分の中では、難度の値ごとになるべく同数を選んでいる。そのため、難度の分布は自然な出現頻度を表さない。

## 出典

[Sudoku Exchange "Puzzle Bank"](https://github.com/grantm/sudoku-exchange-puzzle-bank)（パブリックドメイン）。
QQWing で機械生成された問題で、コミット `d8c8eba` の時点のもの。

## 作り直し方

元の4ファイル（easy.txt など）を1つのフォルダに置き、次を実行する。

    node scripts/build-dataset.js <フォルダ> 1000
