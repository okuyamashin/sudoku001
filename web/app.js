import { cellName, describe } from "../src/techniques.js";
import { boardDigits, findClashes, parseBoard, summarize } from "../src/explain.js";
import { MAX_GENERATED_RANK, SELECTABLE } from "../src/generate.js";
import { openPlay, savedGame } from "./play.js";
import { drawScene } from "./render.js";
import { makeScenes } from "./scenes.js";
import { SAMPLES } from "./samples.js";
import { exportVideo } from "./video.js";
import { isLoaded, load, synthesize, unavailableReason } from "./irodori.js";
import { canSpeak, onVoicesChanged, silence, speakWithBrowser, speakWithIrodori } from "./voice.js";

const $ = (id) => document.getElementById(id);
const narrow = matchMedia("(max-width: 720px)");

// ---- 入力 ----

const inputs = [...Array(81).keys()].map((i) => {
  const input = document.createElement("input");
  input.inputMode = "numeric";
  input.autocomplete = "off";
  input.setAttribute("aria-label", cellName(i));
  input.addEventListener("focus", () => input.select());
  input.addEventListener("input", () => {
    const board = parseBoard(input.value);
    if (board) return setBoard(board); // 盤全体をマスに貼り付けた場合
    input.value = input.value.normalize("NFKC").replace(/[^1-9]/g, "").slice(-1);
    boardChanged();
  });
  input.addEventListener("keydown", (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[e.key];
    if (!move) return;
    e.preventDefault();
    inputs[i + move]?.focus();
  });
  $("grid").append(input);
  return input;
});
const readBoard = () => inputs.map((x) => x.value || "0").join("");

function fillGrid(board) {
  inputs.forEach((x, i) => (x.value = board[i] === "0" ? "" : board[i]));
}

function setBoard(board) {
  fillGrid(board);
  boardChanged();
}

/** 盤が変わったら、前の判定と解説を片付ける */
function boardChanged() {
  $("paste").value = readBoard();
  resetResult();
  markClashes();
}

/** 入力の途中でも、重複している数字に色を付ける */
function markClashes() {
  const clashes = findClashes(readBoard());
  for (const i of clashes) inputs[i].classList.add("bad");
  return clashes.length > 0;
}

function resetResult() {
  cancelWork();
  inputs.forEach((x) => x.classList.remove("bad"));
  $("verdict").replaceChildren();
  $("player").hidden = true;
  $("explain").disabled = false;
}

$("paste").addEventListener("input", () => {
  // 打った分だけ盤面に出し、残りは空白にする。カーソルが動かないよう、入力欄は書き換えない
  const digits = boardDigits($("paste").value);
  fillGrid(digits.slice(0, 81).padEnd(81, "0"));
  resetResult();
  const lines = [];
  if (digits.length > 81) lines.push(`${digits.length - 81}文字多いです。82文字目からは無視しています。`);
  else if (digits.length && digits.length < 81) lines.push(`${digits.length}文字目まで入力済み。次は${cellName(digits.length)}です。残りは空白として表示しています。`);
  if (markClashes()) lines.push("同じ行・列・ブロックに同じ数字があります。");
  if (lines.length) say(...lines);
});
$("clear").addEventListener("click", () => setBoard("0".repeat(81)));
for (const { name, puzzle } of SAMPLES) {
  const button = document.createElement("button");
  button.textContent = name;
  button.addEventListener("click", () => setBoard(puzzle));
  $("samples").append(button);
}

// ---- 判定 ----

let worker = null;
let exporting = null;

function cancelWork() {
  worker?.terminate();
  worker = null;
  stopMaking();
  exporting?.abort();
  stop();
}

function say(...lines) {
  $("verdict").replaceChildren(...lines.map((line) => {
    if (line instanceof Node) return line;
    const p = document.createElement("p");
    p.textContent = line;
    return p;
  }));
}

