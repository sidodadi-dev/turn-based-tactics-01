// audio-synth.js — every sound is synthesized with WebAudio oscillators and
// filtered noise. No audio files, no network. Starts on first user gesture.

let ctx = null;
let master = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
  } catch (e) { ctx = null; }
}

function tone(freq, dur, type = 'sine', slideTo = null, delay = 0, vol = 1) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, filterFreq, delay = 0, vol = 0.7) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = filterFreq;
  const gain = ctx.createGain(); gain.gain.value = vol;
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle'); },
  move() { noise(0.12, 500, 0, 0.35); },
  hit() { noise(0.16, 900, 0, 0.9); tone(140, 0.18, 'square', 70, 0, 0.5); },
  crit() { noise(0.22, 1400, 0, 1); tone(880, 0.25, 'sawtooth', 220, 0, 0.4); },
  miss() { noise(0.18, 2400, 0, 0.4); },
  heal() { tone(523, 0.2, 'sine'); tone(784, 0.3, 'sine', null, 0.1); },
  status() { tone(392, 0.15, 'triangle', 311); },
  death() { tone(220, 0.5, 'sawtooth', 55, 0, 0.5); noise(0.4, 300, 0, 0.6); },
  bell() { tone(196, 1.4, 'sine', null, 0, 0.9); tone(294, 1.1, 'sine', null, 0, 0.4); tone(98, 1.6, 'sine', null, 0, 0.6); },
  tide() { noise(0.9, 400, 0, 0.8); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', null, i * 0.16)); },
  levelup() { [659, 880, 1318].forEach((f, i) => tone(f, 0.22, 'sine', null, i * 0.09)); },
};
