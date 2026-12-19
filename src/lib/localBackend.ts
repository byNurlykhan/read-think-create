import type { Backend, RegisterTeacherInput, ReviewDecision } from './backend';
import {
  BOOK_POINTS,
  COVER_COLORS,
  DEFAULT_AVATAR,
  GENRES,
  REACTIONS,
} from './constants';
import { hashSecret, randomId, verifySecret } from './crypto';
import { addDays, localDateKey, startOfWeekKey } from './date';
import { AppError } from './errors';
import { blobToDataUrl } from './image';
import { buildReactions, validateAvatar, xpForBook, xpForDailyPages, xpForReview } from './progress';
import {
  getMediaBlob,
  loadStoredState,
  putMediaBlob,
  saveStoredState,
} from './localStore';
import { createSeed } from './seed';
import { cleanQuizInput } from './quiz';
import type {
  AvatarConfig,
  Bookmark,
  ClassInfo,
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
  ReadingAnswers,
  ReadingStatus,
  ReactionKind,
  Session,
  StudentProfile,
  StudentSnapshot,
  TeacherSnapshot,
} from './types';
import type {
  LocalClass,
  LocalMedia,
  LocalReview,
  LocalSession,
  LocalState,
  LocalTeacher,
} from './localTypes';

const SESSION_KEY = 'rtc-demo-session-v1';
const VALID_GENRES = new Set(GENRES.map((genre) => genre.id));
const VALID_REACTIONS = new Set(REACTIONS.map((reaction) => reaction.id));

function nowIso(): string {
  return new Date().toISOString();
}

function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

function ensureText(value: string, label: string, min: number, max: number): string {
  const trimmed = value.trim();
  if (trimmed.length < min) {
    throw new AppError('VALIDATION', `${label} кемінде ${min} таңба болуы керек.`);
  }
  if (trimmed.length > max) {
    throw new AppError('VALIDATION', `${label} ${max} таңбадан аспауы керек.`);
  }
  return trimmed;
}

function ensureInt(value: number, label: string, min: number, max: number): number {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new AppError('VALIDATION', `${label} ${min}–${max} аралығында болуы керек.`);
  }
  return value;
}

function readSession(): LocalSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalSession;
    if (parsed.role !== 'teacher' && parsed.role !== 'student') return null;
    return parsed;
  } catch {
    return null;
  }
}

export class LocalBackend implements Backend {
  readonly mode = 'demo' as const;
  private state: LocalState | null = null;
  private session: LocalSession | null = null;
  private chain: Promise<void> = Promise.resolve();

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.chain.then(task, task);
    this.chain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  async init(): Promise<void> {
    await this.enqueue(async () => {
      this.session = readSession();
      if (this.state) return;
      const stored = await loadStoredState();
      if (stored) {
        this.state = stored;
        return;
      }
      const seed = await createSeed();
      for (const [id, blob] of seed.mediaBlobs) {
        await putMediaBlob(id, blob);
      }
      await saveStoredState(seed.state);
      this.state = seed.state;
    });
  }

  private requireState(): LocalState {
    if (!this.state) {
      throw new AppError('UNKNOWN', 'Демо-дерекқор әлі дайын емес.');
    }
    return this.state;
  }

