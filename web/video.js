// 場面の並びを、再生を待たずに MP4 へ書き出す。
import { LAYOUTS, drawScene } from "./render.js";
import { SAMPLE_RATE } from "./irodori.js";
import { muxMp4 } from "./mp4.js";

const FPS = 5; // 場面ごとに静止しているので少なくてよい
const FRAME_SAMPLES = SAMPLE_RATE / FPS;
const CODECS = ["avc1.64001f", "avc1.4d001f", "avc1.42e01f"];
const AUDIO = { codec: "mp4a.40.2", sampleRate: SAMPLE_RATE, numberOfChannels: 1, bitrate: 96_000 };
const PAUSE = 0.4; // 読み終わってから次の場面までの秒数

async function pickVideoConfig(width, height) {
  if (!("VideoEncoder" in window)) return null;
  for (const codec of CODECS) {
    const config = { codec, width, height, framerate: FPS, bitrate: 1_500_000, avc: { format: "avc" }, latencyMode: "realtime" };
    const { supported } = await VideoEncoder.isConfigSupported(config).catch(() => ({}));
    if (supported) return config;
  }
  return null;
}

async function canEncodeAudio() {
  if (!("AudioEncoder" in window)) return false;
  const { supported } = await AudioEncoder.isConfigSupported(AUDIO).catch(() => ({}));
  return Boolean(supported);
}

/** エンコーダーの出力をためる。config は再生に必要な設定情報 */
function collect(Encoder, settings) {
  const out = { samples: [], config: null, failure: null };
  out.encoder = new Encoder({
    output(chunk, meta) {
      const d = meta?.decoderConfig?.description;
      if (d) out.config ??= ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice() : new Uint8Array(d).slice();
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      out.samples.push({ data, key: chunk.type === "key" });
    },
    error(e) {
      out.failure = e;
    },
  });
  out.encoder.configure(settings);
  return out;
}

/** synthesize を渡すと、説明の声も入れる。声の速さは変えず、読み終わるまで場面を延ばす */
export async function exportVideo(scenes, { layout, speed, signal, synthesize, onProgress }) {
  const { width, height } = LAYOUTS[layout];
  const config = await pickVideoConfig(width, height);
  if (!config) throw new Error("このブラウザは動画の書き出しに対応していません。Chrome、Edge、Safari の新しい版で試してください。");
  if (synthesize && !(await canEncodeAudio())) {
    throw new Error("このブラウザは声入りの動画に対応していません。声を「なし」にすると、字幕だけの動画を作れます。");
  }

  const spoken = synthesize ? scenes.filter((s) => s.speech).length : 0;
  const withVoice = spoken > 0;
  const canvas = document.createElement("canvas");
  const video = collect(VideoEncoder, config);
  const audio = withVoice ? collect(AudioEncoder, AUDIO) : null;
  const check = () => {
    signal?.throwIfAborted();
    if (video.failure ?? audio?.failure) throw video.failure ?? audio.failure;
  };
  let frame = 0, voiced = 0;
  try {
    for (const [n, scene] of scenes.entries()) {
      check();
      let voice = null;
      if (withVoice && scene.speech) {
        onProgress?.(voiced++ / spoken, "声を作っています");
        voice = await synthesize(scene.speech);
        check();
      }
      drawScene(canvas, scene, layout);
      const seconds = Math.max(scene.seconds / speed, voice ? voice.length / SAMPLE_RATE + PAUSE : 0);
      const frames = Math.max(1, Math.ceil(seconds * FPS - 1e-6));
      for (let k = 0; k < frames; k++, frame++) {
        while (video.encoder.encodeQueueSize > 8 || audio?.encoder.encodeQueueSize > 50) {
          check();
          await new Promise((r) => setTimeout(r, 1));
        }
        check();
        const timestamp = (frame * 1e6) / FPS;
        const image = new VideoFrame(canvas, { timestamp, duration: 1e6 / FPS });
        video.encoder.encode(image, { keyFrame: k === 0 });
        image.close();
        if (!audio) continue;
        const block = new Float32Array(FRAME_SAMPLES);
        if (voice) block.set(voice.subarray(k * FRAME_SAMPLES, (k + 1) * FRAME_SAMPLES));
        const sound = new AudioData({
          format: "f32", sampleRate: SAMPLE_RATE, numberOfChannels: 1, numberOfFrames: FRAME_SAMPLES, timestamp, data: block,
        });
        audio.encoder.encode(sound);
        sound.close();
      }
      if (!withVoice) onProgress?.((n + 1) / scenes.length, "");
    }
    await Promise.all([video.encoder.flush(), audio?.encoder.flush()]);
    check();
  } finally {
    for (const track of [video, audio]) if (track && track.encoder.state !== "closed") track.encoder.close();
  }
  if (!video.config || (audio && !audio.config)) throw new Error("動画の情報を取得できませんでした。");
  return muxMp4({
    video: { width, height, fps: FPS, avcC: video.config, samples: video.samples },
    audio: audio && { sampleRate: SAMPLE_RATE, bitrate: AUDIO.bitrate, config: audio.config, samples: audio.samples },
  });
}