/** 盤を判定し、結果を show に渡す */
function judge(show) {
  resetResult();
  const puzzle = readBoard();
  say("判定しています…");
  $("explain").disabled = true;
  worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  const finish = () => {
    worker?.terminate();
    worker = null;
    $("explain").disabled = false;
  };
  worker.onmessage = ({ data }) => {
    finish();
    show(data);
  };
  worker.onerror = (e) => {
    finish();
    say(`判定中に問題が起きました: ${e.message}`);
  };
  worker.postMessage({ puzzle });
}
$("explain").addEventListener("click", () => judge(showResult));

function showResult(result) {
  for (const i of result.cells ?? []) inputs[i].classList.add("bad");
  switch (result.kind) {
    case "clash":
      return say("同じ行・列・ブロックに同じ数字があります。色の付いたマスを確かめてください。");
    case "none":
      return say("この盤には解がありません。数字の入れ間違いがないか確かめてください。");
    case "multiple":
      return say("解が2つ以上あるので、論理だけでは決まりません。", "色の付いたマスは、見つけた2つの解で食い違うところです。");
    case "stuck":
      return say("解は1つですが、仮置きを使っても最後まで説明できませんでした。");
    case "needs-trial": {
      const button = document.createElement("button");
      button.textContent = "仮置きも使って解説";
      button.addEventListener("click", () => {
        button.remove();
        openPlayer(result);
        $("player").scrollIntoView({ block: "start" });
      });
      return say(rankLine(result), "解は1つですが、名前付きのテクニックだけでは最後まで解けません。", techniqueList(result), button);
    }
    default:
      say(rankLine(result), `解は1つです。${result.steps.length}手で、すべて説明できます。`, techniqueList(result));
      openPlayer(result);
      $("verdict").scrollIntoView({ block: "start" }); // ランクと一覧のすぐ下に解説が続く
  }
}

const RANK_NAMES = ["", "数字が直接決まる手", "絞り込み", "数字の組", "1つの数字を盤面全体で見る手", "短い場合分け", "仮置き"];

function rankLine({ rank }) {
  const p = document.createElement("p");
  p.className = "rank";
  const strong = document.createElement("strong");
  strong.textContent = `ランク${rank}`;
  p.append(strong, `（${RANK_NAMES[rank]}が必要）`);
  return p;
}

/** 使うテクニックの一覧。押すと、最初に使う手へ移る */
function techniqueList(result) {
  const list = document.createElement("ul");
  list.className = "techniques";
  list.setAttribute("aria-label", "使うテクニック");
  for (const { name, rank, count, first } of summarize(result.steps)) {
    const li = document.createElement("li");
    const button = document.createElement("button");
    const label = document.createElement("span");
    label.textContent = `ランク${rank}`;
    button.append(label, name, ` ${count}回`);
    button.title = "最初に使う手を見る";
    button.addEventListener("click", () => {
      if ($("player").hidden) openPlayer(result);
      jumpToStep(first);
    });
    li.append(button);
    list.append(li);
  }
  return list;
}

// ---- 遊ぶ ----

function startPlay(game) {
  resetResult();
  $("editor").hidden = true;
  openPlay(game);
  $("play-view").scrollIntoView({ block: "start" });
}

const showResume = () => ($("resume").hidden = !savedGame());
showResume();

$("start-play").addEventListener("click", () => judge((result) => {
  if (!result.solution) return showResult(result); // 解が1つに決まらない盤では遊べない
  if (result.puzzle === result.solution) return say("もう全部埋まっています。");
  startPlay(result);
}));
$("resume").addEventListener("click", () => {
  const game = savedGame();
  setBoard(game.puzzle);
  startPlay(game);
});
$("leave-play").addEventListener("click", () => {
  $("play-view").hidden = true;
  $("editor").hidden = false;
  showResume();
});

// ---- 問題を作る ----

let makers = [];

for (let rank = 1; rank <= MAX_GENERATED_RANK; rank++) $("make-rank").add(new Option(`${rank}（${RANK_NAMES[rank]}）`, rank));
for (const { id, name, rank } of SELECTABLE) $("make-technique").add(new Option(`${name}（ランク${rank}）`, id));
const chosenTechnique = () => SELECTABLE.find((t) => t.id === $("make-technique").value);

