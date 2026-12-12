/** Sounds are generated in the browser (no audio files). Mute choice is remembered per device. */
const KEY = "alpha.muted";
export const isMuted = () => typeof localStorage !== "undefined" && localStorage.getItem(KEY) === "1";
export const setMuted = (m: boolean) => localStorage.setItem(KEY, m ? "1" : "0");

let ctx: AudioContext | null = null;
function ac() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
  }
  return ctx;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", vol = 0.2, slideTo?: number) {
  const c = ac(), o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime + start);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + start + dur);
  g.gain.setValueAtTime(0.0001, c.currentTime + start);
  g.gain.exponentialRampToValueAtTime(vol, c.currentTime + start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
  o.connect(g).connect(c.destination);
  o.start(c.currentTime + start);
  o.stop(c.currentTime + start + dur + 0.05);
}

function noise(start: number, dur: number, vol = 0.25) {
  const c = ac();
  const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
  f.type = "lowpass"; f.frequency.value = 1400;
  s.buffer = buf; g.gain.value = vol;
  s.connect(f).connect(g).connect(c.destination);
  s.start(c.currentTime + start);
}

/** Registration celebration: whoosh, impact, rising chord. */
export function playCelebration() {
  if (isMuted()) return;
  try {
    tone(180, 0, 0.5, "sawtooth", 0.06, 900);
    noise(0.45, 0.6, 0.35);
    tone(60, 0.45, 0.5, "sine", 0.4, 35);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.75 + i * 0.09, 1.2, "triangle", 0.12));
    tone(1567.98, 1.2, 1.4, "sine", 0.05);
  } catch { /* audio blocked */ }
}

export function playClick() {
  if (isMuted()) return;
  try { tone(880, 0, 0.08, "square", 0.04, 1320); } catch { /* ignore */ }
}

export function playScan(kind: "granted" | "already" | "invalid") {
  try {
    if (kind === "granted") { tone(880, 0, 0.12, "sine", 0.25); tone(1320, 0.12, 0.2, "sine", 0.25); }
    else if (kind === "already") { tone(660, 0, 0.18, "triangle", 0.25); tone(660, 0.22, 0.18, "triangle", 0.25); }
    else tone(220, 0, 0.45, "sawtooth", 0.18, 140);
  } catch { /* ignore */ }
}
