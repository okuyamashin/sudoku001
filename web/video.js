// 場面の並びを、再生を待たずに MP4 へ書き出す。
import { LAYOUTS, drawScene } from "./render.js";
import { muxMp4 } from "./mp4.js";

const FPS = 5; // 場面ごとに静止しているので少なくてよい
const CODECS = ["avc1.64001f", "avc1.4d001f", "avc1.42e01f"];

async function pickConfig(width, height) {
  if (!("VideoEncoder" in window)) return null;
  for (const codec of CODECS) {
    const config = { codec, width, height, framerate: FPS, bitrate: 1_500_000, avc: { format: "avc" }, latencyMode: "realtime" };
    const { supported } = await VideoEncoder.isConfigSupported(config).catch(() => ({}));
    if (supported) return config;
  }
  return null;
}

export async function exportVideo(scenes, { layout, speed, signal, onProgress }) {
  const { width, height } = LAYOUTS[layout];
  const config = await pickConfig(width, height);
  if (!config) throw new Error("このブラウザは動画の書き出しに対応していません。Chrome、Edge、Safari の新しい版で試してください。");

  const samples = [];
  let avcC = null, failure = null;
  const encoder = new VideoEncoder({
    output(chunk, meta) {
      if (meta?.decoderConfig?.description) avcC ??= new Uint8Array(ArrayBuffer.isView(meta.decoderConfig.description)
        ? meta.decoderConfig.description.buffer.slice(meta.decoderConfig.description.byteOffset, meta.decoderConfig.description.byteOffset + meta.decoderConfig.description.byteLength)
        : meta.decoderConfig.description);
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      samples.push({ data, key: chunk.type === "key" });
    },
    error(e) {
      failure = e;
    },
  });
  const canvas = document.createElement("canvas");
  let frame = 0;
  try {
    encoder.configure(config);
    for (const [n, scene] of scenes.entries()) {
      drawScene(canvas, scene, layout);
      const frames = Math.max(1, Math.round((scene.seconds / speed) * FPS));
      for (let k = 0; k < frames; k++, frame++) {
        while (encoder.encodeQueueSize > 8 && !failure) await new Promise((r) => setTimeout(r, 1));
        signal?.throwIfAborted();
        if (failure) throw failure;
        const image = new VideoFrame(canvas, { timestamp: (frame * 1e6) / FPS, duration: 1e6 / FPS });
        encoder.encode(image, { keyFrame: k === 0 });
        image.close();
      }
      onProgress?.((n + 1) / scenes.length);
    }
    await encoder.flush();
    if (failure) throw failure;
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
  if (!avcC) throw new Error("動画の情報を取得できませんでした。");
  return muxMp4({ width, height, fps: FPS, avcC, samples });
}
