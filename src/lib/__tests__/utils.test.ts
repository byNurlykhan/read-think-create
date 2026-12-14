import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toCsv } from '../csv';
import { addDays, qyzylordaDateKey, startOfWeekKey } from '../date';
import { TypingTracker } from '../typing';

describe('TypingTracker', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T10:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('қалыпты перне басуларды күмәнді деп белгілемейді', () => {
    const tracker = new TypingTracker();
    for (let i = 0; i < 80; i += 1) {
      tracker.markKey();
      tracker.recordInput(i, i + 1);
      vi.advanceTimersByTime(400);
    }
    const stats = tracker.getStats('a'.repeat(80));
    expect(stats.suspicious).toBe(false);
    expect(stats.keystrokes).toBe(80);
    expect(stats.blockedPaste).toBe(0);
  });

  it('қою әрекетін тіркейді', () => {
    const tracker = new TypingTracker();
    tracker.markBlockedAttempt();
    const stats = tracker.getStats('мәтін');
    expect(stats.suspicious).toBe(true);
    expect(stats.blockedPaste).toBe(1);
    expect(stats.reason).toContain('Қою');
  });

  it('бір сәтте үлкен мәтін пайда болғанын тіркейді', () => {
    const tracker = new TypingTracker();
    tracker.recordInput(0, 120);
    const stats = tracker.getStats('x'.repeat(120));
    expect(stats.suspicious).toBe(true);
    expect(stats.maxInputDelta).toBe(120);
  });
});

describe('CSV', () => {
  it('қазақша әріптер мен нүктелі үтірді дұрыс қоршайды', () => {
    const csv = toCsv([
      ['Аты-жөні', 'Пікір'],
      ['Айша', 'Маған «Жұлдызды кітапхана»; ұнады'],
      ['Диана', 'Екі қатар\nмәтін "тырнақшамен"'],
    ]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Айша;"Маған «Жұлдызды кітапхана»; ұнады"');
    expect(csv).toContain('"Екі қатар\nмәтін ""тырнақшамен"""');
  });
});

describe('күн туралы көмекшілер', () => {
  it('аптаны дүйсенбіден бастайды', () => {
    expect(startOfWeekKey('2026-01-04')).toBe('2025-12-29');
    expect(startOfWeekKey('2026-01-05')).toBe('2026-01-05');
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01');
  });

  it('Қызылорда уақытын UTC-ден дұрыс ауыстырады', () => {
    expect(qyzylordaDateKey(new Date('2026-01-01T22:00:00.000Z'))).toBe('2026-01-02');
    expect(qyzylordaDateKey(new Date('2026-01-01T10:00:00.000Z'))).toBe('2026-01-01');
  });
});
