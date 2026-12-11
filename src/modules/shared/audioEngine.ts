/**
 * Optional, zero-dependency procedural Web Audio synthesizer for Inside the Transformer.
 * - Strictly optional & silent when muted or in SSR / non-browser environments.
 * - Audio is NEVER required to understand any lesson or mathematical computation.
 * - Zero external MP3/WAV file dependencies (zero 404 risk).
 */

export type LabSoundEffect =
  | "select"
  | "pulse"
  | "challenge_pass"
  | "mission_complete"
  | "achievement"
  | "soft_nudge";

class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = false;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    startOffsetSec = 0,
    type: OscillatorType = "sine",
    gainPeak = 0.055
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime + startOffsetSec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // Never throw if audio hardware or autoplay policies restrict playback
    }
  }

  public play(effect: LabSoundEffect): void {
    if (!this.enabled) return;

    switch (effect) {
      case "select":
        this.playTone(523.25, 0.08, 0, "sine", 0.04); // C5 crisp tap
        break;
      case "pulse":
        this.playTone(392.0, 0.09, 0, "triangle", 0.035); // G4
        this.playTone(587.33, 0.11, 0.05, "sine", 0.035); // D5
        break;
      case "soft_nudge":
        this.playTone(293.66, 0.12, 0, "triangle", 0.035); // D4 gentle non-punitive cue
        break;
      case "challenge_pass":
        this.playTone(523.25, 0.12, 0, "sine", 0.05); // C5
        this.playTone(659.25, 0.16, 0.08, "sine", 0.055); // E5
        this.playTone(783.99, 0.22, 0.16, "sine", 0.05); // G5
        break;
      case "mission_complete":
        this.playTone(440.0, 0.14, 0, "sine", 0.05); // A4
        this.playTone(554.37, 0.15, 0.09, "sine", 0.05); // C#5
        this.playTone(659.25, 0.18, 0.18, "sine", 0.055); // E5
        this.playTone(880.0, 0.28, 0.27, "sine", 0.05); // A5
        break;
      case "achievement":
        this.playTone(587.33, 0.12, 0, "triangle", 0.045); // D5
        this.playTone(739.99, 0.14, 0.08, "sine", 0.05); // F#5
        this.playTone(880.0, 0.18, 0.16, "sine", 0.055); // A5
        this.playTone(1174.66, 0.32, 0.24, "sine", 0.05); // D6
        break;
    }
  }
}

export const labAudio = new ProceduralAudioEngine();
