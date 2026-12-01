// Mossbank Garden — tiny synthesized sounds, made with WebAudio at play
// time. No sound files, no network: a pluck for planting, a shimmer for
// watering, a chord for harvest, a low note for a new day.

let context = null;
let unlocked = false;

export function unlockAudio() {
  try {
    if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
    if (context.state === 'suspended') void context.resume();
    unlocked = true;
  } catch {
    unlocked = false;
  }
}

function tone(freq, at, dur, type, gain) {
  if (!context || !unlocked) return;
  const osc = context.createOscillator();
  const amp = context.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(0.0001, context.currentTime + at);
  amp.gain.exponentialRampToValueAtTime(gain, context.currentTime + at + 0.02);
  amp.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + at + dur);
  osc.connect(amp);
  amp.connect(context.destination);
  osc.start(context.currentTime + at);
  osc.stop(context.currentTime + at + dur + 0.05);
}

export function playSound(name) {
  if (!context || !unlocked) return;
  if (name === 'plant') {
    tone(520, 0, 0.12, 'triangle', 0.12);
    tone(780, 0.06, 0.14, 'triangle', 0.08);
  } else if (name === 'water') {
    tone(880, 0, 0.1, 'sine', 0.07);
    tone(660, 0.07, 0.12, 'sine', 0.07);
    tone(440, 0.14, 0.16, 'sine', 0.06);
  } else if (name === 'harvest') {
    tone(523, 0, 0.14, 'triangle', 0.12);
    tone(659, 0.08, 0.14, 'triangle', 0.12);
    tone(784, 0.16, 0.22, 'triangle', 0.12);
  } else if (name === 'buy') {
    tone(980, 0, 0.1, 'square', 0.05);
  } else if (name === 'weed') {
    tone(220, 0, 0.1, 'sawtooth', 0.05);
    tone(180, 0.08, 0.12, 'sawtooth', 0.04);
  } else if (name === 'refill') {
    tone(330, 0, 0.12, 'sine', 0.08);
    tone(495, 0.1, 0.16, 'sine', 0.08);
  } else if (name === 'day') {
    tone(392, 0, 0.2, 'triangle', 0.1);
    tone(523, 0.12, 0.28, 'triangle', 0.1);
  }
}
