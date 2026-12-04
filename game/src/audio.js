// Synthesized WebAudio only: no audio files, no network. Every sound is a short
// oscillator envelope built here, so the game stays a static offline bundle.
export function createAudio() {
  return { ctx: null, muted: false, hum: null, humGain: null };
}

function ensureCtx(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio.ctx = new AC();
    return audio.ctx;
  } catch {
    return null;
  }
}

function blip(audio, freq, dur, type, vol, slideTo) {
  if (audio.muted) return;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

export function playScanPing(audio) { blip(audio, 880, 0.18, 'sine', 0.12, 1320); }
export function playChartChime(audio) {
  blip(audio, 660, 0.22, 'sine', 0.14);
  setTimeout(() => blip(audio, 990, 0.3, 'sine', 0.12), 90);
}
// Contract completion: three-note ascending triangle chime, distinct from
// the two-note chart chime so a bonus reads differently from a scan.
export function playContractChime(audio) {
  blip(audio, 784, 0.2, 'triangle', 0.14);
  setTimeout(() => blip(audio, 1046, 0.22, 'triangle', 0.12), 90);
  setTimeout(() => blip(audio, 1318, 0.3, 'triangle', 0.12), 180);
}
export function playDockChime(audio) {
  blip(audio, 523, 0.2, 'triangle', 0.14);
  setTimeout(() => blip(audio, 784, 0.34, 'triangle', 0.12), 110);
}
export function playFlareAlarm(audio) { blip(audio, 220, 0.5, 'sawtooth', 0.08, 160); }
export function playHitThud(audio) { blip(audio, 90, 0.25, 'square', 0.16, 55); }
export function playHarvest(audio) { blip(audio, 440, 0.15, 'sine', 0.1, 660); }
export function playJump(audio) { blip(audio, 300, 0.4, 'sine', 0.12, 1200); }
export function playClick(audio) { blip(audio, 1200, 0.06, 'sine', 0.08); }

export function startThrustHum(audio) {
  if (audio.muted || audio.hum) return;
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.value = 55;
  gain.gain.value = 0.035;
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  audio.hum = osc;
  audio.humGain = gain;
}

export function stopThrustHum(audio) {
  if (!audio.hum) return;
  try { audio.hum.stop(); } catch { /* already stopped */ }
  audio.hum = null;
  audio.humGain = null;
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (muted) stopThrustHum(audio);
}
