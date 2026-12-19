import type {
  AvatarConfig,
  Bookmark,
  DailyLogInput,
  LoginClassOption,
  NewArticleInput,
  AdminOverview,
  NewBookInput,
  NewNoteInput,
  QuizResult,
  SaveQuizInput,
  NewMediaInput,
  NewReadingEntryInput,
  NewReviewInput,
  ReadingStatus,
  ReactionKind,
  Session,
  StudentSnapshot,
  TeacherSnapshot,
} from './types';

export type BackendMode = 'demo' | 'supabase';
export type ReviewDecision = Extract<ReadingStatus, 'approved' | 'rejected'>;

export interface RegisterTeacherInput {
  name: string;
  email: string;
  password: string;
}

export interface Backend {
  readonly mode: BackendMode;
  init(): Promise<void>;
  getSession(): Promise<Session>;
  getLoginOptions(): Promise<LoginClassOption[]>;
  registerTeacher(input: RegisterTeacherInput): Promise<{ needsEmailConfirmation: boolean }>;
  loginTeacher(email: string, password: string): Promise<void>;
  loginStudent(classId: string, studentId: string, code: string, pin: string): Promise<void>;
  logout(): Promise<void>;

  getStudentSnapshot(): Promise<StudentSnapshot>;
  getTeacherSnapshot(): Promise<TeacherSnapshot>;
  updateAvatar(avatar: AvatarConfig): Promise<void>;
  saveDailyLog(input: DailyLogInput): Promise<void>;
  addReadingSession(minutes: number, pages: number): Promise<void>;
  saveProgress(input: {
    bookId: string;
    percent: number;
    cfi: string | null;
    bookmarks: Bookmark[];
  }): Promise<void>;
  submitReadingEntry(input: NewReadingEntryInput): Promise<void>;
  submitReview(input: NewReviewInput): Promise<void>;
  toggleReaction(reviewId: string, kind: ReactionKind): Promise<void>;
  submitMedia(input: NewMediaInput): Promise<void>;
  saveWeeklyResponse(prompt: string, body: string): Promise<void>;
  addHabit(title: string): Promise<void>;
  deleteHabit(habitId: string): Promise<void>;
  toggleHabitCheck(habitId: string, date: string): Promise<void>;
  submitArticle(input: NewArticleInput): Promise<void>;
  markArticleSubmittedToUlan(articleId: string): Promise<void>;
  addNote(input: NewNoteInput): Promise<void>;
  deleteNote(noteId: string): Promise<void>;
  submitQuiz(quizId: string, answers: number[]): Promise<QuizResult>;

  createClass(name: string, code: string, goalBooks?: number): Promise<string>;
  setClassCode(classId: string, code: string): Promise<void>;
  addStudent(classId: string, fullName: string): Promise<void>;
  setStudentBlocked(studentId: string, blocked: boolean): Promise<void>;
  resetStudentPin(studentId: string): Promise<string>;
  deleteStudent(studentId: string): Promise<void>;
  setClassGoal(classId: string, goalBooks: number): Promise<void>;
  setWeeklyTask(classId: string, prompt: string): Promise<void>;
  setReviewStatus(id: string, status: ReviewDecision): Promise<void>;
  setMediaStatus(id: string, status: ReviewDecision): Promise<void>;
  setReadingEntryStatus(id: string, status: ReviewDecision): Promise<void>;
  setArticleStatus(id: string, status: ReviewDecision): Promise<void>;
  addBook(input: NewBookInput): Promise<void>;
  deleteBook(bookId: string): Promise<void>;
  saveQuiz(input: SaveQuizInput): Promise<void>;
  deleteQuiz(quizId: string): Promise<void>;

  isAdmin(): Promise<boolean>;
  getAdminOverview(): Promise<AdminOverview>;
  adminSetTeacherBlocked(userId: string, blocked: boolean): Promise<void>;
  adminDeleteTeacher(userId: string): Promise<void>;
  adminSetSignupOpen(open: boolean): Promise<void>;
}
