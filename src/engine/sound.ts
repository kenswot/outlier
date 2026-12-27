/**
 * Lightweight Web Audio synthesizer for tactile, offline-safe puzzle feedback.
 * Zero external audio asset dependencies.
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
    this.playTone(320, 0.055, 'triangle', 0.06);
  }

  playCorrect(enabled: boolean): void {
    if (!enabled) return;
    this.playTone(523.25, 0.14, 'sine', 0.09, 0); // C5
    this.playTone(659.25, 0.22, 'sine', 0.1, 0.08); // E5
  }

  playIncorrect(enabled: boolean): void {
    if (!enabled) return;
    this.playTone(210, 0.13, 'triangle', 0.08, 0);
    this.playTone(175, 0.18, 'triangle', 0.07, 0.09);
  }

  playComplete(enabled: boolean): void {
    if (!enabled) return;
    this.playTone(523.25, 0.14, 'sine', 0.08, 0);
    this.playTone(659.25, 0.14, 'sine', 0.08, 0.09);
    this.playTone(783.99, 0.28, 'sine', 0.1, 0.18);
  }
}

export const soundEngine = new SoundEngine();
