// Synthesized WebAudio sound: every effect is oscillators and noise, no audio files.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, gain = 0.1, delay = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const amp = ctx.createGain(); amp.gain.value = gain;
  src.connect(amp).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  move: () => { tone(220, 0.09, 'triangle', 0.05, 180); tone(196, 0.09, 'triangle', 0.05, 160, 0.1); },
  swing: () => noiseBurst(0.12, 0.07),
  shoot: () => tone(900, 0.14, 'sawtooth', 0.04, 300),
  magic: () => { tone(520, 0.25, 'sine', 0.09, 1040); tone(780, 0.25, 'triangle', 0.06, 1560, 0.05); },
  hit: () => { noiseBurst(0.16, 0.14); tone(140, 0.18, 'square', 0.08, 70); },
  crit: () => { noiseBurst(0.22, 0.18); tone(880, 0.2, 'square', 0.08, 220); },
  miss: () => tone(500, 0.16, 'sine', 0.05, 900),
  heal: () => { tone(523, 0.18, 'sine', 0.08); tone(659, 0.18, 'sine', 0.08, null, 0.1); tone(784, 0.3, 'sine', 0.08, null, 0.2); },
  death: () => tone(320, 0.5, 'triangle', 0.12, 60),
  turn: () => tone(440, 0.1, 'triangle', 0.06),
  victory: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, null, i * 0.14)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, null, i * 0.16)),
};
