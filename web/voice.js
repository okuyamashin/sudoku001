// 読み上げ。ブラウザ標準の音声合成と Irodori を、同じ形で使えるようにする。
import { synthesize, toWav } from "./irodori.js";

const synth = window.speechSynthesis;
let current = null; // 今の読み上げ。参照を持っておかないと、終了の通知が届かないことがある

// 端末に複数の声があるときは、自然に読めるものを優先する
const PREFERRED = /Siri|Nanami|Keita|Google|O-?Ren|Hattori|Kyoko|Otoya/i;
/** 標準の速さだと間延びするので、少し速く読む */
const BASE_RATE = 1.3;

const japaneseVoice = () => {
  const voices = synth?.getVoices().filter((v) => /^ja\b/i.test(v.lang.replace("_", "-"))) ?? [];
  return voices.find((v) => PREFERRED.test(v.name)) ?? voices[0];
};

export const canSpeak = () => Boolean(japaneseVoice());
export const onVoicesChanged = (listener) => synth?.addEventListener?.("voiceschanged", listener);

export function silence() {
  const playing = current;
  current = null;
  playing?.audio?.pause();
  synth?.cancel();
}

/** 読み終わったら done を 1 回だけ呼ぶ。途中で silence() したときは呼ばない */
function begin(done) {
  silence();
  const job = {};
  job.finish = (error) => {
    clearTimeout(job.limit);
    if (current !== job) return;
    current = null;
    done(error);
  };
  current = job;
  return job;
}

export function speakWithBrowser(text, rate, done) {
  const job = begin(done);
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = japaneseVoice();
  utterance.lang = "ja-JP";
  utterance.rate = rate * BASE_RATE;
  // 終了の通知が来ないブラウザがあるので、長めの上限を設ける
  job.limit = setTimeout(job.finish, ((5 + text.length * 0.6) * 1000) / rate);
  utterance.onend = () => job.finish();
  utterance.onerror = () => job.finish();
  job.utterance = utterance;
  synth.speak(utterance);
}

export async function speakWithIrodori(text, rate, done) {
  const job = begin(done);
  try {
    const samples = await synthesize(text);
    if (current !== job) return;
    const url = URL.createObjectURL(toWav(samples));
    job.audio = new Audio(url);
    job.audio.playbackRate = rate; // 声の高さは変わらない
    const end = (error) => {
      URL.revokeObjectURL(url);
      job.finish(error);
    };
    job.audio.onended = () => end();
    job.audio.onerror = () => end(new Error("音声を再生できませんでした。"));
    job.audio.onpause = () => current !== job && URL.revokeObjectURL(url);
    await job.audio.play();
  } catch (e) {
    job.finish(e);
  }
}
