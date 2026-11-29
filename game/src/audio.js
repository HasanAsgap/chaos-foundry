// CHAOS FOUNDRY — Sfx: all sound is synthesized with WebAudio.
// No audio files, no network: booms are filtered noise, clangs are detuned
// metallic partials, splashes are high noise, clicks are short blips.
// Everything is guarded: with no user gesture the context stays suspended
// and every call becomes a silent no-op.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.lastBoom = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.35;
  }

  tone(freq, dur, type = 'sine', vol = 0.2, slide = 0) {
    if (this.muted || !this.ensure() || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + 0.02);
    } catch { /* audio is garnish, never fatal */ }
  }

  noise(dur, vol = 0.3, low = 400) {
    if (this.muted || !this.ensure() || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = low;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(t);
    } catch { /* no-op */ }
  }

  boom() {
    const now = performance.now();
    if (now - this.lastBoom < 90) return;
    this.lastBoom = now;
    this.noise(0.5, 0.5, 300);
    this.tone(70, 0.5, 'sine', 0.5, -40);
  }

  clang(vol = 0.15) {
    this.tone(1244, 0.18, 'square', vol * 0.4);
    this.tone(1866, 0.12, 'triangle', vol * 0.5);
  }

  splash() { this.noise(0.25, 0.12, 1200); }
  click() { this.tone(660, 0.05, 'square', 0.08); }
  pop() { this.tone(420, 0.08, 'sine', 0.12, 260); }

  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, 'triangle', 0.2), i * 110));
  }
}
