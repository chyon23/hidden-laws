// Small game sounds made with WebAudio oscillators: no audio files to download or license.
// Browsers start audio only after a user gesture, so the context is created on the first key or tap.

let ctx: AudioContext | null = null;
let muted = localStorage.getItem("hl-muted") === "1";

function unlock() {
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
}
addEventListener("keydown", unlock);
addEventListener("pointerdown", unlock);

/** One tone that slides from `from` to `to` Hz and fades out. */
function tone(from: number, to: number, seconds: number, type: OscillatorType = "sine", volume = 0.18, delay = 0) {
  if (muted || !ctx || ctx.state !== "running") return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + seconds);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.02);
}

/** A short burst of noise (cracks, landings). */
function noise(seconds: number, volume = 0.2, cutoff = 1200) {
  if (muted || !ctx || ctx.state !== "running") return;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  src.buffer = buffer;
  filter.type = "lowpass";
  filter.frequency.value = cutoff;
  gain.gain.value = volume;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start();
}

export const sound = {
  jump: () => tone(320, 620, 0.16, "triangle", 0.12),
  land: () => noise(0.08, 0.08, 500),
  pickup: () => tone(520, 880, 0.12, "sine", 0.15),
  throw: () => tone(700, 260, 0.22, "triangle", 0.14),
  effect: () => (tone(880, 440, 0.18, "square", 0.06), tone(660, 330, 0.18, "square", 0.05, 0.06)),
  score: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.18, "triangle", 0.14, i * 0.09)),
  crack: () => (noise(0.25, 0.3, 2500), tone(300, 90, 0.3, "sawtooth", 0.08)),
  storm: () => tone(140, 70, 0.9, "sawtooth", 0.07),
  tick: () => tone(1200, 1200, 0.05, "square", 0.05),
  get muted() {
    return muted;
  },
  toggle() {
    muted = !muted;
    localStorage.setItem("hl-muted", muted ? "1" : "0");
    return muted;
  },
};
