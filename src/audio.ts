// All sound is synthesised on the fly with WebAudio oscillators — no assets.
// The AudioContext is created lazily on the first user keypress (browser
// autoplay policy); until then every effect is a silent no-op.
//
// The theme is an original cheery chip loop (square melody, triangle bass) in
// the spirit of an ST sound chip. When generated music arrives one day, it
// slots in behind the same music gain node.

type AudioRig = {
  ctx: AudioContext;
  master: GainNode;
  music: GainNode;
  themeTimer: number;
};

// Survive hot reloads: close the old context so the theme doesn't double up.
declare global {
  var __cordeliaAudio: AudioRig | undefined;
}
if (globalThis.__cordeliaAudio) {
  clearTimeout(globalThis.__cordeliaAudio.themeTimer);
  void globalThis.__cordeliaAudio.ctx.close().catch(() => {});
  globalThis.__cordeliaAudio = undefined;
}

const MASTER_VOLUME = 0.15;
let rig: AudioRig | null = null;
let muted = false;

export function unlockAudio() {
  if (rig) {
    if (rig.ctx.state === "suspended") void rig.ctx.resume();
    return;
  }
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = muted ? 0 : MASTER_VOLUME;
  master.connect(ctx.destination);
  const music = ctx.createGain();
  music.gain.value = 0.35;
  music.connect(master);
  rig = { ctx, master, music, themeTimer: 0 };
  globalThis.__cordeliaAudio = rig;
  scheduleTheme(ctx.currentTime + 0.1);
}

export function toggleMute(): boolean {
  muted = !muted;
  if (rig) rig.master.gain.value = muted ? 0 : MASTER_VOLUME;
  return muted;
}

export function audioState() {
  return { unlocked: rig !== null, muted };
}

// One enveloped oscillator: the atom of chip sound.
function blip(
  from: number,
  to: number,
  duration: number,
  type: OscillatorType = "square",
  volume = 0.6,
  delay = 0,
  destination?: GainNode,
) {
  if (!rig) return;
  const t0 = rig.ctx.currentTime + delay;
  const osc = rig.ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t0 + duration);
  const gain = rig.ctx.createGain();
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
  osc.connect(gain);
  gain.connect(destination ?? rig.master);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

export const sfx = {
  jump: () => blip(220, 440, 0.12, "square", 0.5),
  land: () => blip(150, 90, 0.07, "triangle", 0.5),
  fire: () => {
    blip(300, 900, 0.16, "square", 0.4);
    blip(600, 1500, 0.16, "triangle", 0.35, 0.03);
  },
  collect: () => {
    blip(880, 880, 0.07, "square", 0.5);
    blip(1320, 1320, 0.12, "square", 0.5, 0.07);
  },
  pop: () => blip(500, 60, 0.15, "square", 0.7),
  collapse: () => blip(700, 120, 0.25, "sawtooth", 0.45),
  hurt: () => blip(400, 100, 0.25, "sawtooth", 0.6),
  fanfare: () => {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => blip(f, f, i === notes.length - 1 ? 0.35 : 0.15, "square", 0.55, i * 0.12));
  },
  gameOver: () => {
    const notes = [392, 329.63, 261.63, 196];
    notes.forEach((f, i) => blip(f, f, 0.28, "triangle", 0.6, i * 0.22));
  },
};

// --- The theme: 8 bars of original bouncy chip tune, looped forever. ---

const NOTE = 0.19; // seconds per melody note
// prettier-ignore
const MELODY = [
  523.25, 659.25, 783.99, 659.25,  880.00, 783.99, 659.25, 523.25,
  587.33, 698.46, 880.00, 698.46,  783.99, 698.46, 587.33, 493.88,
  523.25, 659.25, 783.99, 1046.5,  987.77, 880.00, 783.99, 659.25,
  698.46, 880.00, 783.99, 587.33,  659.25, 0,      523.25, 0,
];
// One bass note per two melody notes.
// prettier-ignore
const BASS = [
  130.81, 196.00, 110.00, 164.81,  146.83, 220.00, 98.00, 196.00,
  130.81, 196.00, 110.00, 164.81,  87.31,  130.81, 130.81, 196.00,
];

function scheduleTheme(t0: number) {
  if (!rig) return;
  // Background tabs throttle timers; if we wake up past the loop boundary,
  // rebase rather than blasting a whole loop of notes at once.
  t0 = Math.max(t0, rig.ctx.currentTime + 0.05);
  for (const [i, freq] of MELODY.entries()) {
    if (freq > 0) blip(freq, freq, 0.16, "square", 0.22, t0 - rig.ctx.currentTime + i * NOTE, rig.music);
  }
  for (const [i, freq] of BASS.entries()) {
    blip(freq, freq, 0.3, "triangle", 0.25, t0 - rig.ctx.currentTime + i * NOTE * 2, rig.music);
  }
  const loopLength = MELODY.length * NOTE;
  rig.themeTimer = window.setTimeout(
    () => scheduleTheme(t0 + loopLength),
    (t0 + loopLength - rig.ctx.currentTime - 0.15) * 1000,
  );
}
