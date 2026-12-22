// 「遊ぶ」画面。
import { cellName, describeReason, describeResult } from "../src/techniques.js";
import { findClashes } from "../src/explain.js";
import { findMistakes, isComplete, moveFor, moveOf, replay, usableTechniques } from "../src/play.js";
import { decorate } from "./decorate.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "sudoku001.play";
const narrow = matchMedia("(max-width: 720px)"); // 盤と操作が縦に並ぶ幅
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

let game = null; // { puzzle, solution, moves }
let state = null;
let techniques = []; // 今使えるテクニック
let shown = null; // 見せている手 { id, index }
let revealed = false; // 間違いの場所を見せているか
let selected = 0;
let memo = false;

// ---- 保存 ----

/** 途中の問題。なければ null */
export function savedGame() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!/^[0-9]{81}$/.test(saved.puzzle) || !/^[1-9]{81}$/.test(saved.solution)) return null;
    replay(saved.puzzle, saved.moves); // 壊れた記録ならここで失敗する
    return saved;
  } catch {
    return null;
  }
}

function save() {
  // 開いただけでは、前の問題の途中経過を上書きしない
  if (!game.moves.length && savedGame()?.puzzle !== game.puzzle) return;
  try {
    if (isComplete(state, game.solution)) localStorage.removeItem(SAVE_KEY);
    else localStorage.setItem(SAVE_KEY, JSON.stringify(game));
  } catch {
    // 保存できない設定のブラウザでも、遊ぶことはできる
  }
}

// ---- 操作 ----

function act(move) {
  if (!move) return;
  game.moves.push(move);
  update();
}

const enter = (digit) => act(moveFor(game.puzzle, state, { cell: selected, digit, memo }));

function erase() {
  if (game.puzzle[selected] === "0" && state.cells[selected]) act({ erase: selected });
}

function undo() {
  if (game.moves.pop()) update();
}

function setMemo(on) {
  memo = on;
  $("mode-digit").setAttribute("aria-pressed", String(!memo));
  $("mode-memo").setAttribute("aria-pressed", String(memo));
  drawPad();
}

function select(cell) {
  selected = cell;
  draw();
}

function update() {
  state = replay(game.puzzle, game.moves);
  shown = null;
  revealed = false;
  const { wrong, lost } = findMistakes(state, game.solution);
  techniques = wrong.length || lost.length || isComplete(state, game.solution) ? [] : usableTechniques(state);
  save();
  draw();
}

// ---- 表示 ----

const cells = [...Array(81).keys()].map((i) => {
  const button = document.createElement("button");
  button.addEventListener("click", () => select(i));
  $("play-grid").append(button);
  return button;
});

const pad = DIGITS.map((digit) => {
  const button = document.createElement("button");
  button.textContent = digit;
  button.addEventListener("click", () => enter(digit));
  $("pad").append(button);
  return button;
});

const shownStep = () => shown && techniques.find((t) => t.id === shown.id).steps[shown.index];

function draw() {
  const step = shownStep();
  const { fill, border, notes } = decorate(step ? { type: "focus", state, step } : {});
  const clashes = new Set(findClashes(state.cells.join("")));
  if (revealed) {
    const { wrong, lost } = findMistakes(state, game.solution);
    for (const i of [...wrong, ...lost]) clashes.add(i);
  }
  const focusDigit = step ? 0 : state.cells[selected]; // 同じ数字とメモを目立たせる
  cells.forEach((button, i) => {
    const digit = state.cells[i];
    const candidates = DIGITS.filter((d) => state.cands[i] & (1 << (d - 1)));
    button.className = [
      game.puzzle[i] !== "0" ? "given" : digit ? "mine" : "",
      i === selected ? "selected" : "",
      clashes.has(i) ? "bad" : "",
      digit && digit === focusDigit ? "same" : "",
    ].join(" ");
    button.style.backgroundColor = fill.get(i) ?? "";
    button.style.setProperty("--ring", border.get(i) ?? "transparent");
    button.tabIndex = i === selected ? 0 : -1;
    button.setAttribute("aria-label", `${cellName(i)}、${digit || `メモ ${candidates.join(" ") || "なし"}`}`);
    if (digit) return button.replaceChildren(String(digit));
    button.replaceChildren(...DIGITS.map((d) => {
      const note = document.createElement("i");
      if (!candidates.includes(d)) return note;
      note.textContent = d;
      const colour = notes.get(`${i}:${d}`);
      if (colour) {
        note.className = step.eliminations.some((e) => e.cell === i && e.digit === d) ? "mark kill" : "mark";
        note.style.backgroundColor = colour;
      } else if (d === focusDigit) note.className = "same";
      return note;
    }));
  });
  drawPad();
  $("undo").disabled = !game.moves.length;
  $("restart").disabled = !game.moves.length;
  drawHelp(step);
}

