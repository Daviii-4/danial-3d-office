// ============================================================
// DANIAL 3D AI Office — Efek suara halus (Web Audio API)
// ============================================================

let audioCtx = null;
let masterGain = null;
let enabled = false;

function ensureContext() {
  if (audioCtx) return audioCtx;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  try {
    audioCtx = new Ctor();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.16;
    masterGain.connect(audioCtx.destination);
  } catch (err) {
    console.warn('Web Audio tidak tersedia:', err);
    audioCtx = null;
    masterGain = null;
  }
  return audioCtx;
}

function tone({ freq, start = 0, dur = 0.12, type = 'sine', gain = 0.4, slideTo = 0 }) {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx || !masterGain) return;
  try {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t0 = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env);
    env.connect(masterGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.04);
  } catch {
    // abaikan kegagalan audio agar tidak mengganggu aplikasi
  }
}

export function initAudio(enabledDefault = false) {
  enabled = Boolean(enabledDefault);
  return enabled;
}

export function setAudioEnabled(value) {
  enabled = Boolean(value);
  if (enabled) {
    const ctx = ensureContext();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }
  return enabled;
}

export function isAudioEnabled() {
  return enabled;
}

export function playSound(type = 'click') {
  if (!enabled) return;
  switch (type) {
    case 'click':
      tone({ freq: 540, dur: 0.06, type: 'sine', gain: 0.22 });
      break;
    case 'open':
      tone({ freq: 440, dur: 0.08, type: 'sine', gain: 0.22 });
      tone({ freq: 660, start: 0.05, dur: 0.1, type: 'sine', gain: 0.2 });
      break;
    case 'message':
      tone({ freq: 660, dur: 0.12, type: 'triangle', gain: 0.34 });
      tone({ freq: 880, start: 0.07, dur: 0.14, type: 'triangle', gain: 0.26 });
      break;
    case 'success':
      tone({ freq: 523.25, dur: 0.16, gain: 0.32 });
      tone({ freq: 659.25, start: 0.1, dur: 0.16, gain: 0.32 });
      tone({ freq: 783.99, start: 0.2, dur: 0.3, gain: 0.36 });
      break;
    case 'error':
      tone({ freq: 240, dur: 0.24, type: 'sawtooth', gain: 0.2, slideTo: 130 });
      break;
    default:
      tone({ freq: 500, dur: 0.07, gain: 0.24 });
  }
}
