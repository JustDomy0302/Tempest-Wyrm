// All sounds are generated in code (Web Audio): no sound files. Volumes come from the Settings sliders.
import { getSettings } from "./settings.js?v=202612282118";

let ctx = null, sfxBus = null, musicBus = null, noiseBuf = null, musicTimer = 0;
const level = (v) => (v / 100) ** 2; // the slider feels linear to the ear

function noise() {
  if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  return s;
}

// one note or noise burst with a fade in / out; `to` slides the pitch (or the filter for noise)
function voice(bus, { at = 0, len = 0.15, vol = 0.3, type = "sine", freq = 440, to = null, filter = null, q = 1, attack = 0.005, soft = false }) {
  const t0 = ctx.currentTime + at, g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  if (soft) { // long pads: straight fades, so the sound is there for the whole note
    g.gain.linearRampToValueAtTime(vol, t0 + attack);
    g.gain.setValueAtTime(vol, t0 + len - attack);
    g.gain.linearRampToValueAtTime(0.0001, t0 + len);
  } else {
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
  }
  let src;
  if (type === "noise") {
    src = noise();
    const f = ctx.createBiquadFilter();
    f.type = filter || "lowpass";
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t0);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t0 + len);
    src.connect(f).connect(g);
  } else {
    src = ctx.createOscillator();
    src.type = type;
    src.frequency.setValueAtTime(freq, t0);
    if (to) src.frequency.exponentialRampToValueAtTime(to, t0 + len);
    src.connect(g);
  }
  g.connect(bus);
  src.start(t0);
  src.stop(t0 + len + 0.05);
}

const v = (o) => voice(sfxBus, o);
const chord = (notes, gap, o) => notes.forEach((freq, i) => v({ ...o, freq, at: i * gap }));
export const SOUNDS = {
  click: () => v({ type: "triangle", freq: 660, to: 440, len: 0.07, vol: 0.18 }),
  swing: () => v({ type: "noise", filter: "bandpass", freq: 300, to: 2400, len: 0.28, vol: 0.5, q: 1.5, attack: 0.12 }),
  bow: () => { v({ type: "triangle", freq: 220, to: 110, len: 0.16, vol: 0.4 }); v({ type: "noise", filter: "highpass", freq: 2000, len: 0.14, vol: 0.2 }); },
  magic: () => { v({ type: "sine", freq: 300, to: 900, len: 0.3, vol: 0.25, attack: 0.08 }); v({ type: "triangle", freq: 450, to: 1350, len: 0.3, vol: 0.12, attack: 0.08 }); },
  hit: () => { v({ type: "sine", freq: 160, to: 55, len: 0.18, vol: 0.6 }); v({ type: "noise", freq: 1800, to: 200, len: 0.12, vol: 0.4 }); },
  crit: () => { v({ type: "sine", freq: 220, to: 40, len: 0.35, vol: 0.7 }); v({ type: "noise", freq: 5000, to: 200, len: 0.3, vol: 0.6 }); v({ type: "square", freq: 1320, to: 660, len: 0.18, vol: 0.12 }); },
  dodge: () => v({ type: "noise", filter: "bandpass", freq: 3000, to: 500, len: 0.22, vol: 0.35, q: 2, attack: 0.04 }),
  heal: () => chord([523, 784], 0.07, { len: 0.22, vol: 0.14 }),
  dot: () => v({ type: "sawtooth", freq: 180, to: 90, len: 0.14, vol: 0.14 }),
  coin: () => chord([988, 1319], 0.08, { type: "square", len: 0.18, vol: 0.12 }),
  win: () => { chord([392, 523, 659, 784], 0.13, { type: "triangle", len: 0.45, vol: 0.3 }); v({ type: "triangle", freq: 1047, at: 0.52, len: 0.8, vol: 0.28 }); },
  lose: () => chord([392, 330, 262, 196], 0.2, { type: "triangle", len: 0.5, vol: 0.3 }),
  levelup: () => chord([523, 659, 784, 1047, 1319], 0.09, { type: "square", len: 0.35, vol: 0.1 })
};

export function playSound(name) {
  if (!ctx || ctx.state !== "running" || !getSettings().sfx) return;
  SOUNDS[name]?.();
}

// Music: a slow, quiet storm ambience (wind + low pad chords), one chord every 8 seconds.
const CHORDS = [[110, 165, 262], [87.3, 131, 220], [98, 147, 233], [82.4, 123.5, 196]];
let step = 0;
function musicStep() {
  if (ctx.state !== "running") return;
  for (const freq of CHORDS[step % CHORDS.length]) voice(musicBus, { type: "triangle", freq, len: 10, attack: 2.5, vol: 0.06, soft: true });
  voice(musicBus, { type: "noise", filter: "bandpass", freq: 300 + Math.random() * 300, to: 200 + Math.random() * 500, q: 0.8, len: 10, attack: 3, vol: 0.09, soft: true });
  step++;
}

function applyVolume() {
  if (!ctx) return;
  const s = getSettings();
  sfxBus.gain.value = level(s.sfx);
  musicBus.gain.value = level(s.music) * 0.8;
  if (s.music && !musicTimer) { musicStep(); musicTimer = setInterval(musicStep, 8000); }
  if (!s.music && musicTimer) { clearInterval(musicTimer); musicTimer = 0; }
}

// Browsers only allow sound after the first tap, so the audio starts then.
function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    sfxBus = ctx.createGain();
    musicBus = ctx.createGain();
    sfxBus.connect(ctx.destination);
    musicBus.connect(ctx.destination);
  }
  if (ctx.state === "running") applyVolume();
  else ctx.resume().then(applyVolume).catch(() => {});
}

export function initAudio() {
  document.addEventListener("pointerdown", () => { if (!ctx || ctx.state !== "running") unlock(); }, true);
  document.addEventListener("click", (event) => {
    if (!ctx || ctx.state !== "running") unlock();
    if (event.target.closest("button, .loc")) playSound("click");
  }, true);
  window.addEventListener("tw-volume", applyVolume);
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else ctx.resume().catch(() => {});
  });
}
