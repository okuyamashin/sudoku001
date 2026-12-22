// ブラウザの音声合成で読み上げる。
const synth = window.speechSynthesis;
let current = null; // 参照を持っておかないと、終了の通知が届かないことがある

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
  current = null;
  synth?.cancel();
}

/** 読み終わったら done を 1 回だけ呼ぶ。途中で silence() したときは呼ばない */
export function speak(text, rate, done) {
  silence();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = japaneseVoice();
  utterance.lang = "ja-JP";
  utterance.rate = rate * BASE_RATE;
  const finish = () => {
    clearTimeout(limit);
    if (current !== utterance) return;
    current = null;
    done();
  };
  // 終了の通知が来ないブラウザがあるので、長めの上限を設ける
  const limit = setTimeout(finish, ((5 + text.length * 0.6) * 1000) / rate);
  utterance.onend = finish;
  utterance.onerror = finish;
  current = utterance;
  synth.speak(utterance);
}
