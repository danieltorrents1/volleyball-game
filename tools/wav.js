// Dev helper: turns sounds into .wav files and puts them into one .zip, for engines that need recordings.
import { BLOCK, PUSH, TRACKS } from '../client/audio/jukebox.js';
import { TUNES } from '../client/audio/tunes.js';

/** A 16 bit .wav file. */
export function wav(buffer) {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  const bytes = buffer.length * channels.length * 2;
  const v = new DataView(new ArrayBuffer(44 + bytes));
  const text = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  v.setUint32(4, 36 + bytes, true);
  text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, channels.length, true);
  v.setUint32(24, buffer.sampleRate, true);
  v.setUint32(28, buffer.sampleRate * channels.length * 2, true);
  v.setUint16(32, channels.length * 2, true);
  v.setUint16(34, 16, true);
  text(36, 'data');
  v.setUint32(40, bytes, true);
  let o = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (const x of channels) {
      v.setInt16(o, Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), true);
      o += 2;
    }
  }
  return new Uint8Array(v.buffer);
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/** A whole track as one stereo recording that loops: all layers, coming and going as their plan says. */
export async function mixTrack(track, layers) {
  const { tune, level, push } = TRACKS[track];
  const block = (TUNES[tune].bar * BLOCK) / (push ? PUSH : 1);
  const blocks = push ? 2 : layers.map((l) => l.plan.length).reduce((a, b) => (a * b) / gcd(a, b), 2);
  const rate = 32000;
  // Played twice, keeping the second time, so that the filters are already in their stride at the join.
  const length = Math.round(block * blocks * rate);
  const lead = Math.round(block * 2 * rate);
  const ctx = new OfflineAudioContext(2, lead + length, rate);
  for (const { buffer, pan, plan } of layers) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    if (push) src.playbackRate.value = PUSH;
    const lp = ctx.createBiquadFilter();
    lp.frequency.value = Math.min(20000, buffer.sampleRate * 0.45);
    const gain = ctx.createGain();
    for (let i = 0; i < blocks + 2; i++) {
      const on = push || plan[(i + plan.length * 2 - 2) % plan.length] === 'x';
      gain.gain.setTargetAtTime(on ? level * 0.7 : 0, i * block, 0.01);
    }
    src.connect(lp).connect(gain).connect(new StereoPannerNode(ctx, { pan })).connect(ctx.destination);
    src.start();
  }
  const all = await ctx.startRendering();
  const out = new AudioBuffer({ length, numberOfChannels: 2, sampleRate: rate });
  for (let c = 0; c < 2; c++) out.copyToChannel(all.getChannelData(c).subarray(lead), c);
  return out;
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

function crc(data) {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC[(c ^ data[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** An uncompressed .zip of [{ name, data }]. */
export function zip(files) {
  const parts = [];
  const index = [];
  let at = 0;
  for (const { name, data } of files) {
    const title = new TextEncoder().encode(name);
    const about = new DataView(new ArrayBuffer(26));
    about.setUint16(0, 20, true); // version needed; no flags, no compression
    about.setUint16(8, 0x21, true); // 1 January 1980
    about.setUint32(10, crc(data), true);
    about.setUint32(14, data.length, true);
    about.setUint32(18, data.length, true);
    about.setUint16(22, title.length, true);
    parts.push(new Uint8Array([0x50, 0x4b, 3, 4]), about.buffer, title, data);
    const tail = new DataView(new ArrayBuffer(14));
    tail.setUint32(10, at, true);
    index.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0]), about.buffer, tail.buffer, title);
    at += 30 + title.length + data.length;
  }
  const size = index.reduce((sum, p) => sum + p.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, at, true);
  return new Blob([...parts, ...index, end.buffer], { type: 'application/zip' });
}