// テクニックのランクが上限を超えないよう、あとから選んだほうに合わせる
$("make-technique").addEventListener("change", () => {
  const technique = chosenTechnique();
  if (technique?.rank > Number($("make-rank").value)) $("make-rank").value = technique.rank;
});
$("make-rank").addEventListener("change", () => {
  if (chosenTechnique()?.rank > Number($("make-rank").value)) $("make-technique").value = "";
});

function stopMaking() {
  for (const maker of makers) maker.terminate();
  makers = [];
  $("make").textContent = "問題を作る";
}

$("make").addEventListener("click", () => {
  if (makers.length) return resetResult(); // 作っている間は「やめる」ボタンになる
  resetResult();
  const rank = Number($("make-rank").value);
  const technique = chosenTechnique();
  say("問題を作っています…");
  $("make").textContent = "やめる";
  // 当たりが出るまで作り直すので、手分けして一番早くできたものを使う。CPU は半分まで、最大 4 つ
  const count = Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 2) / 2)));
  makers = Array.from({ length: count }, () => {
    const maker = new Worker(new URL("./generate-worker.js", import.meta.url), { type: "module" });
    maker.onmessage = ({ data }) => {
      if (!makers.includes(maker)) return; // 先に別の問題ができた
      setBoard(data.puzzle);
      say(
        `ランク${data.rank}の問題ができました。${technique ? `解説には${technique.name}が出てきます。` : ""}`,
        "「遊ぶ」で解けます。答えと解き方は「判定して解説」で見られます。",
      );
    };
    maker.onerror = (e) => {
      if (!makers.includes(maker)) return;
      resetResult();
      say(`問題を作っている間に問題が起きました: ${e.message}`);
    };
    maker.postMessage({ rank, technique: technique?.id });
    return maker;
  });
});

// ---- 再生 ----

let scenes = [];
let position = 0;
let timer = null;

const speed = () => Number($("speed").value);

function openPlayer(result) {
  scenes = makeScenes(result);
  $("seek").max = scenes.length - 1;
  $("layout").value = narrow.matches ? "tall" : "wide";
  $("video-out").hidden = true;
  $("export-status").textContent = "";
  $("steps").replaceChildren(...result.steps.map((step, i) => {
    const li = document.createElement("li");
    const button = document.createElement("button");
    const no = document.createElement("span");
    const name = document.createElement("b");
    const text = document.createElement("span");
    no.textContent = i + 1;
    name.textContent = step.name;
    text.textContent = describe(step);
    button.append(no, name, text);
    button.addEventListener("click", () => jumpToStep(i));
    li.append(button);
    return li;
  }));
  $("player").hidden = false;
  show(0);
}

function jumpToStep(i) {
  stop();
  show(1 + i * 2);
  $("stage").scrollIntoView({ block: "nearest" });
}

function show(n) {
  position = Math.max(0, Math.min(scenes.length - 1, n));
  const scene = scenes[position];
  drawScene($("stage"), scene, narrow.matches ? "tall" : "wide");
  $("seek").value = position;
  $("prev").disabled = position === 0;
  $("next").disabled = position === scenes.length - 1;
  $("caption").textContent = scene.type === "focus"
    ? `${scene.title}。${scene.reason}`
    : scene.type === "result" ? scene.result : `${scene.title}。${scene.reason}`;
  $("steps").querySelector("[aria-current]")?.removeAttribute("aria-current");
  if (scene.step) $("steps").children[scene.index].firstChild.setAttribute("aria-current", "step");
}

let playing = false;

function stop() {
  playing = false;
  clearTimeout(timer);
  silence();
  $("play").textContent = "再生";
}

function advance() {
  show(position + 1);
  if (position === scenes.length - 1) stop();
  else schedule();
}

/** 読み上げる場面は読み終わるまで、それ以外は決めた秒数だけ見せてから次へ進む */
function schedule() {
  const { speech, seconds } = scenes[position];
  const voice = $("voice").value;
  const start = performance.now();
  // 音声が鳴らせずすぐ終わった場合も、読むのに必要な時間は見せる
  const next = (error) => {
    if (error) $("voice-status").textContent = `音声を出せませんでした: ${error.message}`;
    const rest = (seconds * 1000) / speed() - (performance.now() - start);
    timer = setTimeout(advance, Math.max(400 / speed(), rest));
  };
  prepareAhead();
  if (speech && voice === "irodori" && isLoaded()) speakWithIrodori(speech, speed(), next);
  else if (speech && voice === "browser" && canSpeak()) speakWithBrowser(speech, speed(), next);
  else timer = setTimeout(advance, (seconds * 1000) / speed());
}

