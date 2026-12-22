// Irodori-TTS（合成音声）をブラウザの GPU で動かす。
// 約 840MB あるので、利用者が選んだときだけ読み込む。2 回目以降はブラウザの保存分を使う。
import { installGpuFix } from "./gpu-fix.js";

const VERSION = "0.25.0";
const MODEL = { repo: "hdae/karume-irodori-v4.1-small-mf", revision: "6df54cb413887262fd2c72291e3e12edfb4da71d" };
const QUANT = "i8"; // 配布元の標準。一番軽い版より声が安定する
// 同じ指定なら同じ声になる。実在の人の声は使わず、文章だけで声を決める
const VOICE = { caption: "落ち着いた女性の声で、はっきりと丁寧に解説している。", seed: 7 };
const KEEP = 60; // 覚えておく文の数

export const SAMPLE_RATE = 48000;

let pipeline = null;
let loading = null;
let tail = Promise.resolve(); // GPU を取り合わないよう、合成は 1 つずつ行う
const made = new Map(); // 文 → 音声（の Promise）

/** 使えない理由。使えるなら null */
export async function unavailableReason() {
  if (navigator.userAgentData?.mobile || /Android|iPhone|iPad|Mobile/.test(navigator.userAgent)) {
    return "Irodoriの声は、今のところパソコン専用です。";
  }
  const adapter = await navigator.gpu?.requestAdapter().catch(() => null);
  return adapter ? null : "このブラウザはWebGPUに対応していないため、Irodoriの声を使えません。";
}

export const isLoaded = () => pipeline !== null;

/** onProgress には 0〜1 を渡す */
export function load(onProgress) {
  loading ??= (async () => {
    installGpuFix();
    const { Pipeline } = await import(`https://esm.sh/jsr/@karume/models@${VERSION}/irodori`);
    pipeline = await Pipeline.fromPretrained(MODEL, {
      quant: QUANT,
      onProgress: (p) => onProgress?.(p.total ? p.loaded / p.total : 0),
    });
  })().catch((e) => {
    loading = null; // もう一度試せるようにする
    throw e;
  });
  return loading;
}

/** 文を音声にする。結果は 48kHz モノラルの Float32Array */
export function synthesize(text) {
  const known = made.get(text);
  if (known) return known;
  const job = tail.then(async () => {
    const audio = await pipeline.generate({ text, ...VOICE });
    if (audio.sampleRate !== SAMPLE_RATE) throw new Error("音声の形式が想定と違います");
    return audio.data;
  });
  tail = job.catch(() => {});
  made.set(text, job);
  job.catch(() => made.delete(text));
  if (made.size > KEEP) made.delete(made.keys().next().value);
  return job;
}

/** 再生用の WAV。16 ビットにする */
export function toWav(samples) {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const ascii = (at, s) => Array.from(s, (c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  ascii(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  ascii(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((x, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
  return new Blob([view], { type: "audio/wav" });
}
