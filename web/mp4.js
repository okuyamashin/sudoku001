// H.264 の映像 1 本だけを MP4 に収める、最小限の書き出し。

const u16 = (n) => [(n >> 8) & 255, n & 255];
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const ascii = (s) => Array.from(s, (c) => c.charCodeAt(0));
const zeros = (n) => new Array(n).fill(0);
const MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32);

function box(type, ...parts) {
  const body = parts.flat();
  return [...u32(body.length + 8), ...ascii(type), ...body];
}
const fullBox = (type, flags, ...parts) => box(type, u32(flags), ...parts);

/** samples: [{ data: Uint8Array, key: boolean }]。1 サンプル = 1 フレーム */
export function muxMp4({ width, height, fps, avcC, samples }) {
  const count = samples.length;
  const movieMs = Math.round((count / fps) * 1000);
  const ftyp = box("ftyp", ascii("isom"), u32(512), ascii("isomiso2avc1mp41"));
  const mediaBytes = samples.reduce((n, s) => n + s.data.length, 0);
  if (mediaBytes + 8 > 0xffffffff) throw new Error("動画が大きすぎます");
  const mdatHeader = [...u32(mediaBytes + 8), ...ascii("mdat")];
  const firstOffset = ftyp.length + mdatHeader.length;
  const keys = samples.flatMap((s, i) => (s.key ? [i + 1] : []));

  const avc1 = box("avc1",
    zeros(6), u16(1), zeros(16), u16(width), u16(height), u32(0x480000), u32(0x480000), u32(0), u16(1),
    zeros(32), u16(24), u16(0xffff), box("avcC", [...avcC]));
  const stbl = box("stbl",
    fullBox("stsd", 0, u32(1), avc1),
    fullBox("stts", 0, u32(1), u32(count), u32(1)),
    fullBox("stss", 0, u32(keys.length), keys.flatMap(u32)),
    fullBox("stsc", 0, u32(1), u32(1), u32(count), u32(1)),
    fullBox("stsz", 0, u32(0), u32(count), samples.flatMap((s) => u32(s.data.length))),
    fullBox("stco", 0, u32(1), u32(firstOffset)));
  const minf = box("minf",
    fullBox("vmhd", 1, zeros(8)),
    box("dinf", fullBox("dref", 0, u32(1), fullBox("url ", 1))),
    stbl);
  const mdia = box("mdia",
    fullBox("mdhd", 0, u32(0), u32(0), u32(fps), u32(count), u16(0x55c4), u16(0)),
    fullBox("hdlr", 0, u32(0), ascii("vide"), zeros(12), ascii("video"), [0]),
    minf);
  const tkhd = fullBox("tkhd", 3,
    u32(0), u32(0), u32(1), u32(0), u32(movieMs), zeros(8), u16(0), u16(0), u16(0), u16(0), MATRIX,
    u32(width * 65536), u32(height * 65536));
  const mvhd = fullBox("mvhd", 0,
    u32(0), u32(0), u32(1000), u32(movieMs), u32(0x10000), u16(0x100), zeros(10), MATRIX, zeros(24), u32(2));
  const moov = box("moov", mvhd, box("trak", tkhd, mdia));

  return new Blob(
    [new Uint8Array([...ftyp, ...mdatHeader]), ...samples.map((s) => s.data), new Uint8Array(moov)],
    { type: "video/mp4" }
  );
}
