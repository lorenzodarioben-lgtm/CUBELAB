import { read } from './storage';
let ctx: AudioContext | undefined;
export function unlock() {
  if (!read().settings.sound || !window.AudioContext) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    return;
  }
}
export function tone(frequency: number, announcement = '') {
  const p = read().settings;
  if (!p.sound || !p.volume || (announcement && !p.alerts)) return;
  if (announcement && p.voice && window.speechSynthesis) {
    const voice = new SpeechSynthesisUtterance(announcement);
    voice.volume = p.volume / 100;
    speechSynthesis.speak(voice);
  } else if (ctx?.state === 'running') {
    const gain = ctx.createGain(),
      o = ctx.createOscillator(),
      t = ctx.currentTime;
    gain.gain.setValueAtTime((0.13 * p.volume) / 100, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (announcement ? 0.38 : 0.13));
    o.frequency.value = frequency;
    o.connect(gain).connect(ctx.destination);
    o.start();
    o.stop(t + 0.4);
  }
}
export function quiet() {
  if (ctx) void ctx.close();
  ctx = undefined;
}
