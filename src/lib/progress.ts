import {
  AVATAR_CATEGORIES,
  AVATAR_ITEMS,
  BOOK_POINTS,
  MEDAL_DEFS,
  RANKS,
  emptyReactions,
  genreLabel,
  type MedalId,
  type Rank,
} from './constants';
import { addDays, localDateKey } from './date';
import type {
  AvatarCategory,
  AvatarConfig,
  Book,
  DailyLog,
  MediaItem,
  ReadingEntry,
  ReadingStatus,
  StudentSnapshot,
} from './types';

export function xpForBook(pages: number): number {
  return (
    BOOK_POINTS.bookFlat +
    Math.min(BOOK_POINTS.bookMaxBonus, Math.floor(Math.max(1, pages) / BOOK_POINTS.bookPageStep))
  );
}

export function xpForReview(body: string): number {
  const words = countWords(body);
  return (
    BOOK_POINTS.reviewFlat +
    Math.min(BOOK_POINTS.reviewMaxBonus, Math.floor(words / BOOK_POINTS.reviewWordStep))
  );
}

export function xpForDailyPages(pages: number): number {
  if (pages <= 0) return 0;
  return Math.min(BOOK_POINTS.dailyMax, Math.max(1, Math.floor(pages / 10)));
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function getRank(xp: number): {
  current: Rank;
  next: Rank | null;
  progressPercent: number;
  xpToNext: number;
} {
  let current: Rank = RANKS[0];
  for (const rank of RANKS) {
    if (xp >= rank.minXp) current = rank;
  }
  const currentIndex = RANKS.findIndex((rank) => rank.id === current.id);
  const next = RANKS[currentIndex + 1] ?? null;
  const progressPercent = next
    ? Math.min(100, Math.max(0, ((xp - current.minXp) / (next.minXp - current.minXp)) * 100))
    : 100;
  return {
    current,
    next,
    progressPercent,
    xpToNext: next ? Math.max(0, next.minXp - xp) : 0,
  };
}

export function unlockedAvatarItems(xp: number): Record<AvatarCategory, string[]> {
  const result = {} as Record<AvatarCategory, string[]>;
  for (const category of AVATAR_CATEGORIES) {
    result[category.id] = AVATAR_ITEMS[category.id]
      .filter((item) => item.unlockXp <= xp)
      .map((item) => item.id);
  }
  return result;
}

export function validateAvatar(avatar: AvatarConfig, xp: number): string | null {
  for (const category of AVATAR_CATEGORIES) {
    const item = AVATAR_ITEMS[category.id].find((entry) => entry.id === avatar[category.id]);
    if (!item) return 'Аватар элементі табылмады.';
    if (item.unlockXp > xp) {
      return `«${item.label}» элементі әлі ашылмаған. Ол үшін ${item.unlockXp} ұпай қажет.`;
    }
  }
  return null;
}

export function readingDates(logs: DailyLog[]): Set<string> {
  return new Set(logs.filter((log) => log.minutes > 0 || log.pages > 0).map((log) => log.date));
}

export function currentStreak(logs: DailyLog[], today = localDateKey()): number {
  const dates = readingDates(logs);
  let cursor = dates.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (dates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function maxStreak(logs: DailyLog[]): number {
  const sorted = [...readingDates(logs)].sort();
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const date of sorted) {
    run = previous && addDays(previous, 1) === date ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  }
  return best;
}

export function completedEbooks(books: Book[], progress: StudentSnapshot['progress']): Book[] {
  return books.filter((book) =>
    progress.some((item) => item.bookId === book.id && item.completedAt !== null),
  );
}

export interface CompletedBookFacts {
  title: string;
  author: string;
  genre: string;
  source: 'print' | 'ebook';
}

export function completedBooks(snapshot: StudentSnapshot): CompletedBookFacts[] {
  const print = snapshot.readingEntries
    .filter((entry) => entry.status === 'approved')
    .map((entry) => ({
      title: entry.title,
      author: entry.author,
      genre: entry.genre,
      source: 'print' as const,
    }));
  const ebooks = completedEbooks(snapshot.books, snapshot.progress).map((book) => ({
    title: book.title,
    author: book.author,
    genre: book.genre,
    source: 'ebook' as const,
  }));
  return [...print, ...ebooks];
}

export interface AchievementFacts {
  maxStreak: number;
  approvedReviews: number;
  approvedMedia: number;
  completedFairyTales: number;
  completedPoems: number;
  approvedArticles: number;
}

export function getAchievementFacts(snapshot: StudentSnapshot): AchievementFacts {
  const books = completedBooks(snapshot);
  return {
    maxStreak: maxStreak(snapshot.dailyLogs),
    approvedReviews: snapshot.reviews.filter(
      (review) => review.studentId === snapshot.student.id && review.status === 'approved',
    ).length,
    approvedMedia: snapshot.media.filter(
      (item) => item.studentId === snapshot.student.id && item.status === 'approved',
    ).length,
    completedFairyTales: books.filter((book) => book.genre === 'fairy').length,
    completedPoems: books.filter((book) => book.genre === 'poem').length,
    approvedArticles: snapshot.articles.filter((article) => article.status === 'approved').length,
  };
}

export function medalValue(facts: AchievementFacts, id: MedalId): number {
  switch (id) {
    case 'streak7':
      return facts.maxStreak;
    case 'firstReview':
      return facts.approvedReviews;
    case 'firstDrawing':
      return facts.approvedMedia;
    case 'fairyComplete':
      return facts.completedFairyTales;
    case 'poemRead':
      return facts.completedPoems;
  }
}

export function medalStatus(snapshot: StudentSnapshot): {
  id: MedalId;
  title: string;
  emoji: string;
  description: string;
  target: number;
  unit: string;
  value: number;
  unlocked: boolean;
}[] {
  const facts = getAchievementFacts(snapshot);
  return MEDAL_DEFS.map((medal) => {
    const value = medalValue(facts, medal.id);
    return {
      id: medal.id,
      title: medal.title,
      emoji: medal.emoji,
      description: medal.description,
      target: medal.target,
      unit: medal.unit,
      value,
      unlocked: value >= medal.target,
    };
  });
}

export function unlockedMedalIds(snapshot: StudentSnapshot): MedalId[] {
  return medalStatus(snapshot)
    .filter((medal) => medal.unlocked)
    .map((medal) => medal.id);
}

export function approvedByStudent<T extends { studentId: string; status: ReadingStatus }>(
  items: T[],
  studentId: string,
): T[] {
  return items.filter((item) => item.studentId === studentId && item.status === 'approved');
}

export function buildReactions(
  reactions: { reviewId: string; studentId: string; kind: string }[],
  reviewId: string,
): Record<'like' | 'think' | 'want_read', string[]> {
  const result = emptyReactions();
  for (const reaction of reactions) {
    if (reaction.reviewId !== reviewId) continue;
    if (reaction.kind === 'like' || reaction.kind === 'think' || reaction.kind === 'want_read') {
      result[reaction.kind].push(reaction.studentId);
    }
  }
  return result;
}

export function isActiveRecently(dateKeys: string[], isoDates: string[], today = localDateKey()): boolean {
  const threshold = addDays(today, -6);
  if (dateKeys.some((date) => date >= threshold)) return true;
  return isoDates.some((iso) => localDateKey(new Date(iso)) >= threshold);
}

export function sampleBookGenre(book: Book): string {
  return genreLabel(book.genre);
}

export function entryGenreLabel(entry: ReadingEntry): string {
  return genreLabel(entry.genre);
}

export function mediaByStatus(media: MediaItem[], status: ReadingStatus): MediaItem[] {
  return media.filter((item) => item.status === status);
}

export function displayStudentName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || fullName;
}
