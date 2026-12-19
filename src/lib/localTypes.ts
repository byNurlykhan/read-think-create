import type {
  Article,
  Book,
  BookProgress,
  ClassInfo,
  DailyLog,
  Habit,
  HabitCheck,
  MediaItem,
  ReactionKind,
  ReadingEntry,
  ReadingNote,
  Quiz,
  QuizAttempt,
  Review,
  StudentProfile,
  WeeklyResponse,
  WeeklyTask,
} from './types';

export interface LocalTeacher {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
}

export interface LocalClass extends ClassInfo {
  codeHash: string;
  codeSalt: string;
}

export type LocalReview = Omit<Review, 'reactions'>;
export type LocalMedia = Omit<MediaItem, 'imageUrl'>;

export interface LocalReaction {
  reviewId: string;
  studentId: string;
  kind: ReactionKind;
  createdAt: string;
}

export interface LocalState {
  version: 2;
  teachers: LocalTeacher[];
  classes: LocalClass[];
  students: StudentProfile[];
  books: Book[];
  readingEntries: ReadingEntry[];
  reviews: LocalReview[];
  reviewReactions: LocalReaction[];
  media: LocalMedia[];
  dailyLogs: DailyLog[];
  habits: Habit[];
  habitChecks: HabitCheck[];
  weeklyTasks: WeeklyTask[];
  weeklyResponses: WeeklyResponse[];
  articles: Article[];
  progress: BookProgress[];
  notes?: ReadingNote[];
  quizzes?: Quiz[];
  quizAttempts?: QuizAttempt[];
  pins?: Record<string, string>;
}

export interface LocalSession {
  role: 'teacher' | 'student';
  teacherId?: string;
  studentId?: string;
  classId?: string;
}