/** Irodori は合成に数秒かかるので、少し先の説明まで作っておく */
function prepareAhead() {
  if ($("voice").value !== "irodori" || !isLoaded()) return;
  scenes.slice(position).filter((s) => s.speech).slice(0, 3).forEach((s) => synthesize(s.speech).catch(() => {}));
}

// ---- 声の選択 ----

let chosenVoice = "browser"; // 実際に使っている声

function useVoice(voice) {
  chosenVoice = voice;
  $("voice").value = voice;
  $("irodori-setup").hidden = true;
  prepareAhead();
}

function updateVoice() {
  const option = $("voice").querySelector('[value="browser"]');
  option.disabled = !canSpeak();
  if (chosenVoice === "browser") $("voice").value = canSpeak() ? "browser" : "none";
}
onVoicesChanged(updateVoice);
updateVoice();

$("voice").addEventListener("change", async () => {
  const wanted = $("voice").value;
  $("voice-status").textContent = "";
  stop();
  if (wanted !== "irodori" || isLoaded()) return useVoice(wanted);
  $("voice").value = chosenVoice; // 準備ができるまでは、今の声のままにする
  const reason = await unavailableReason();
  if (reason) $("voice-status").textContent = reason;
  else $("irodori-setup").hidden = false;
});
$("irodori-cancel").addEventListener("click", () => ($("irodori-setup").hidden = true));
$("irodori-load").addEventListener("click", async () => {
  $("irodori-setup").hidden = true;
  $("voice").disabled = true;
  $("voice-status").textContent = "Irodoriを準備しています…";
  try {
    await load((p) => ($("voice-status").textContent = `Irodoriを準備しています… ${Math.floor(p * 100)}%`));
    stop();
    useVoice("irodori");
    $("voice-status").textContent = "Irodoriの声を使えます。動画にも声が入ります。";
  } catch (e) {
    $("voice-status").textContent = `準備できませんでした: ${e.message}`;
  } finally {
    $("voice").disabled = false;
  }
});

$("play").addEventListener("click", () => {
  if (playing) return stop();
  if (position === scenes.length - 1) show(0);
  playing = true;
  $("play").textContent = "一時停止";
  schedule();
});
$("prev").addEventListener("click", () => {
  stop();
  show(position - 1);
});
$("next").addEventListener("click", () => {
  stop();
  show(position + 1);
});
$("seek").addEventListener("input", () => {
  stop();
  show(Number($("seek").value));
});
narrow.addEventListener("change", () => scenes.length && show(position));

// ---- 動画 ----

let videoUrl = null;

$("export").addEventListener("click", async () => {
  if (exporting) return exporting.abort();
  stop();
  const job = (exporting = new AbortController());
  $("export").textContent = "中止";
  $("video-out").hidden = true;
  $("export-status").textContent = "準備しています…";
  try {
    const blob = await exportVideo(scenes, {
      layout: $("layout").value, speed: speed(), signal: job.signal,
      synthesize: $("voice").value === "irodori" && isLoaded() ? synthesize : null,
      onProgress: (p, label) => ($("export-status").textContent = `${label} ${Math.floor(p * 100)}%`),
    });
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    videoUrl = URL.createObjectURL(blob);
    $("video").src = videoUrl;
    $("download").href = videoUrl;
    $("video-out").hidden = false;
    $("export-status").textContent = `できました（${(blob.size / 1e6).toFixed(1)}MB）`;
  } catch (e) {
    $("export-status").textContent = job.signal.aborted ? "中止しました" : e.message;
  } finally {
    exporting = null;
    $("export").textContent = "動画を作る";
  }
});

setBoard(SAMPLES[3].puzzle);