/** 今のマスに対して意味のない数字ボタンは押せなくする */
function drawPad() {
  pad.forEach((button, n) => {
    button.disabled = !moveFor(game.puzzle, state, { cell: selected, digit: n + 1, memo });
  });
  $("erase").disabled = game.puzzle[selected] !== "0" || !state.cells[selected];
}

function element(tag, text, className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

function action(text, run, className) {
  const button = element("button", text, className);
  button.addEventListener("click", run);
  return button;
}

function drawHelp(step) {
  const help = $("play-help");
  if (isComplete(state, game.solution)) {
    help.replaceChildren(element("p", "完成！ すべて正解です。", "done"));
    return;
  }
  const { wrong, lost } = findMistakes(state, game.solution);
  if (wrong.length || lost.length) {
    const what = wrong.length ? "違う数字が入っているマスがあります。" : "正解の数字のメモを消してしまったマスがあります。";
    help.replaceChildren(
      element("p", what),
      revealed
        ? element("p", `${[...wrong, ...lost].map(cellName).join("、")}を見直してください。`)
        : action("場所を見る", () => { revealed = true; draw(); }),
    );
    return;
  }
  if (!techniques.length) return help.replaceChildren(element("p", "今の盤で使えるテクニックは見つかりませんでした。"));

  const list = element("ul", "", "techniques");
  for (const t of techniques) {
    const button = action("", () => {
      // もう一度押すと、同じテクニックの別の場所を見せる
      shown = { id: t.id, index: shown?.id === t.id ? (shown.index + 1) % t.steps.length : 0 };
      draw();
      $("play-help").querySelector(`[data-id="${t.id}"]`).focus({ preventScroll: true });
      if (narrow.matches) $("play-view").scrollIntoView({ block: "start" });
    });
    button.dataset.id = t.id;
    button.setAttribute("aria-pressed", String(shown?.id === t.id));
    button.append(element("span", `ランク${t.rank}`), t.name, ` ${t.steps.length}か所`);
    const item = document.createElement("li");
    item.append(button);
    list.append(item);
  }
  help.replaceChildren(element("p", "今使えるテクニック（押すと場所と理由が出ます）"), list);
  if (!step) return;
  const { steps } = techniques.find((t) => t.id === shown.id);
  const box = element("div", "", "lesson");
  const count = steps.length > 1 ? `（${shown.index + 1} / ${steps.length}か所目）` : "";
  const buttons = element("div", "", "row");
  buttons.append(action("この手を使う", () => act(moveOf(step)), "primary"));
  if (steps.length > 1) buttons.append(action("別の場所", () => list.querySelector('[aria-pressed="true"]').click()));
  buttons.append(action("閉じる", () => { shown = null; draw(); }));
  box.append(
    element("p", `${step.name}${count}`, "lesson-name"),
    element("p", `${describeReason(step)}。`),
    element("p", `→ ${describeResult(step)}`, step.placements.length ? "put" : "kill"),
    buttons,
  );
  help.prepend(box); // スマホでも盤と一緒に見えるよう、一覧より上に置く
}

// ---- 入り口 ----

$("mode-digit").addEventListener("click", () => setMemo(false));
$("mode-memo").addEventListener("click", () => setMemo(true));
$("erase").addEventListener("click", erase);
$("undo").addEventListener("click", undo);
$("restart").addEventListener("click", () => act({ reset: true })); // これも「1つ戻す」で取り消せる

$("play-view").addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.shiftKey) {
    e.preventDefault();
    return undo();
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const [dr, dc] = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key] ?? [];
  if (dr !== undefined) {
    e.preventDefault();
    const row = (Math.floor(selected / 9) + dr + 9) % 9, col = (selected % 9 + dc + 9) % 9;
    select(row * 9 + col);
    cells[selected].focus();
  } else if (/^[1-9]$/.test(e.key)) enter(Number(e.key));
  else if (e.key === "Backspace" || e.key === "Delete") erase();
  else if (e.key === "m") setMemo(!memo);
});

/** 遊ぶ画面を開く。同じ問題の途中経過があれば、その続きから始める */
export function openPlay({ puzzle, solution }) {
  const saved = savedGame();
  game = saved?.puzzle === puzzle ? saved : { puzzle, solution, moves: [] };
  selected = Math.max(0, [...puzzle].indexOf("0"));
  state = replay(game.puzzle, game.moves);
  setMemo(false);
  update();
  $("play-view").hidden = false;
  cells[selected].focus({ preventScroll: true });
}