  private saveSession(session: LocalSession): void {
    this.session = session;
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      // localStorage unavailable — session still works until reload.
    }
  }

  private clearSession(): void {
    this.session = null;
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  }

  private requireTeacher(): LocalTeacher {
    const state = this.requireState();
    if (!this.session || this.session.role !== 'teacher' || !this.session.teacherId) {
      throw new AppError('AUTH', 'Мұғалім ретінде қайта кіріңіз.');
    }
    const teacher = state.teachers.find((item) => item.id === this.session?.teacherId);
    if (!teacher) {
      this.clearSession();
      throw new AppError('AUTH', 'Мұғалім тіркелгісі табылмады.');
    }
    return teacher;
  }

  private requireStudent(): { student: StudentProfile; localClass: LocalClass } {
    const state = this.requireState();
    if (!this.session || this.session.role !== 'student' || !this.session.studentId) {
      throw new AppError('AUTH', 'Оқушы ретінде қайта кіріңіз.');
    }
    const student = state.students.find((item) => item.id === this.session?.studentId);
    if (!student) {
      this.clearSession();
      throw new AppError('AUTH', 'Оқушы табылмады. Сынып жетекшісіне хабарласыңыз.');
    }
    if (student.blocked) {
      this.clearSession();
      throw new AppError('BLOCKED', 'Сіздің кіруіңіз уақытша бұғатталған. Сынып жетекшісіне хабарласыңыз.');
    }
    const localClass = state.classes.find((item) => item.id === student.classId);
    if (!localClass) {
      this.clearSession();
      throw new AppError('NOT_FOUND', 'Сынып табылмады.');
    }
    return { student, localClass };
  }

  private requireOwnedClass(classId: string): { teacher: LocalTeacher; localClass: LocalClass } {
    const teacher = this.requireTeacher();
    const state = this.requireState();
    const localClass = state.classes.find((item) => item.id === classId);
    if (!localClass) throw new AppError('NOT_FOUND', 'Сынып табылмады.');
    if (localClass.teacherId !== teacher.id) {
      throw new AppError('FORBIDDEN', 'Бұл сынып сізге тиесілі емес.');
    }
    return { teacher, localClass };
  }

  private classStudent(studentId: string): { teacher: LocalTeacher; localClass: LocalClass; student: StudentProfile } {
    const teacher = this.requireTeacher();
    const state = this.requireState();
    const student = state.students.find((item) => item.id === studentId);
    if (!student) throw new AppError('NOT_FOUND', 'Оқушы табылмады.');
    const localClass = state.classes.find((item) => item.id === student.classId);
    if (!localClass || localClass.teacherId !== teacher.id) {
      throw new AppError('FORBIDDEN', 'Бұл оқушы сіздің сыныбыңызға жатпайды.');
    }
    return { teacher, localClass, student };
  }

  private leafCount(state: LocalState, classId: string): number {
    const approvedEntries = state.readingEntries.filter(
      (entry) => entry.classId === classId && entry.status === 'approved',
    ).length;
    const completedEbooks = state.progress.filter(
      (item) =>
        item.completedAt !== null &&
        state.books.some((book) => book.id === item.bookId && book.classId === classId),
    ).length;
    return approvedEntries + completedEbooks;
  }

  private classInfo(localClass: LocalClass): ClassInfo {
    const state = this.requireState();
    return {
      id: localClass.id,
      name: localClass.name,
      teacherId: localClass.teacherId,
      goalBooks: localClass.goalBooks,
      leafCount: this.leafCount(state, localClass.id),
      createdAt: localClass.createdAt,
    };
  }

  private makeReview(state: LocalState, record: LocalReview): StudentSnapshot['reviews'][number] {
    return {
      ...record,
      reactions: buildReactions(
        state.reviewReactions.filter((reaction) => reaction.reviewId === record.id),
        record.id,
      ),
    };
  }

  private async makeMedia(records: LocalMedia[]): Promise<StudentSnapshot['media']> {
    return Promise.all(
      records.map(async (record) => {
        const blob = await getMediaBlob(record.id);
        return {
          ...record,
          imageUrl: blob ? await blobToDataUrl(blob) : '',
        };
      }),
    );
  }

  async getSession(): Promise<Session | null> {
    return this.enqueue(async () => {
      const state = this.requireState();
      if (!this.session) return null;
      if (this.session.role === 'teacher') {
        const teacher = state.teachers.find((item) => item.id === this.session?.teacherId);
        if (!teacher) {
          this.clearSession();
          return null;
        }
        return {
          role: 'teacher',
          teacherId: teacher.id,
          email: teacher.email,
          name: teacher.name,
        };
      }
      const student = state.students.find((item) => item.id === this.session?.studentId);
      if (!student || student.blocked) {
        this.clearSession();
        return null;
      }
      return { role: 'student', studentId: student.id, classId: student.classId };
    });
  }

  async getLoginOptions(): Promise<LoginClassOption[]> {
    return this.enqueue(async () => {
      const state = this.requireState();
      return [...state.classes]
        .sort((a, b) => a.name.localeCompare(b.name, 'kk'))
        .map((localClass) => ({
          id: localClass.id,
          name: localClass.name,
          students: state.students
            .filter((student) => student.classId === localClass.id)
            .sort((a, b) => a.fullName.localeCompare(b.fullName, 'kk'))
            .map((student) => ({
              id: student.id,
              fullName: student.fullName,
              blocked: student.blocked,
            })),
        }));
    });
  }

  async registerTeacher(input: RegisterTeacherInput): Promise<{ needsEmailConfirmation: boolean }> {
    return this.enqueue(async () => {
      const state = this.requireState();
      const name = ensureText(input.name, 'Аты-жөні', 2, 80);
      const email = normalizeEmail(input.email);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new AppError('VALIDATION', 'Электрондық поштаны дұрыс енгізіңіз.');
      }
      if (input.password.length < 8) {
        throw new AppError('VALIDATION', 'Құпиясөз кемінде 8 таңба болуы керек.');
      }
      if (state.teachers.some((teacher) => teacher.email === email)) {
        throw new AppError('VALIDATION', 'Бұл поштамен мұғалім тіркелгісі бар.');
      }
      const secret = await hashSecret(input.password);
      const teacher: LocalTeacher = {
        id: randomId(),
        name,
        email,
        passwordHash: secret.hash,
        passwordSalt: secret.salt,
        createdAt: nowIso(),
      };
      state.teachers.push(teacher);
      await saveStoredState(state);
      this.saveSession({ role: 'teacher', teacherId: teacher.id });
      return { needsEmailConfirmation: false };
    });
  }

  async loginTeacher(email: string, password: string): Promise<void> {
    await this.enqueue(async () => {
      const state = this.requireState();
      const teacher = state.teachers.find((item) => item.email === normalizeEmail(email));
      if (
        !teacher ||
        !(await verifySecret(password, { hash: teacher.passwordHash, salt: teacher.passwordSalt }))
      ) {
        throw new AppError('AUTH', 'Электрондық пошта немесе құпиясөз дұрыс емес.');
      }
      this.saveSession({ role: 'teacher', teacherId: teacher.id });
    });
  }

  async loginStudent(classId: string, studentId: string, code: string, pin: string): Promise<void> {
    await this.enqueue(async () => {
      const state = this.requireState();
      const localClass = state.classes.find((item) => item.id === classId);
      const student = state.students.find(
        (item) => item.id === studentId && item.classId === classId,
      );
      if (!localClass || !student) {
        throw new AppError('AUTH', 'Оқушы тізімде табылмады.');
      }
      if (student.blocked) {
        throw new AppError('BLOCKED', 'Бұл оқушы уақытша бұғатталған.');
      }
      const valid = await verifySecret(code, {
        hash: localClass.codeHash,
        salt: localClass.codeSalt,
      });
      if (!valid) {
        throw new AppError('AUTH', 'Сыныптың құпиясөзі дұрыс емес.');
      }
      const expected = state.pins?.[student.id];
      if (expected && expected !== pin.trim()) {
        throw new AppError('AUTH', 'Жеке PIN-код дұрыс емес. Оны мұғалімнен сұра.');
      }
      student.lastLoginAt = nowIso();
      await saveStoredState(state);
      this.saveSession({ role: 'student', studentId: student.id, classId });
    });
  }

  async logout(): Promise<void> {
    await this.enqueue(async () => {
      this.clearSession();
    });
  }

  async getStudentSnapshot(): Promise<StudentSnapshot> {
    return this.enqueue(async () => {
      const { student, localClass } = this.requireStudent();
      const state = this.requireState();
      const weekStart = startOfWeekKey();
      const reviewRecords = state.reviews
        .filter(
          (review) =>
            review.classId === student.classId &&
            (review.status === 'approved' || review.studentId === student.id),
        )
        .map((review) => this.makeReview(state, review));
      const mediaRecords = state.media.filter(
        (item) =>
          item.classId === student.classId &&
          (item.status === 'approved' || item.studentId === student.id),
      );
      const allMedia = await this.makeMedia(mediaRecords);
      const media = allMedia.map((item) => ({
        ...item,
        imageUrl: item.status === 'approved' || item.studentId === student.id ? item.imageUrl : '',
      }));
      return {
        student: { ...student, avatar: { ...student.avatar } },
        classInfo: this.classInfo(localClass),
        classmates: state.students
          .filter((item) => item.classId === student.classId)
          .map((item) => ({
            id: item.id,
            fullName: item.fullName,
            avatar: { ...item.avatar },
            xp: item.xp,
          })),
        books: state.books.filter((book) => book.classId === student.classId),
        readingEntries: state.readingEntries.filter((entry) => entry.studentId === student.id),
        reviews: reviewRecords,
        media,
        dailyLogs: state.dailyLogs.filter((log) => log.studentId === student.id),
        habits: state.habits.filter((habit) => habit.studentId === student.id),
        notes: (state.notes ?? []).filter((note) => note.studentId === student.id),
        quizzes: (state.quizzes ?? [])
          .filter((quiz) => quiz.classId === student.classId)
          .map((quiz) => ({
            ...quiz,
            questions: quiz.questions.map(({ text, options }) => ({ text, options })),
          })),
        quizAttempts: (state.quizAttempts ?? []).filter((item) => item.studentId === student.id),
        habitChecks: state.habitChecks.filter((check) => check.studentId === student.id),
        progress: state.progress.filter((item) => item.studentId === student.id),
        weeklyTask:
          state.weeklyTasks.find(
            (task) => task.classId === student.classId && task.weekStart === weekStart,
          ) ?? null,
        weeklyResponse:
          state.weeklyResponses.find(
            (response) => response.studentId === student.id && response.weekStart === weekStart,
          ) ?? null,
        articles: state.articles.filter((article) => article.studentId === student.id),
      };
    });
  }

  async getTeacherSnapshot(): Promise<TeacherSnapshot> {
    return this.enqueue(async () => {
      const teacher = this.requireTeacher();
      const state = this.requireState();
      const classes = state.classes.filter((item) => item.teacherId === teacher.id);
      const classIds = new Set(classes.map((item) => item.id));
      const mediaRecords = state.media.filter((item) => classIds.has(item.classId));
      return {
        teacher: { id: teacher.id, name: teacher.name, email: teacher.email },
        classes: classes.map((item) => this.classInfo(item)),
        students: state.students.filter((item) => classIds.has(item.classId)),
        books: state.books.filter((item) => classIds.has(item.classId)),
        readingEntries: state.readingEntries.filter((item) => classIds.has(item.classId)),
        reviews: state.reviews
          .filter((item) => classIds.has(item.classId))
          .map((item) => this.makeReview(state, item)),
        media: await this.makeMedia(mediaRecords),
        dailyLogs: state.dailyLogs.filter((item) => classIds.has(item.classId)),
        habits: state.habits.filter((item) => classIds.has(item.classId)),
        weeklyTasks: state.weeklyTasks.filter((item) => classIds.has(item.classId)),
        weeklyResponses: state.weeklyResponses.filter((item) => classIds.has(item.classId)),
        articles: state.articles.filter((item) => classIds.has(item.classId)),
        progress: state.progress.filter((item) =>
          state.books.some((book) => book.id === item.bookId && classIds.has(book.classId)),
        ),
        notes: (state.notes ?? []).filter((item) => classIds.has(item.classId)),
        quizzes: (state.quizzes ?? []).filter((item) => classIds.has(item.classId)),
        quizAttempts: (state.quizAttempts ?? []).filter((item) => classIds.has(item.classId)),
        pins: Object.fromEntries(
          state.students
            .filter((item) => classIds.has(item.classId) && state.pins?.[item.id])
            .map((item) => [item.id, state.pins?.[item.id] as string]),
        ),
      };
    });
  }

  async updateAvatar(avatar: AvatarConfig): Promise<void> {
    await this.enqueue(async () => {
      const { student } = this.requireStudent();
      const message = validateAvatar(avatar, student.xp);
      if (message) throw new AppError('FORBIDDEN', message);
      student.avatar = { ...avatar };
      await saveStoredState(this.requireState());
    });
  }

  private upsertDailyLog(
    state: LocalState,
    student: StudentProfile,
    input: DailyLogInput,
  ): void {
    const today = localDateKey();
    if (input.date !== today && input.date !== addDays(today, -1)) {
      throw new AppError('VALIDATION', 'Оқу күнін тек бүгін немесе кеше үшін жазуға болады.');
    }
    const minutes = ensureInt(input.minutes, 'Оқу уақыты', 0, 600);
    const pages = ensureInt(input.pages, 'Бет саны', 0, 500);
    if (input.mood !== null && (!Number.isInteger(input.mood) || input.mood < 1 || input.mood > 5)) {
      throw new AppError('VALIDATION', 'Көңіл күй белгісін дұрыс таңдаңыз.');
    }
    const xp = xpForDailyPages(pages);
    const existing = state.dailyLogs.find(
      (log) => log.studentId === student.id && log.date === input.date,
    );
    if (existing) {
      const delta = xp - existing.xpAwarded;
      existing.minutes = minutes;
      existing.pages = pages;
      existing.mood = input.mood;
      existing.xpAwarded = xp;
      existing.updatedAt = nowIso();
      student.xp = Math.max(0, student.xp + delta);
    } else {
      state.dailyLogs.push({
        id: randomId(),
        classId: student.classId,
        studentId: student.id,
        date: input.date,
        minutes,
        pages,
        mood: input.mood,
        xpAwarded: xp,
        updatedAt: nowIso(),
      });
      student.xp += xp;
    }
  }

  async saveDailyLog(input: DailyLogInput): Promise<void> {
    await this.enqueue(async () => {
      const { student } = this.requireStudent();
      this.upsertDailyLog(this.requireState(), student, input);
      await saveStoredState(this.requireState());
    });
  }

  async addReadingSession(minutes: number, pages: number): Promise<void> {
    await this.enqueue(async () => {
      const { student } = this.requireStudent();
      const safeMinutes = ensureInt(Math.round(minutes), 'Оқу уақыты', 0, 600);
      const safePages = ensureInt(Math.round(pages), 'Бет саны', 0, 500);
      if (safeMinutes === 0 && safePages === 0) return;
      const state = this.requireState();
      const today = localDateKey();
      const existing = state.dailyLogs.find(
        (log) => log.studentId === student.id && log.date === today,
      );
      this.upsertDailyLog(state, student, {
        date: today,
        minutes: Math.min(600, (existing?.minutes ?? 0) + safeMinutes),
        pages: Math.min(500, (existing?.pages ?? 0) + safePages),
        mood: existing?.mood ?? null,
      });
      await saveStoredState(state);
    });
  }

  async saveProgress(input: {
    bookId: string;
    percent: number;
    cfi: string | null;
    bookmarks: Bookmark[];
  }): Promise<void> {
    await this.enqueue(async () => {
      const { student } = this.requireStudent();
      const state = this.requireState();
      const book = state.books.find(
        (item) => item.id === input.bookId && item.classId === student.classId,
      );
      if (!book) throw new AppError('NOT_FOUND', 'Кітап табылмады.');
      if (!Number.isFinite(input.percent)) {
        throw new AppError('VALIDATION', 'Оқу пайызы дұрыс емес.');
      }
      const percent = Math.min(100, Math.max(0, input.percent));
      let record = state.progress.find(
        (item) => item.studentId === student.id && item.bookId === input.bookId,
      );
      const wasCompleted = Boolean(record?.completedAt);
      if (!record) {
        record = {
          studentId: student.id,
          bookId: input.bookId,
          percent,
          cfi: input.cfi,
          bookmarks: input.bookmarks,
          updatedAt: nowIso(),
          completedAt: null,
        };
        state.progress.push(record);
      } else {
        // Аяқталған кітапты қайта ашқанда оның 100% белгісі сақталады.
        record.percent = record.completedAt ? Math.max(record.percent, percent) : percent;
        record.cfi = input.cfi;
        record.bookmarks = input.bookmarks;
        record.updatedAt = nowIso();
      }
      if (percent >= 100 && !wasCompleted) {
        record.completedAt = nowIso();
        student.xp += BOOK_POINTS.ebookComplete;
      }
      await saveStoredState(state);
    });
  }

  async submitReadingEntry(input: NewReadingEntryInput): Promise<void> {
    await this.enqueue(async () => {
      const { student } = this.requireStudent();
      const state = this.requireState();
      const title = ensureText(input.title, 'Кітап аты', 1, 160);
      const author = ensureText(input.author, 'Автор', 2, 100);
      const pages = ensureInt(input.pages, 'Бет саны', 1, 5000);
      if (!VALID_GENRES.has(input.genre)) throw new AppError('VALIDATION', 'Жанрды таңдаңыз.');
      const answers: ReadingAnswers = {
        hero: ensureText(input.answers.hero, 'Бірінші жауап', 10, 1000),
        favoriteMoment: ensureText(input.answers.favoriteMoment, 'Екінші жауап', 10, 1000),
        wouldDo: ensureText(input.answers.wouldDo, 'Үшінші жауап', 10, 1000),
      };
      state.readingEntries.push({
        id: randomId(),
        classId: student.classId,
        studentId: student.id,
        title,
        author,
        pages,
        genre: input.genre,
        answers,
        status: 'pending',
        xpAwarded: 0,
        createdAt: nowIso(),
        reviewedAt: null,
      });
      await saveStoredState(state);
    });
  }

  async submitReview(input: NewReviewInput): Promise<void> {
    await this.enqueue(async () => {
      const { student } = this.requireStudent();
      const state = this.requireState();
      const bookTitle = ensureText(input.bookTitle, 'Кітап аты', 1, 160);
      const title = ensureText(input.title, 'Пікір тақырыбы', 3, 120);
      const body = ensureText(input.body, 'Пікір мәтіні', 20, 3000);
      if (input.bookId) {
        const book = state.books.find(
          (item) => item.id === input.bookId && item.classId === student.classId,
        );
        if (!book) throw new AppError('NOT_FOUND', 'Таңдалған кітап табылмады.');
      }
      state.reviews.push({
        id: randomId(),
        classId: student.classId,
        studentId: student.id,
        bookId: input.bookId,
        bookTitle,
        title,
        body,
        status: 'pending',
        typingStats: input.typingStats,
        xpAwarded: 0,
        createdAt: nowIso(),
        reviewedAt: null,
      });
      await saveStoredState(state);
    });
  }

  async toggleReaction(reviewId: string, kind: ReactionKind): Promise<void> {
    await this.enqueue(async () => {
      const { student } = this.requireStudent();
      if (!VALID_REACTIONS.has(kind)) throw new AppError('VALIDATION', 'Реакция түрі дұрыс емес.');
      const state = this.requireState();
      const review = state.reviews.find(
        (item) => item.id === reviewId && item.classId === student.classId,
      );
      if (!review || review.status !== 'approved') {
        throw new AppError('NOT_FOUND', 'Пікір табылмады немесе әлі бекітілген жоқ.');
      }
      if (review.studentId === student.id) {
        throw new AppError('FORBIDDEN', 'Өз пікіріңе реакция қоса алмайсың.');
      }
      const index = state.reviewReactions.findIndex(
        (item) =>
          item.reviewId === reviewId && item.studentId === student.id && item.kind === kind,
      );
      if (index >= 0) {
        state.reviewReactions.splice(index, 1);
      } else {
        state.reviewReactions.push({
          reviewId,
          studentId: student.id,
          kind,
          createdAt: nowIso(),
        });
      }
      await saveStoredState(state);
    });
  }

  async submitMedia(input: NewMediaInput): Promise<void> {
    await this.enqueue(async () => {
      const { student } = this.requireStudent();
      const state = this.requireState();
      const kind = input.kind ?? (input.blob.type.startsWith('audio/') ? 'audio' : 'image');
      const caption = ensureText(input.caption, kind === 'audio' ? 'Жазбаның атауы' : 'Сурет атауы', 2, 120);
      if (kind === 'image' && !input.blob.type.startsWith('image/')) {
        throw new AppError('VALIDATION', 'Мұнда тек сурет жүктеледі.');
      }
      if (kind === 'audio' && !input.blob.type.startsWith('audio/')) {
        throw new AppError('VALIDATION', 'Дыбыс жазылмай қалды. Тағы бір рет жазып көр.');
      }
      if (input.blob.size > 6 * 1024 * 1024) {
        throw new AppError(
          'VALIDATION',
          kind === 'audio'
            ? 'Жазба тым ұзақ болып кетті. Үш минуттан қысқа етіп оқы.'
            : 'Сурет тым үлкен екен. Кішірейтіп, қайта жүктеп көр.',
        );
      }
      const id = randomId();
      await putMediaBlob(id, input.blob);
      state.media.push({
        id,
        classId: student.classId,
        studentId: student.id,
        kind,
        caption,
        storagePath: null,
        status: 'pending',
        warningAck: true,
        xpAwarded: 0,
        createdAt: nowIso(),
        reviewedAt: null,
      });
      await saveStoredState(state);
    });
  }

  async saveWeeklyResponse(prompt: string, body: string): Promise<void> {
    await this.enqueue(async () => {
      const { student } = this.requireStudent();
      const state = this.requireState();
      const weekStart = startOfWeekKey();
      if (
        state.weeklyResponses.some(
          (item) => item.studentId === student.id && item.weekStart === weekStart,
        )
      ) {
        throw new AppError('VALIDATION', 'Бұл аптаның тапсырмасын орындап қойдың.');
      }
      const cleanPrompt = ensureText(prompt, 'Тапсырма', 5, 300);
      const cleanBody = ensureText(body, 'Жауап', 10, 1500);
      state.weeklyResponses.push({
        id: randomId(),
        classId: student.classId,
        studentId: student.id,
        weekStart,
        prompt: cleanPrompt,
        body: cleanBody,
        xpAwarded: BOOK_POINTS.weekly,
        createdAt: nowIso(),
      });
      student.xp += BOOK_POINTS.weekly;
      await saveStoredState(state);
    });
  }

  async addHabit(title: string): Promise<void> {
    await this.enqueue(async () => {
      const { student } = this.requireStudent();
      const state = this.requireState();
      const cleanTitle = ensureText(title, 'Әдет атауы', 2, 80);
      if (
        state.habits.some(
          (habit) =>
            habit.studentId === student.id &&
            habit.title.toLocaleLowerCase('kk') === cleanTitle.toLocaleLowerCase('kk'),
        )
      ) {
        throw new AppError('VALIDATION', 'Бұл әдет тізімде бар.');
      }
      state.habits.push({
        id: randomId(),
        classId: student.classId,
        studentId: student.id,
        title: cleanTitle,
        createdAt: nowIso(),
      });
      await saveStoredState(state);
    });
  }

  async deleteHabit(habitId: string): Promise<void> {
    await this.enqueue(async () => {
      const { student } = this.requireStudent();
      const state = this.requireState();
      const habit = state.habits.find(
        (item) => item.id === habitId && item.studentId === student.id,
      );
      if (!habit) throw new AppError('NOT_FOUND', 'Әдет табылмады.');
      state.habits = state.habits.filter((item) => item.id !== habitId);
      state.habitChecks = state.habitChecks.filter((item) => item.habitId !== habitId);
      await saveStoredState(state);
    });
  }

  async toggleHabitCheck(habitId: string, date: string): Promise<void> {
    await this.enqueue(async () => {
      const { student } = this.requireStudent();
      const state = this.requireState();
      const habit = state.habits.find(
        (item) => item.id === habitId && item.studentId === student.id,
      );
      if (!habit) throw new AppError('NOT_FOUND', 'Әдет табылмады.');
      const today = localDateKey();
      const earliest = addDays(today, -6);
      if (date > today || date < earliest) {
        throw new AppError('VALIDATION', 'Белгіні соңғы 7 күн ішінде ғана қоюға болады.');
      }
      const index = state.habitChecks.findIndex(
        (item) => item.habitId === habitId && item.date === date,
      );
      if (index >= 0) {
        state.habitChecks.splice(index, 1);
      } else {
        state.habitChecks.push({
          habitId,
          studentId: student.id,
          date,
          createdAt: nowIso(),
        });
      }
      await saveStoredState(state);
    });
  }

  async submitArticle(input: NewArticleInput): Promise<void> {
    await this.enqueue(async () => {
      const { student } = this.requireStudent();
      const state = this.requireState();
      const title = ensureText(input.title, 'Мақала тақырыбы', 3, 140);
      const body = ensureText(input.body, 'Мақала мәтіні', 50, 5000);
      if (input.bookId) {
        const book = state.books.find(
          (item) => item.id === input.bookId && item.classId === student.classId,
        );
        if (!book) throw new AppError('NOT_FOUND', 'Таңдалған кітап табылмады.');
      }
      state.articles.push({
        id: randomId(),
        classId: student.classId,
        studentId: student.id,
        bookId: input.bookId,
        title,
        body,
        status: 'pending',
        createdAt: nowIso(),
        reviewedAt: null,
        submittedToUlanAt: null,
      });
      await saveStoredState(state);
    });
  }

  async markArticleSubmittedToUlan(articleId: string): Promise<void> {
    await this.enqueue(async () => {
      const { student } = this.requireStudent();
      const state = this.requireState();
      const article = state.articles.find(
        (item) => item.id === articleId && item.studentId === student.id,
      );
      if (!article) throw new AppError('NOT_FOUND', 'Мақала табылмады.');
      if (article.status !== 'approved') {
        throw new AppError('FORBIDDEN', 'Тек бекітілген мақаланы ғана жіберуге болады.');
      }
      article.submittedToUlanAt = nowIso();
      await saveStoredState(state);
    });
  }

  async createClass(name: string, code: string, goalBooks = 20): Promise<string> {
    return this.enqueue(async () => {
      const teacher = this.requireTeacher();
      const state = this.requireState();
      const cleanName = ensureText(name, 'Сынып атауы', 1, 80);
      if (code.trim().length < 4) {
        throw new AppError('VALIDATION', 'Сынып құпиясөзі кемінде 4 таңба болуы керек.');
      }
      const goal = ensureInt(goalBooks, 'Сынып мақсаты', 1, 200);
      if (state.classes.some((item) => item.teacherId === teacher.id && item.name === cleanName)) {
        throw new AppError('VALIDATION', 'Бұл атаумен сынып бар.');
      }
      const secret = await hashSecret(code.trim());
      const classId = randomId();
      state.classes.push({
        id: classId,
        name: cleanName,
        teacherId: teacher.id,
        goalBooks: goal,
        leafCount: 0,
        createdAt: nowIso(),
        codeHash: secret.hash,
        codeSalt: secret.salt,
      });
      await saveStoredState(state);
      return classId;
    });
  }

  async setClassCode(classId: string, code: string): Promise<void> {
    await this.enqueue(async () => {
      const { localClass } = this.requireOwnedClass(classId);
      if (code.trim().length < 4) {
        throw new AppError('VALIDATION', 'Сынып құпиясөзі кемінде 4 таңба болуы керек.');
      }
      const secret = await hashSecret(code.trim());
      localClass.codeHash = secret.hash;
      localClass.codeSalt = secret.salt;
      await saveStoredState(this.requireState());
    });
  }

  async addStudent(classId: string, fullName: string): Promise<void> {
    await this.enqueue(async () => {
      this.requireOwnedClass(classId);
      const state = this.requireState();
      const cleanName = ensureText(fullName, 'Оқушының аты-жөні', 2, 80);
      if (
        state.students.some(
          (student) =>
            student.classId === classId &&
            student.fullName.toLocaleLowerCase('kk') === cleanName.toLocaleLowerCase('kk'),
        )
      ) {
        throw new AppError('VALIDATION', 'Бұл аты-жөн тізімде бар.');
      }
      state.students.push({
        id: randomId(),
        classId,
        fullName: cleanName,
        avatar: { ...DEFAULT_AVATAR },
        xp: 0,
        blocked: false,
        createdAt: nowIso(),
      });
      await saveStoredState(state);
    });
  }

  async deleteStudent(studentId: string): Promise<void> {
    await this.enqueue(async () => {
      const { student } = this.classStudent(studentId);
      const state = this.requireState();
      const id = student.id;
      state.students = state.students.filter((item) => item.id !== id);
      state.readingEntries = state.readingEntries.filter((item) => item.studentId !== id);
      state.reviews = state.reviews.filter((item) => item.studentId !== id);
      state.reviewReactions = state.reviewReactions.filter((item) => item.studentId !== id);
      state.media = state.media.filter((item) => item.studentId !== id);
      state.dailyLogs = state.dailyLogs.filter((item) => item.studentId !== id);
      state.habits = state.habits.filter((item) => item.studentId !== id);
      state.habitChecks = state.habitChecks.filter((item) => item.studentId !== id);
      state.weeklyResponses = state.weeklyResponses.filter((item) => item.studentId !== id);
      state.articles = state.articles.filter((item) => item.studentId !== id);
      state.progress = state.progress.filter((item) => item.studentId !== id);
      state.notes = (state.notes ?? []).filter((item) => item.studentId !== id);
      await saveStoredState(state);
    });
  }

  async addNote(input: NewNoteInput): Promise<void> {
    await this.enqueue(async () => {
      const { student } = this.requireStudent();
      const state = this.requireState();
      const body = ensureText(input.body, 'Жазба', 3, 1500);
      const bookTitle = input.bookTitle.trim().slice(0, 160);
      state.notes = state.notes ?? [];
      state.notes.push({
        id: randomId(),
        classId: student.classId,
        studentId: student.id,
        kind: input.kind,
        bookTitle,
        body,
        createdAt: nowIso(),
      });
      student.xp += 1;
      await saveStoredState(state);
    });
  }

  async deleteNote(noteId: string): Promise<void> {
    await this.enqueue(async () => {
      const { student } = this.requireStudent();
      const state = this.requireState();
      state.notes = (state.notes ?? []).filter(
        (item) => !(item.id === noteId && item.studentId === student.id),
      );
      await saveStoredState(state);
    });
  }

  async submitQuiz(quizId: string, answers: number[]): Promise<QuizResult> {
    return this.enqueue(async () => {
      const { student } = this.requireStudent();
      const state = this.requireState();
      const quiz = (state.quizzes ?? []).find(
        (item) => item.id === quizId && item.classId === student.classId,
      );
      if (!quiz) throw new AppError('NOT_FOUND', 'Тест табылмады.');
      const score = quiz.questions.filter((question, index) => answers[index] === question.correct).length;
      state.quizAttempts = state.quizAttempts ?? [];
      const first = !state.quizAttempts.some(
        (item) => item.quizId === quizId && item.studentId === student.id,
      );
      const xp = first ? score : 0;
      student.xp += xp;
      state.quizAttempts.push({
        id: randomId(),
        quizId,
        classId: student.classId,
        studentId: student.id,
        answers,
        score,
        total: quiz.questions.length,
        xpAwarded: xp,
        createdAt: nowIso(),
      });
      await saveStoredState(state);
      return { score, total: quiz.questions.length, xp };
    });
  }

  async saveQuiz(input: SaveQuizInput): Promise<void> {
    await this.enqueue(async () => {
      this.requireOwnedClass(input.classId);
      const state = this.requireState();
      const clean = cleanQuizInput(input);
      state.quizzes = state.quizzes ?? [];
      const existing = clean.id ? state.quizzes.find((item) => item.id === clean.id) : undefined;
      if (existing) {
        existing.title = clean.title;
        existing.bookTitle = clean.bookTitle;
        existing.questions = clean.questions;
        existing.updatedAt = nowIso();
      } else {
        state.quizzes.push({
          id: randomId(),
          classId: clean.classId,
          title: clean.title,
          bookTitle: clean.bookTitle,
          questions: clean.questions,
          createdAt: nowIso(),
          updatedAt: nowIso(),
        });
      }
      await saveStoredState(state);
    });
  }

  async deleteQuiz(quizId: string): Promise<void> {
    await this.enqueue(async () => {
      const state = this.requireState();
      const quiz = (state.quizzes ?? []).find((item) => item.id === quizId);
      if (!quiz) throw new AppError('NOT_FOUND', 'Тест табылмады.');
      this.requireOwnedClass(quiz.classId);
      state.quizzes = (state.quizzes ?? []).filter((item) => item.id !== quizId);
      state.quizAttempts = (state.quizAttempts ?? []).filter((item) => item.quizId !== quizId);
      await saveStoredState(state);
    });
  }

  async isAdmin(): Promise<boolean> {
    return false;
  }

  async getAdminOverview(): Promise<AdminOverview> {
    throw new AppError('FORBIDDEN', 'Әкімші беті демо режимде жұмыс істемейді.');
  }

  async adminSetTeacherBlocked(): Promise<void> {
    throw new AppError('FORBIDDEN', 'Әкімші беті демо режимде жұмыс істемейді.');
  }

  async adminDeleteTeacher(): Promise<void> {
    throw new AppError('FORBIDDEN', 'Әкімші беті демо режимде жұмыс істемейді.');
  }

  async adminSetSignupOpen(): Promise<void> {
    throw new AppError('FORBIDDEN', 'Әкімші беті демо режимде жұмыс істемейді.');
  }

  async resetStudentPin(studentId: string): Promise<string> {
    return this.enqueue(async () => {
      const { student } = this.classStudent(studentId);
      const state = this.requireState();
      const pin = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
      state.pins = { ...(state.pins ?? {}), [student.id]: pin };
      await saveStoredState(state);
      return pin;
    });
  }

  async setStudentBlocked(studentId: string, blocked: boolean): Promise<void> {
    await this.enqueue(async () => {
      const { student } = this.classStudent(studentId);
      student.blocked = blocked;
      await saveStoredState(this.requireState());
    });
  }

  async setClassGoal(classId: string, goalBooks: number): Promise<void> {
    await this.enqueue(async () => {
      const { localClass } = this.requireOwnedClass(classId);
      localClass.goalBooks = ensureInt(goalBooks, 'Сынып мақсаты', 1, 200);
      await saveStoredState(this.requireState());
    });
  }

  async setWeeklyTask(classId: string, prompt: string): Promise<void> {
    await this.enqueue(async () => {
      this.requireOwnedClass(classId);
      const state = this.requireState();
      const cleanPrompt = ensureText(prompt, 'Апталық тапсырма', 5, 300);
      const weekStart = startOfWeekKey();
      const existing = state.weeklyTasks.find(
        (task) => task.classId === classId && task.weekStart === weekStart,
      );
      if (existing) {
        existing.prompt = cleanPrompt;
      } else {
        state.weeklyTasks.push({
          id: randomId(),
          classId,
          weekStart,
          prompt: cleanPrompt,
          createdAt: nowIso(),
        });
      }
      await saveStoredState(state);
    });
  }

  private adjustReviewXp(review: LocalReview, student: StudentProfile, status: ReadingStatus): void {
    const newXp = status === 'approved' ? xpForReview(review.body) : 0;
    const delta = newXp - review.xpAwarded;
    student.xp = Math.max(0, student.xp + delta);
    review.xpAwarded = newXp;
  }

  async setReviewStatus(id: string, status: ReviewDecision): Promise<void> {
    await this.enqueue(async () => {
      this.requireTeacher();
      const state = this.requireState();
      const review = state.reviews.find((item) => item.id === id);
      if (!review) throw new AppError('NOT_FOUND', 'Пікір табылмады.');
      const { student } = this.classStudent(review.studentId);
      this.adjustReviewXp(review, student, status);
      review.status = status;
      review.reviewedAt = nowIso();
      await saveStoredState(state);
    });
  }

  async setMediaStatus(id: string, status: ReviewDecision): Promise<void> {
    await this.enqueue(async () => {
      this.requireTeacher();
      const state = this.requireState();
      const item = state.media.find((media) => media.id === id);
      if (!item) throw new AppError('NOT_FOUND', 'Сурет табылмады.');
      const { student } = this.classStudent(item.studentId);
      const newXp = status === 'approved' ? BOOK_POINTS.media : 0;
      student.xp = Math.max(0, student.xp + newXp - item.xpAwarded);
      item.xpAwarded = newXp;
      item.status = status;
      item.reviewedAt = nowIso();
      await saveStoredState(state);
    });
  }

  async setReadingEntryStatus(id: string, status: ReviewDecision): Promise<void> {
    await this.enqueue(async () => {
      this.requireTeacher();
      const state = this.requireState();
      const entry = state.readingEntries.find((item) => item.id === id);
      if (!entry) throw new AppError('NOT_FOUND', 'Кітап жазбасы табылмады.');
      const { student } = this.classStudent(entry.studentId);
      const newXp = status === 'approved' ? xpForBook(entry.pages) : 0;
      student.xp = Math.max(0, student.xp + newXp - entry.xpAwarded);
      entry.xpAwarded = newXp;
      entry.status = status;
      entry.reviewedAt = nowIso();
      await saveStoredState(state);
    });
  }

  async setArticleStatus(id: string, status: ReviewDecision): Promise<void> {
    await this.enqueue(async () => {
      this.requireTeacher();
      const state = this.requireState();
      const article = state.articles.find((item) => item.id === id);
      if (!article) throw new AppError('NOT_FOUND', 'Мақала табылмады.');
      const { localClass } = this.classStudent(article.studentId);
      if (localClass.teacherId !== this.requireTeacher().id) {
        throw new AppError('FORBIDDEN', 'Бұл мақала сіздің сыныбыңызға жатпайды.');
      }
      article.status = status;
      article.reviewedAt = nowIso();
      await saveStoredState(state);
    });
  }

  async addBook(input: NewBookInput): Promise<void> {
    await this.enqueue(async () => {
      this.requireOwnedClass(input.classId);
      const state = this.requireState();
      const title = ensureText(input.title, 'Кітап аты', 1, 160);
      const author = ensureText(input.author, 'Автор', 2, 100);
      const pages = ensureInt(input.pages, 'Бет саны', 1, 5000);
      if (!VALID_GENRES.has(input.genre)) throw new AppError('VALIDATION', 'Жанрды таңдаңыз.');
      const description = input.description.trim().slice(0, 700);
      const id = randomId();
      const nameCode = Array.from(title).reduce((sum, char) => sum + char.charCodeAt(0), 0);
      state.books.push({
        id,
        classId: input.classId,
        title,
        author,
        pages,
        genre: input.genre,
        description,
        coverColor: COVER_COLORS[nameCode % COVER_COLORS.length],
        epubPath: null,
        staticUrl: null,
        createdAt: nowIso(),
      });
      await saveStoredState(state);
    });
  }

  async deleteBook(bookId: string): Promise<void> {
    await this.enqueue(async () => {
      this.requireTeacher();
      const state = this.requireState();
      const book = state.books.find((item) => item.id === bookId);
      if (!book) throw new AppError('NOT_FOUND', 'Кітап табылмады.');
      this.requireOwnedClass(book.classId);
      state.books = state.books.filter((item) => item.id !== bookId);
      state.progress = state.progress.filter((item) => item.bookId !== bookId);
      state.reviews = state.reviews.map((review) =>
        review.bookId === bookId ? { ...review, bookId: null } : review,
      );
      await saveStoredState(state);
    });
  }

  async clearAllLocalData(): Promise<void> {
    await this.enqueue(async () => {
      this.state = null;
      this.session = null;
      this.clearSession();
    });
  }
}
