/**
 * Offline-capable Web Audio synthesizer for tactile puzzle & celebration cues.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  playTap(enabled: boolean): void {
    if (!enabled) return;
    this.playTone(320, 0.05, 'triangle', 0.055);
  }

  playCorrect(enabled: boolean): void {
    if (!enabled) return;
    this.playTone(523.25, 0.13, 'sine', 0.085, 0); // C5
    this.playTone(659.25, 0.2, 'sine', 0.095, 0.075); // E5
  }

  playIncorrect(enabled: boolean): void {
    if (!enabled) return;
    this.playTone(210, 0.12, 'triangle', 0.075, 0);
    this.playTone(175, 0.16, 'triangle', 0.065, 0.085);
  }

  playComplete(enabled: boolean): void {
    if (!enabled) return;
    this.playTone(523.25, 0.14, 'sine', 0.08, 0); // C5
    this.playTone(659.25, 0.14, 'sine', 0.08, 0.09); // E5
    this.playTone(783.99, 0.22, 'sine', 0.095, 0.18); // G5
    this.playTone(1046.5, 0.34, 'sine', 0.095, 0.28); // C6
  }

  playUnlock(enabled: boolean): void {
    if (!enabled) return;
    this.playTone(440, 0.12, 'sine', 0.07, 0);
    this.playTone(587.33, 0.16, 'sine', 0.08, 0.08);
    this.playTone(880, 0.28, 'sine', 0.09, 0.17);
  }

  playTick(enabled: boolean): void {
    if (!enabled) return;
    this.playTone(740, 0.035, 'triangle', 0.04);
  }
}

export const soundEngine = new SoundEngine();
