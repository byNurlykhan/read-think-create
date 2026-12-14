import { describe, expect, it } from 'vitest';
import { DEFAULT_AVATAR } from '../constants';
import {
  currentStreak,
  getRank,
  maxStreak,
  validateAvatar,
  xpForBook,
  xpForDailyPages,
  xpForReview,
} from '../progress';
import type { DailyLog } from '../types';

function log(date: string, pages = 20): DailyLog {
  return {
    id: date,
    classId: 'class',
    studentId: 'student',
    date,
    minutes: 20,
    pages,
    mood: 4,
    xpAwarded: xpForDailyPages(pages),
    updatedAt: `${date}T12:00:00.000Z`,
  };
}

describe('ұпай ережелері', () => {
  it('кітап ұпайын бет санына қарай есептейді және шектейді', () => {
    expect(xpForBook(1)).toBe(5);
    expect(xpForBook(100)).toBe(10);
    expect(xpForBook(5000)).toBe(20);
  });

  it('пікір ұпайын сөз санына қарай есептейді және шектейді', () => {
    expect(xpForReview('бір екі үш')).toBe(5);
    const words = (count: number) => Array.from({ length: count }, () => 'сөз').join(' ');
    expect(xpForReview(words(90))).toBe(8);
    expect(xpForReview(words(2000))).toBe(15);
  });

  it('күнделікті беттер үшін 1–10 ұпай береді', () => {
    expect(xpForDailyPages(0)).toBe(0);
    expect(xpForDailyPages(1)).toBe(1);
    expect(xpForDailyPages(19)).toBe(1);
    expect(xpForDailyPages(20)).toBe(2);
    expect(xpForDailyPages(5000)).toBe(10);
  });
});

describe('дәрежелер мен аватар', () => {
  it('дәреже шекараларын дұрыс анықтайды', () => {
    expect(getRank(0).current.title).toBe('Ұшқын');
    expect(getRank(49).current.title).toBe('Ұшқын');
    expect(getRank(50).current.title).toBe('Бала оқырман');
    expect(getRank(149).current.title).toBe('Бала оқырман');
    expect(getRank(150).current.title).toBe('Зерек оқырман');
    expect(getRank(350).current.title).toBe('Дана оқырман');
    expect(getRank(350).next).toBeNull();
  });

  it('жабық аватар элементін қабылдамайды', () => {
    expect(validateAvatar(DEFAULT_AVATAR, 0)).toBeNull();
    expect(
      validateAvatar({ ...DEFAULT_AVATAR, hat: 'hat-3' }, 100),
    ).toContain('ашылмаған');
    expect(validateAvatar({ ...DEFAULT_AVATAR, hat: 'hat-3' }, 180)).toBeNull();
  });
});

describe('оқу тізбегі', () => {
  it('бүгінгі және кешегі тізбекті санайды', () => {
    const logs = [
      log('2026-01-01'),
      log('2026-01-02'),
      log('2026-01-03'),
      log('2026-01-04'),
    ];
    expect(currentStreak(logs, '2026-01-04')).toBe(4);
    expect(currentStreak(logs, '2026-01-05')).toBe(4);
    expect(currentStreak(logs, '2026-01-06')).toBe(0);
  });

  it('ең ұзақ тізбекті табады', () => {
    const logs = [
      log('2026-01-01'),
      log('2026-01-02'),
      log('2026-01-05'),
      log('2026-01-06'),
      log('2026-01-07'),
    ];
    expect(maxStreak(logs)).toBe(3);
  });

  it('оқуы жоқ күнді тізбекке есептемейді', () => {
    const logs = [log('2026-01-01', 0), log('2026-01-02', 0)];
    logs[0].minutes = 0;
    logs[1].minutes = 0;
    expect(currentStreak(logs, '2026-01-02')).toBe(0);
    expect(maxStreak(logs)).toBe(0);
  });
});
