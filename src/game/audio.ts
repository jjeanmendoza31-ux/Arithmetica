// Lightweight synthesized Web Audio API feedback for tactile RPG feel

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'triangle',
  volume = 0.08,
  delay = 0,
  endFreq?: number
) {
  const ac = getCtx();
  if (!ac) return;
  const now = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const sfx = {
  click(enabled: boolean) {
    if (!enabled) return;
    playTone(520, 0.06, 'sine', 0.045, 0, 680);
  },
  step(enabled: boolean) {
    if (!enabled) return;
    playTone(170, 0.05, 'triangle', 0.025, 0, 120);
  },
  hit(enabled: boolean) {
    if (!enabled) return;
    playTone(320, 0.12, 'sawtooth', 0.055, 0, 110);
    playTone(523.25, 0.16, 'triangle', 0.06, 0.02);
  },
  crit(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.18, 'triangle', 0.08, 0);
    playTone(659.25, 0.18, 'triangle', 0.08, 0.05);
    playTone(783.99, 0.25, 'sine', 0.09, 0.1);
  },
  vedic(enabled: boolean) {
    if (!enabled) return;
    const notes = [392, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((n, i) => playTone(n, 0.34, 'triangle', 0.08, i * 0.06));
  },
  wrong(enabled: boolean) {
    if (!enabled) return;
    playTone(185, 0.22, 'sawtooth', 0.06, 0, 115);
    playTone(146, 0.26, 'triangle', 0.05, 0.08, 95);
  },
  heal(enabled: boolean) {
    if (!enabled) return;
    playTone(440, 0.16, 'sine', 0.065, 0);
    playTone(554.37, 0.18, 'sine', 0.065, 0.07);
    playTone(659.25, 0.24, 'sine', 0.07, 0.14);
  },
  victory(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.18, 'triangle', 0.08, 0);
    playTone(659.25, 0.18, 'triangle', 0.08, 0.1);
    playTone(783.99, 0.22, 'triangle', 0.08, 0.2);
    playTone(1046.5, 0.45, 'sine', 0.09, 0.32);
  },
  levelUp(enabled: boolean) {
    if (!enabled) return;
    const chord = [440, 554.37, 659.25, 880, 1108.73];
    chord.forEach((n, i) => playTone(n, 0.38, 'triangle', 0.075, i * 0.08));
  },
};
