/** Original square-wave beeps (no sampled or copied sounds). */
export class Sound {
  muted = false;
  private ac: AudioContext | null = null;
  private ctx(): AudioContext | null {
    if (this.muted) return null;
    try { this.ac ??= new AudioContext(); if (this.ac.state === 'suspended') void this.ac.resume(); } catch { return null; }
    return this.ac;
  }
  beep(freq = 880, dur = 0.07, at = 0): void {
    const ac = this.ctx(); if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = freq;
    g.gain.value = 0.04; o.connect(g); g.connect(ac.destination);
    const t = ac.currentTime + at; o.start(t); g.gain.setValueAtTime(0.04, t + dur - 0.01); g.gain.linearRampToValueAtTime(0, t + dur); o.stop(t + dur + 0.01);
  }
  attention(): void { this.beep(1320, 0.08); this.beep(1320, 0.08, 0.16); }
  press(): void { this.beep(660, 0.04); }
  ok(): void { this.beep(880, 0.06); this.beep(1175, 0.08, 0.08); }
  no(): void { this.beep(200, 0.15); }
  evolve(): void { [523, 659, 784, 1047].forEach((f, i) => this.beep(f, 0.12, i * 0.12)); }
}
