import type { TypingStats } from './types';
import { countWords } from './progress';

/**
 * Жазба еркіндігін емес, академиялық адалдықты қорғауға арналған жеңіл трекер.
 * Қою/сүйреу тежелген сайын және бір input-та 80+ таңба пайда болғанда белгі қояды.
 */
export class TypingTracker {
  private startedAt: number | null = null;
  private keystrokes = 0;
  private blockedPaste = 0;
  private maxInputDelta = 0;

  markKey(): void {
    if (this.startedAt === null) this.startedAt = Date.now();
    this.keystrokes += 1;
  }

  markBlockedAttempt(): void {
    if (this.startedAt === null) this.startedAt = Date.now();
    this.blockedPaste += 1;
  }

  recordInput(previousLength: number, nextLength: number): void {
    if (this.startedAt === null) this.startedAt = Date.now();
    const delta = nextLength - previousLength;
    if (delta > this.maxInputDelta) this.maxInputDelta = delta;
  }

  getStats(value: string): TypingStats {
    const durationMs = this.startedAt === null ? 0 : Math.max(0, Date.now() - this.startedAt);
    const words = countWords(value);
    const wpm = durationMs > 0 ? Math.round(words / (durationMs / 60000)) : 0;
    let reason: string | undefined;
    if (this.blockedPaste > 0) {
      reason = 'Қою немесе сүйреп әкелу әрекеті тіркелді';
    } else if (this.maxInputDelta >= 80) {
      reason = 'Бір сәтте үлкен мәтін пайда болды';
    } else if (
      this.keystrokes > 0 &&
      value.trim().length >= 120 &&
      durationMs > 0 &&
      durationMs < 45000 &&
      value.length / this.keystrokes > 6
    ) {
      reason = 'Өте жылдам енгізу тіркелді';
    }
    return {
      keystrokes: this.keystrokes,
      durationMs,
      wpm,
      blockedPaste: this.blockedPaste,
      maxInputDelta: this.maxInputDelta,
      suspicious: Boolean(reason),
      ...(reason ? { reason } : {}),
    };
  }
}
