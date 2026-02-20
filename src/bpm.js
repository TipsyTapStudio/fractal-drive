/**
 * BeatClock – BPM同期クロック + エンベロープ生成
 *
 * エンベロープ形式（PRD A-2）:
 *   ビートの瞬間にズドンとズームイン → 次のビートに向けてじわじわ戻る
 *   exp(-phase * decay) で鼓動・慣性のある動きを表現
 */
export class BeatClock {
  constructor(bpm = 128) {
    this.bpm = bpm;
    this.startTime = performance.now() / 1000;

    // Envelope shape: higher decay = sharper attack, faster return
    this.decay = 8.0;

    // Tap tempo state
    this._tapTimes = [];
    this._tapWindow = 2000; // Discard taps older than 2s
  }

  /** Beat period in seconds */
  get beatPeriod() {
    return 60 / this.bpm;
  }

  /**
   * Get current envelope value (0–1).
   *  1 = on the beat (attack), decays toward 0 before next beat.
   */
  getEnvelope(time) {
    const elapsed = time - this.startTime;
    const phase = ((elapsed % this.beatPeriod) + this.beatPeriod) % this.beatPeriod;
    const normalizedPhase = phase / this.beatPeriod; // 0–1
    return Math.exp(-normalizedPhase * this.decay);
  }

  /**
   * Get current beat count (for future use: subdivision, bar tracking)
   */
  getBeatCount(time) {
    const elapsed = time - this.startTime;
    return Math.floor(elapsed / this.beatPeriod);
  }

  /** Set BPM (clamped 20–300) */
  setBPM(bpm) {
    this.bpm = Math.max(20, Math.min(300, bpm));
  }

  /** Nudge BPM by delta */
  nudgeBPM(delta) {
    this.setBPM(this.bpm + delta);
  }

  /**
   * Tap tempo: call on each tap.
   * Calculates BPM from intervals between recent taps.
   */
  tap() {
    const now = performance.now();

    // Discard old taps
    this._tapTimes = this._tapTimes.filter((t) => now - t < this._tapWindow);
    this._tapTimes.push(now);

    if (this._tapTimes.length >= 2) {
      // Average interval between consecutive taps
      let totalInterval = 0;
      for (let i = 1; i < this._tapTimes.length; i++) {
        totalInterval += this._tapTimes[i] - this._tapTimes[i - 1];
      }
      const avgInterval = totalInterval / (this._tapTimes.length - 1);
      const tappedBPM = 60000 / avgInterval;

      this.setBPM(Math.round(tappedBPM));

      // Reset phase to align beat with this tap
      this.startTime = now / 1000;
    }
  }
}
