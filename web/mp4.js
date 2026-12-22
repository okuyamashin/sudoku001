// H.264 の映像と、あれば AAC の音声を MP4 に収める、最小限の書き出し。

const u16 = (n) => [(n >> 8) & 255, n & 255];
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const ascii = (s) => Array.from(s, (c) => c.charCodeAt(0));
const zeros = (n) => new Array(n).fill(0);
const MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32);
const AAC_FRAME = 1024; // AAC の 1 サンプルに入る音の数

function box(type, ...parts) {
  const body = parts.flat();
  return [...u32(body.length + 8), ...ascii(type), ...body];
}
const fullBox = (type, flags, ...parts) => box(type, u32(flags), ...parts);
const byteLength = (samples) => samples.reduce((n, s) => n + s.data.length, 0);

function videoEntry({ width, height, avcC }) {
  return box("avc1",
    zeros(6), u16(1), zeros(16), u16(width), u16(height), u32(0x480000), u32(0x480000), u32(0), u16(1),
    zeros(32), u16(24), u16(0xffff), box("avcC", [...avcC]));
}

function audioEntry({ sampleRate, config, bitrate }) {
  const descriptor = (tag, ...parts) => {
    const body = parts.flat();
    return [tag, body.length, ...body];
  };
  const esds = fullBox("esds", 0, descriptor(3,
    u16(2), [0],
    descriptor(4, [0x40, 0x15], zeros(3), u32(bitrate), u32(bitrate), descriptor(5, [...config])),
    descriptor(6, [2])));
  return box("mp4a", zeros(6), u16(1), zeros(8), u16(1), u16(16), zeros(4), u32(sampleRate * 65536), esds);
}

/** samples は 1 つの塊として offset から並んでいるものとする */
function track({ id, samples, offset, timescale, sampleDuration, entry, video }) {
  const duration = samples.length * sampleDuration;
  const movieMs = Math.round((duration / timescale) * 1000);
  const keys = samples.flatMap((s, i) => (s.key ? [i + 1] : []));
  const stbl = box("stbl",
    fullBox("stsd", 0, u32(1), entry),
    fullBox("stts", 0, u32(1), u32(samples.length), u32(sampleDuration)),
    video ? fullBox("stss", 0, u32(keys.length), keys.flatMap(u32)) : [],
    fullBox("stsc", 0, u32(1), u32(1), u32(samples.length), u32(1)),
    fullBox("stsz", 0, u32(0), u32(samples.length), samples.flatMap((s) => u32(s.data.length))),
    fullBox("stco", 0, u32(1), u32(offset)));
  const minf = box("minf",
    video ? fullBox("vmhd", 1, zeros(8)) : fullBox("smhd", 0, zeros(4)),
    box("dinf", fullBox("dref", 0, u32(1), fullBox("url ", 1))),
    stbl);
  const mdia = box("mdia",
    fullBox("mdhd", 0, u32(0), u32(0), u32(timescale), u32(duration), u16(0x55c4), u16(0)),
    fullBox("hdlr", 0, u32(0), ascii(video ? "vide" : "soun"), zeros(12), ascii(video ? "video" : "audio"), [0]),
    minf);
  const tkhd = fullBox("tkhd", 3,
    u32(0), u32(0), u32(id), u32(0), u32(movieMs), zeros(8), u16(0), u16(0), u16(video ? 0 : 0x100), u16(0), MATRIX,
    u32((video?.width ?? 0) * 65536), u32((video?.height ?? 0) * 65536));
  return { movieMs, bytes: box("trak", tkhd, mdia) };
}

/**
 * video: { width, height, fps, avcC, samples: [{ data, key }] }。1 サンプル = 1 フレーム。
 * audio: { sampleRate, config, bitrate, samples: [{ data }] } または null
 */
export function muxMp4({ video, audio }) {
  const ftyp = box("ftyp", ascii("isom"), u32(512), ascii("isomiso2avc1mp41"));
  const chunks = [...video.samples, ...(audio?.samples ?? [])].map((s) => s.data);
  const mediaBytes = byteLength(video.samples) + byteLength(audio?.samples ?? []);
  if (mediaBytes + 1024 > 0xffffffff) throw new Error("動画が大きすぎます");
  const head = [...ftyp, ...u32(mediaBytes + 8), ...ascii("mdat")];

  const tracks = [track({
    id: 1, samples: video.samples, offset: head.length, timescale: video.fps, sampleDuration: 1,
    entry: videoEntry(video), video,
  })];
  if (audio) {
    tracks.push(track({
      id: 2, samples: audio.samples, offset: head.length + byteLength(video.samples),
      timescale: audio.sampleRate, sampleDuration: AAC_FRAME, entry: audioEntry(audio),
    }));
  }
  const mvhd = fullBox("mvhd", 0,
    u32(0), u32(0), u32(1000), u32(Math.max(...tracks.map((t) => t.movieMs))), u32(0x10000), u16(0x100), zeros(10),
    MATRIX, zeros(24), u32(tracks.length + 1));
  const moov = box("moov", mvhd, ...tracks.map((t) => t.bytes));
  return new Blob([new Uint8Array(head), ...chunks, new Uint8Array(moov)], { type: "video/mp4" });
}
