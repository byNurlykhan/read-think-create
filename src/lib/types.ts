export type GenreId =
  | 'fairy'
  | 'poem'
  | 'story'
  | 'adventure'
  | 'science'
  | 'history'
  | 'other';

export type ReadingStatus = 'pending' | 'approved' | 'rejected';
export type ReactionKind = 'like' | 'think' | 'want_read';

export type AvatarCategory = 'hair' | 'eyes' | 'clothes' | 'hat' | 'accessory';

export interface AvatarConfig {
  hair: string;
  eyes: string;
  clothes: string;
  hat: string;
  accessory: string;
}

export interface TypingStats {
  keystrokes: number;
  durationMs: number;
  wpm: number;
  blockedPaste: number;
  maxInputDelta: number;
  suspicious: boolean;
  reason?: string;
}

export interface ClassInfo {
  id: string;
  name: string;
  teacherId: string;
  goalBooks: number;
  leafCount: number;
  createdAt: string;
}

export interface StudentProfile {
  id: string;
  classId: string;
  fullName: string;
  avatar: AvatarConfig;
  xp: number;
  blocked: boolean;
  createdAt: string;
  lastLoginAt?: string | null;
}

export interface Classmate {
  id: string;
  fullName: string;
  avatar: AvatarConfig;
  xp: number;
}

export interface Book {
  id: string;
  classId: string;
  title: string;
  author: string;
  pages: number;
  genre: GenreId;
  description: string;
  coverColor: string;
  /** Supabase Storage жолы немесе локальды IndexedDB кілті. */
  epubPath: string | null;
  /** Бірге жеткізілетін үлгі кітап үшін: builtin:<файл атауы>. */
  staticUrl: string | null;
  createdAt: string;
}

export interface ReadingAnswers {
  hero: string;
  favoriteMoment: string;
  wouldDo: string;
}

export interface ReadingEntry {
  id: string;
  classId: string;
  studentId: string;
  title: string;
  author: string;
  pages: number;
  genre: GenreId;
  answers: ReadingAnswers;
  status: ReadingStatus;
  xpAwarded: number;
  createdAt: string;
  reviewedAt: string | null;
}

export interface Review {
  id: string;
  classId: string;
  studentId: string;
  bookId: string | null;
  bookTitle: string;
  title: string;
  body: string;
  status: ReadingStatus;
  typingStats: TypingStats | null;
  xpAwarded: number;
  createdAt: string;
  reviewedAt: string | null;
  reactions: Record<ReactionKind, string[]>;
}

export type MediaKind = 'image' | 'audio';

export interface MediaItem {
  id: string;
  classId: string;
  studentId: string;
  /** image: сурет, audio: «Кітап дауысы» жазбасы. */
  kind: MediaKind;
  caption: string;
  storagePath: string | null;
  imageUrl: string;
  status: ReadingStatus;
  warningAck: boolean;
  xpAwarded: number;
  createdAt: string;
  reviewedAt: string | null;
}

export interface DailyLog {
  id: string;
  classId: string;
  studentId: string;
  date: string;
  minutes: number;
  pages: number;
  mood: number | null;
  xpAwarded: number;
  updatedAt: string;
}

export interface Habit {
  id: string;
  classId: string;
  studentId: string;
  title: string;
  createdAt: string;
}

export interface HabitCheck {
  habitId: string;
  studentId: string;
  date: string;
  createdAt: string;
}

export interface WeeklyTask {
  id: string;
  classId: string;
  weekStart: string;
  prompt: string;
  createdAt: string;
}

export interface WeeklyResponse {
  id: string;
  classId: string;
  studentId: string;
  weekStart: string;
  prompt: string;
  body: string;
  xpAwarded: number;
  createdAt: string;
}

export interface Article {
  id: string;
  classId: string;
  studentId: string;
  bookId: string | null;
  title: string;
  body: string;
  status: ReadingStatus;
  createdAt: string;
  reviewedAt: string | null;
  submittedToUlanAt: string | null;
}

export interface Bookmark {
  cfi: string;
  label: string;
  percent: number;
  createdAt: string;
}

export interface BookProgress {
  studentId: string;
  bookId: string;
  percent: number;
  cfi: string | null;
  bookmarks: Bookmark[];
  updatedAt: string;
  completedAt: string | null;
}

export type NoteKind =
  | 'insight'
  | 'word'
  | 'quote'
  | 'question'
  | 'letter'
  | 'ending'
  | 'summary';

export interface ReadingNote {
  id: string;
  classId: string;
  studentId: string;
  kind: NoteKind;
  bookTitle: string;
  body: string;
  createdAt: string;
}

export interface NewNoteInput {
  kind: NoteKind;
  bookTitle: string;
  body: string;
}

export interface QuizQuestion {
  text: string;
  options: string[];
  /** Тек мұғалімге көрінеді. Оқушыда бұл өріс болмайды. */
  correct?: number;
}

export interface Quiz {
  id: string;
  classId: string;
  title: string;
  bookTitle: string;
  questions: QuizQuestion[];
  createdAt: string;
  updatedAt: string;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  classId: string;
  studentId: string;
  answers: number[];
  score: number;
  total: number;
  xpAwarded: number;
  createdAt: string;
}

export interface SaveQuizInput {
  id?: string;
  classId: string;
  title: string;
  bookTitle: string;
  questions: QuizQuestion[];
}

export interface QuizResult {
  score: number;
  total: number;
  xp: number;
}

export interface AdminTeacher {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  lastSignInAt: string | null;
  blocked: boolean;
  classCount: number;
  studentCount: number;
}

export interface AdminOverview {
  signupOpen: boolean;
  totals: {
    teachers: number;
    classes: number;
    students: number;
    readingEntries: number;
    reviews: number;
    notes: number;
    finishedBooks: number;
  };
  teachers: AdminTeacher[];
}

export interface LoginStudentOption {
  id: string;
  fullName: string;
  blocked: boolean;
}

export interface LoginClassOption {
  id: string;
  name: string;
  students: LoginStudentOption[];
}

export interface StudentSnapshot {
  student: StudentProfile;
  classInfo: ClassInfo;
  classmates: Classmate[];
  books: Book[];
  readingEntries: ReadingEntry[];
  /** Сыныптың бекітілген пікірлері + өзінің барлық пікірлері. */
  reviews: Review[];
  /** Сыныптың бекітілген суреттері + өзінің тексерудегі суреттері. */
  media: MediaItem[];
  dailyLogs: DailyLog[];
  habits: Habit[];
  habitChecks: HabitCheck[];
  progress: BookProgress[];
  weeklyTask: WeeklyTask | null;
  weeklyResponse: WeeklyResponse | null;
  articles: Article[];
  notes: ReadingNote[];
  quizzes: Quiz[];
  quizAttempts: QuizAttempt[];
}

export interface TeacherProfile {
  id: string;
  name: string;
  email: string;
}

export interface TeacherSnapshot {
  teacher: TeacherProfile;
  classes: ClassInfo[];
  students: StudentProfile[];
  books: Book[];
  readingEntries: ReadingEntry[];
  reviews: Review[];
  media: MediaItem[];
  dailyLogs: DailyLog[];
  habits: Habit[];
  weeklyTasks: WeeklyTask[];
  weeklyResponses: WeeklyResponse[];
  articles: Article[];
  progress: BookProgress[];
  notes: ReadingNote[];
  quizzes: Quiz[];
  quizAttempts: QuizAttempt[];
  /** Оқушы id → жеке PIN. Тек мұғалімге. */
  pins: Record<string, string>;
}

export type Session =
  | { role: 'teacher'; teacherId: string; email: string; name: string }
  | { role: 'student'; studentId: string; classId: string }
  | null;

export interface NewReadingEntryInput {
  title: string;
  author: string;
  pages: number;
  genre: GenreId;
  answers: ReadingAnswers;
}

export interface NewReviewInput {
  bookId: string | null;
  bookTitle: string;
  title: string;
  body: string;
  typingStats: TypingStats;
}

export interface NewArticleInput {
  bookId: string | null;
  title: string;
  body: string;
}

export interface NewMediaInput {
  blob: Blob;
  caption: string;
  kind?: MediaKind;
}

export interface NewBookInput {
  classId: string;
  title: string;
  author: string;
  pages: number;
  genre: GenreId;
  description: string;
}

export interface DailyLogInput {
  date: string;
  minutes: number;
  pages: number;
  mood: number | null;
}

export interface UlanArticlePayload {
  articleId: string;
  studentName: string;
  className: string;
  schoolName: string;
  title: string;
  body: string;
  bookTitle: string;
}
