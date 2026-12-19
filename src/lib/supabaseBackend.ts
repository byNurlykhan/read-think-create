import type { Backend, RegisterTeacherInput, ReviewDecision } from './backend';
import { COVER_COLORS, DEFAULT_AVATAR } from './constants';
import { randomId } from './crypto';
import { qyzylordaDateKey, startOfWeekKey } from './date';
import { AppError } from './errors';
import { buildReactions } from './progress';
import { getSupabaseClient } from './supabaseClient';
import { cleanQuizInput } from './quiz';
import type {
  Article,
  AvatarConfig,
  Book,
  Bookmark,
  ClassInfo,
  Classmate,
  DailyLog,
  DailyLogInput,
  Habit,
  HabitCheck,
  LoginClassOption,
  MediaItem,
  NewArticleInput,
  AdminOverview,
  NewBookInput,
  NewNoteInput,
  Quiz,
  QuizAttempt,
  QuizResult,
  SaveQuizInput,
  NewMediaInput,
  NewReadingEntryInput,
  NewReviewInput,
  ReactionKind,
  ReadingAnswers,
  ReadingEntry,
  ReadingNote,
  Review,
  Session,
  StudentProfile,
  StudentSnapshot,
  TeacherSnapshot,
  TypingStats,
  WeeklyResponse,
  WeeklyTask,
} from './types';

const ROLE_KEY = 'rtc-supabase-role-v1';

type RoleHint =
  | { role: 'teacher' }
  | { role: 'student'; studentId: string; classId: string };

function readRoleHint(): RoleHint | null {
  try {
    const raw = localStorage.getItem(ROLE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RoleHint>;
    if (parsed.role === 'teacher') return { role: 'teacher' };
    if (
      parsed.role === 'student' &&
      typeof parsed.studentId === 'string' &&
      typeof parsed.classId === 'string'
    ) {
      return { role: 'student', studentId: parsed.studentId, classId: parsed.classId };
    }
    return null;
  } catch {
    return null;
  }
}

function saveRoleHint(hint: RoleHint): void {
  try {
    localStorage.setItem(ROLE_KEY, JSON.stringify(hint));
  } catch {
    // ignore storage failures
  }
}

function clearRoleHint(): void {
  try {
    localStorage.removeItem(ROLE_KEY);
  } catch {
    // ignore
  }
}

function isAnonymousUser(user: { is_anonymous?: boolean } | null | undefined): boolean {
  return Boolean(user?.is_anonymous);
}

function supabaseError(
  error: { message?: string; code?: string } | null | undefined,
  fallback: string,
): AppError {
  const original = (error?.message ?? '').trim();
  const text = original.toLowerCase();
  let message = original || fallback;
  let code: AppError['code'] = 'UNKNOWN';

  if (/invalid login credentials/.test(text)) {
    message = 'Электрондық пошта немесе құпиясөз дұрыс емес.';
    code = 'AUTH';
  } else if (/email not confirmed/.test(text)) {
    message = 'Электрондық поштаңызды растаңыз, содан кейін кіріңіз.';
    code = 'AUTH';
  } else if (/database error saving new user|signup_closed/.test(text)) {
    message = 'Жаңа мұғалім тіркеу әзірге жабық. Жүйе иесіне хабарласыңыз.';
    code = 'FORBIDDEN';
  } else if (/user is banned/.test(text)) {
    message = 'Бұл аккаунттың кіруі жабылған. Жүйе иесіне хабарласыңыз.';
    code = 'FORBIDDEN';
  } else if (/already registered|already been registered/.test(text)) {
    message = 'Бұл поштамен мұғалім тіркелгісі бар. Кіру бөліміне өтіңіз.';
    code = 'VALIDATION';
  } else if (/anonymous sign-ins? (are|is) disabled/.test(text)) {
    message =
      'Supabase жобасында анонимді кіру өшірілген. Authentication → Sign In / Providers бөлімінде Anonymous Sign-Ins қосыңыз.';
    code = 'AUTH';
  } else if (/jwt|not authenticated|invalid.*token|session.*(missing|expired)/.test(text)) {
    message = 'Сессия мерзімі өтіп кетті. Қайта кіріңіз.';
    code = 'AUTH';
  } else if (/duplicate key/.test(text)) {
    message = 'Бұл жазба бұрыннан бар.';
  } else if (/row-level security|permission denied/.test(text)) {
    message = 'Бұл әрекетке рұқсат жоқ.';
  }
  return new AppError(code, message);
}

function normalizeAvatar(value: unknown): AvatarConfig {
  const base: AvatarConfig = { ...DEFAULT_AVATAR };
  if (!value || typeof value !== 'object') return base;
  const raw = value as Record<string, unknown>;
  const keys: (keyof AvatarConfig)[] = ['hair', 'eyes', 'clothes', 'hat', 'accessory'];
  for (const key of keys) {
    if (typeof raw[key] === 'string') base[key] = raw[key] as string;
  }
  return base;
}

function mapAnswers(value: unknown): ReadingAnswers {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    hero: String(raw.hero ?? ''),
    favoriteMoment: String(raw.favoriteMoment ?? ''),
    wouldDo: String(raw.wouldDo ?? ''),
  };
}

function mapClassRow(row: any): ClassInfo {
  return {
    id: row.id,
    name: row.name,
    teacherId: row.teacher_id,
    goalBooks: Number(row.goal_books),
    leafCount: Number(row.leaf_count ?? 0),
    createdAt: row.created_at,
  };
}

function mapClassJson(raw: any): ClassInfo {
  return {
    id: raw.id,
    name: raw.name,
    teacherId: raw.teacherId ?? '',
    goalBooks: Number(raw.goalBooks),
    leafCount: Number(raw.leafCount ?? 0),
    createdAt: raw.createdAt,
  };
}

function mapStudentRow(row: any): StudentProfile {
  return {
    id: row.id,
    classId: row.class_id,
    fullName: row.full_name,
    avatar: normalizeAvatar(row.avatar),
    xp: Number(row.xp ?? 0),
    blocked: Boolean(row.blocked),
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at ?? null,
  };
}

function mapBookRow(row: any): Book {
  return {
    id: row.id,
    classId: row.class_id,
    title: row.title,
    author: row.author,
    pages: Number(row.pages),
    genre: row.genre,
    description: row.description ?? '',
    coverColor: row.cover_color ?? '#2F54EB',
    epubPath: row.epub_path,
    // Сайтпен бірге келетін kazneb кітаптары «builtin:» деп белгіленеді.
    staticUrl: typeof row.epub_path === 'string' && row.epub_path.startsWith('builtin:') ? row.epub_path : null,
    createdAt: row.created_at,
  };
}

function mapReadingEntryRow(row: any): ReadingEntry {
  return {
    id: row.id,
    classId: row.class_id,
    studentId: row.student_id,
    title: row.title,
    author: row.author,
    pages: Number(row.pages),
    genre: row.genre,
    answers: mapAnswers(row.answers),
    status: row.status,
    xpAwarded: Number(row.xp_awarded ?? 0),
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at ?? null,
  };
}

function mapReviewRow(row: any, reactions: any[]): Review {
  return {
    id: row.id,
    classId: row.class_id,
    studentId: row.student_id,
    bookId: row.book_id ?? null,
    bookTitle: row.book_title ?? '',
    title: row.title,
    body: row.body,
    status: row.status,
    typingStats: (row.typing_stats ?? null) as TypingStats | null,
    xpAwarded: Number(row.xp_awarded ?? 0),
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at ?? null,
    reactions: buildReactions(
      reactions.map((reaction) => ({
        reviewId: reaction.review_id,
        studentId: reaction.student_id,
        kind: reaction.kind,
      })),
      row.id,
    ),
  };
}

function mediaExtension(contentType: string): string {
  switch (contentType) {
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'audio/webm':
      return 'webm';
    case 'audio/ogg':
      return 'ogg';
    case 'audio/mp4':
    case 'audio/x-m4a':
      return 'm4a';
    case 'audio/mpeg':
      return 'mp3';
    default:
      return 'jpg';
  }
}

function mapMediaRow(row: any, imageUrl = ''): MediaItem {
  return {
    id: row.id,
    classId: row.class_id,
    studentId: row.student_id,
    kind: row.kind === 'audio' ? 'audio' : 'image',
    caption: row.caption,
    storagePath: row.storage_path ?? null,
    imageUrl,
    status: row.status,
    warningAck: Boolean(row.warning_ack),
    xpAwarded: Number(row.xp_awarded ?? 0),
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at ?? null,
  };
}

function mapDailyLogRow(row: any): DailyLog {
  return {
    id: row.id,
    classId: row.class_id,
    studentId: row.student_id,
    date: String(row.date).slice(0, 10),
    minutes: Number(row.minutes ?? 0),
    pages: Number(row.pages ?? 0),
    mood: row.mood === null || row.mood === undefined ? null : Number(row.mood),
    xpAwarded: Number(row.xp_awarded ?? 0),
    updatedAt: row.updated_at,
  };
}

function mapHabitRow(row: any): Habit {
  return {
    id: row.id,
    classId: row.class_id,
    studentId: row.student_id,
    title: row.title,
    createdAt: row.created_at,
  };
}

function mapHabitCheckRow(row: any): HabitCheck {
  return {
    habitId: row.habit_id,
    studentId: row.student_id,
    date: String(row.date).slice(0, 10),
    createdAt: row.created_at,
  };
}

function mapWeeklyTaskRow(row: any): WeeklyTask {
  return {
    id: row.id,
    classId: row.class_id,
    weekStart: String(row.week_start).slice(0, 10),
    prompt: row.prompt,
    createdAt: row.created_at,
  };
}

function mapWeeklyResponseRow(row: any): WeeklyResponse {
  return {
    id: row.id,
    classId: row.class_id,
    studentId: row.student_id,
    weekStart: String(row.week_start).slice(0, 10),
    prompt: row.prompt,
    body: row.body,
    xpAwarded: Number(row.xp_awarded ?? 0),
    createdAt: row.created_at,
  };
}

function mapArticleRow(row: any): Article {
  return {
    id: row.id,
    classId: row.class_id,
    studentId: row.student_id,
    bookId: row.book_id ?? null,
    title: row.title,
    body: row.body,
    status: row.status,
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at ?? null,
    submittedToUlanAt: row.submitted_to_ulan_at ?? null,
  };
}

function mapNoteRow(row: any): ReadingNote {
  return {
    id: row.id,
    classId: row.class_id,
    studentId: row.student_id,
    kind: row.kind,
    bookTitle: row.book_title ?? '',
    body: row.body ?? '',
    createdAt: row.created_at,
  };
}

function mapQuiz(raw: any): Quiz {
  const questions = Array.isArray(raw.questions) ? raw.questions : [];
  return {
    id: raw.id,
    classId: raw.class_id ?? raw.classId,
    title: raw.title ?? '',
    bookTitle: raw.book_title ?? raw.bookTitle ?? '',
    questions: questions.map((item: any) => ({
      text: String(item?.text ?? ''),
      options: Array.isArray(item?.options) ? item.options.map(String) : [],
      ...(typeof item?.correct === 'number' ? { correct: item.correct } : {}),
    })),
    createdAt: raw.created_at ?? raw.createdAt,
    updatedAt: raw.updated_at ?? raw.updatedAt,
  };
}

function mapAttemptRow(row: any): QuizAttempt {
  return {
    id: row.id,
    quizId: row.quiz_id,
    classId: row.class_id,
    studentId: row.student_id,
    answers: Array.isArray(row.answers) ? row.answers.map(Number) : [],
    score: Number(row.score ?? 0),
    total: Number(row.total ?? 0),
    xpAwarded: Number(row.xp_awarded ?? 0),
    createdAt: row.created_at,
  };
}

function mapProgressRow(row: any): StudentSnapshot['progress'][number] {
  return {
    studentId: row.student_id,
    bookId: row.book_id,
    percent: Number(row.percent ?? 0),
    cfi: row.cfi ?? null,
    bookmarks: Array.isArray(row.bookmarks) ? (row.bookmarks as Bookmark[]) : [],
    updatedAt: row.updated_at,
    completedAt: row.completed_at ?? null,
  };
}

function take<T>(result: { data: T | null; error: unknown }, errorMessage: string): T | null {
  if (result.error) {
    throw supabaseError(result.error as { message?: string; code?: string }, errorMessage);
  }
  return result.data;
}

export class SupabaseBackend implements Backend {
  readonly mode = 'supabase' as const;
  private readonly client = getSupabaseClient();
  private roleHint: RoleHint | null = readRoleHint();

  async init(): Promise<void> {
    // Auth state is restored from Supabase's persisted session.
  }

  private currentStudent(): { studentId: string; classId: string } {
    const hint = this.roleHint ?? readRoleHint();
    if (!hint || hint.role !== 'student') {
      throw new AppError('AUTH', 'Оқушы сессиясы табылмады. Қайта кіріңіз.');
    }
    return { studentId: hint.studentId, classId: hint.classId };
  }

  private rememberStudent(studentId: string, classId: string): void {
    this.roleHint = { role: 'student', studentId, classId };
    saveRoleHint(this.roleHint);
  }

  private async ensureAnonymousSession(): Promise<void> {
    const {
      data: { session },
    } = await this.client.auth.getSession();
    if (session?.user && isAnonymousUser(session.user)) return;
    if (session?.user) {
      const { error } = await this.client.auth.signOut();
      if (error) throw supabaseError(error, 'Алдыңғы сессияны жабу мүмкін болмады.');
    }
    this.roleHint = null;
    clearRoleHint();
    const { data, error } = await this.client.auth.signInAnonymously();
    if (error || !data.session) {
      throw supabaseError(error, 'Оқушы сессиясын ашу мүмкін болмады.');
    }
  }

  async getSession(): Promise<Session | null> {
    const {
      data: { session },
    } = await this.client.auth.getSession();
    if (!session?.user) return null;
    const hint = this.roleHint ?? readRoleHint();
    if (!hint) return null;
    if (hint.role === 'teacher') {
      if (isAnonymousUser(session.user)) return null;
      return {
        role: 'teacher',
        teacherId: session.user.id,
        email: session.user.email ?? '',
        name: String(session.user.user_metadata?.full_name ?? 'Мұғалім'),
      };
    }
    if (!isAnonymousUser(session.user)) return null;
    this.roleHint = hint;
    return { role: 'student', studentId: hint.studentId, classId: hint.classId };
  }

  async getLoginOptions(): Promise<LoginClassOption[]> {
    await this.ensureAnonymousSession();
    const { data, error } = await this.client.rpc('login_options');
    if (error) throw supabaseError(error, 'Сыныптар тізімін жүктеу мүмкін болмады.');
    return (data ?? []) as LoginClassOption[];
  }

  async registerTeacher(input: RegisterTeacherInput): Promise<{ needsEmailConfirmation: boolean }> {
    if (input.name.trim().length < 2) {
      throw new AppError('VALIDATION', 'Аты-жөніңізді толық жазыңыз.');
    }
    if (input.password.length < 8) {
      throw new AppError('VALIDATION', 'Құпиясөз кемінде 8 таңба болуы керек.');
    }
    const {
      data: { session: currentSession },
    } = await this.client.auth.getSession();
    if (currentSession?.user && isAnonymousUser(currentSession.user)) {
      await this.client.auth.signOut();
    }
    const { error } = await this.client.auth.signUp({
      email: input.email.trim().toLowerCase(),
      password: input.password,
      options: { data: { full_name: input.name.trim() } },
    });
    if (error) throw supabaseError(error, 'Тіркелу мүмкін болмады.');
    const {
      data: { session },
    } = await this.client.auth.getSession();
    if (session?.user && !isAnonymousUser(session.user)) {
      this.roleHint = { role: 'teacher' };
      saveRoleHint(this.roleHint);
      return { needsEmailConfirmation: false };
    }
    this.roleHint = null;
    clearRoleHint();
    return { needsEmailConfirmation: true };
  }

  async loginTeacher(email: string, password: string): Promise<void> {
    const { data, error } = await this.client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error || !data.session) throw supabaseError(error, 'Кіру мүмкін болмады.');
    this.roleHint = { role: 'teacher' };
    saveRoleHint(this.roleHint);
  }

  async loginStudent(classId: string, studentId: string, code: string, pin: string): Promise<void> {
    await this.ensureAnonymousSession();
    const { data, error } = await this.client.rpc('student_login', {
      p_class_id: classId,
      p_student_id: studentId,
      p_code: code.trim(),
      p_pin: pin.trim(),
    });
    if (error) {
      const parsed = supabaseError(error, 'Кіру мүмкін болмады.');
      if (/бұғатталған/i.test(error.message ?? '')) {
        throw new AppError('BLOCKED', error.message ?? parsed.message);
      }
      if (error.message) throw new AppError('AUTH', error.message);
      throw parsed;
    }
    const result = data as { studentId: string; classId: string; error?: string };
    if (result?.error) throw new AppError('AUTH', result.error);
    this.rememberStudent(result.studentId, result.classId);
  }

  async logout(): Promise<void> {
    await this.client.auth.signOut();
    this.roleHint = null;
    clearRoleHint();
  }

  private async resolveMediaUrls(items: MediaItem[]): Promise<MediaItem[]> {
    const paths = items
      .map((item) => item.storagePath)
      .filter((path): path is string => Boolean(path));
    if (paths.length === 0) return items;
    const { data, error } = await this.client.storage.from('media').createSignedUrls(paths, 3600);
    if (error || !data) return items;
    const urls = new Map<string, string>();
    for (const entry of data) {
      if (entry.path && entry.signedUrl) urls.set(entry.path, entry.signedUrl);
    }
    return items.map((item) =>
      item.storagePath ? { ...item, imageUrl: urls.get(item.storagePath) ?? item.imageUrl } : item,
    );
  }

  async getStudentSnapshot(): Promise<StudentSnapshot> {
    const meResult = await this.client.rpc('student_me');
    if (meResult.error || !meResult.data) {
      throw new AppError(
        'AUTH',
        'Оқушы сессиясы табылмады. Қайта кіріңіз.',
      );
    }
    const me = meResult.data as {
      student: any;
      classInfo: any;
      classmates: any[];
    };
    const classInfo = mapClassJson(me.classInfo);
    const student: StudentProfile = {
      id: me.student.id,
      classId: me.student.classId,
      fullName: me.student.fullName,
      avatar: normalizeAvatar(me.student.avatar),
      xp: Number(me.student.xp ?? 0),
      blocked: Boolean(me.student.blocked),
      createdAt: me.student.createdAt,
    };
    this.rememberStudent(student.id, classInfo.id);

    const classmates: Classmate[] = (me.classmates ?? []).map((mate) => ({
      id: mate.id,
      fullName: mate.fullName,
      avatar: normalizeAvatar(mate.avatar),
      xp: Number(mate.xp ?? 0),
    }));

    const weekStart = startOfWeekKey(qyzylordaDateKey());
    const [
      booksRes,
      entriesRes,
      reviewsRes,
      mediaRes,
      logsRes,
      habitsRes,
      checksRes,
      progressRes,
      taskRes,
      responseRes,
      articlesRes,
      notesRes,
      quizzesRes,
      attemptsRes,
    ] = await Promise.all([
      this.client.from('books').select('*').eq('class_id', classInfo.id),
      this.client.from('reading_entries').select('*').eq('student_id', student.id),
      this.client.from('reviews').select('*').eq('class_id', classInfo.id),
      this.client.from('media_items').select('*').eq('class_id', classInfo.id),
      this.client.from('daily_logs').select('*').eq('student_id', student.id).order('date'),
      this.client.from('habits').select('*').eq('student_id', student.id),
      this.client.from('habit_checks').select('*').eq('student_id', student.id),
      this.client.from('book_progress').select('*').eq('student_id', student.id),
      this.client
        .from('weekly_tasks')
        .select('*')
        .eq('class_id', classInfo.id)
        .eq('week_start', weekStart)
        .maybeSingle(),
      this.client
        .from('weekly_responses')
        .select('*')
        .eq('student_id', student.id)
        .eq('week_start', weekStart)
        .maybeSingle(),
      this.client.from('ulan_articles').select('*').eq('student_id', student.id),
      this.client.from('reading_notes').select('*').eq('student_id', student.id).order('created_at'),
      this.client.rpc('student_quizzes'),
      this.client.from('quiz_attempts').select('*').eq('student_id', student.id).order('created_at'),
    ]);
    const quizRows = (take(quizzesRes as any, 'Тесттерді жүктеу мүмкін болмады.') ?? []) as any[];
    const attemptRows = (take(attemptsRes, 'Тест нәтижелерін жүктеу мүмкін болмады.') ?? []) as any[];
    const noteRows = (take(notesRes, 'Тапсырмаларды жүктеу мүмкін болмады.') ?? []) as any[];

    const bookRows = (take(booksRes, 'Кітаптарды жүктеу мүмкін болмады.') ?? []) as any[];
    const entryRows =
      (take(entriesRes, 'Кітап жазбаларын жүктеу мүмкін болмады.') ?? []) as any[];
    const reviewRows = (take(reviewsRes, 'Пікірлерді жүктеу мүмкін болмады.') ?? []) as any[];
    const mediaRows = (take(mediaRes, 'Суреттерді жүктеу мүмкін болмады.') ?? []) as any[];
    const logRows = (take(logsRes, 'Оқу күнделігін жүктеу мүмкін болмады.') ?? []) as any[];
    const habitRows = (take(habitsRes, 'Әдеттерді жүктеу мүмкін болмады.') ?? []) as any[];
    const checkRows = (take(checksRes, 'Әдет белгілерін жүктеу мүмкін болмады.') ?? []) as any[];
    const progressRows =
      (take(progressRes, 'Оқу барысын жүктеу мүмкін болмады.') ?? []) as any[];
    const articleRows = (take(articlesRes, 'Мақалаларды жүктеу мүмкін болмады.') ?? []) as any[];
    const taskRow = take(taskRes, 'Апталық тапсырманы жүктеу мүмкін болмады.') as any | null;
    const responseRow = take(
      responseRes,
      'Апталық жауапты жүктеу мүмкін болмады.',
    ) as any | null;

    const approvedReviewIds = reviewRows
      .filter((row) => row.status === 'approved')
      .map((row) => row.id);
    let reactionRows: any[] = [];
    if (approvedReviewIds.length > 0) {
      const reactionResult = await this.client
        .from('review_reactions')
        .select('*')
        .in('review_id', approvedReviewIds);
      reactionRows = (take(reactionResult, 'Реакцияларды жүктеу мүмкін болмады.') ?? []) as any[];
    }

    const media = await this.resolveMediaUrls(mediaRows.map((row) => mapMediaRow(row)));

    return {
      student,
      classInfo,
      classmates,
      books: bookRows.map(mapBookRow),
      readingEntries: entryRows.map(mapReadingEntryRow),
      reviews: reviewRows.map((row) => mapReviewRow(row, reactionRows)),
      media,
      dailyLogs: logRows.map(mapDailyLogRow),
      habits: habitRows.map(mapHabitRow),
      habitChecks: checkRows.map(mapHabitCheckRow),
      progress: progressRows.map(mapProgressRow),
      weeklyTask: taskRow ? mapWeeklyTaskRow(taskRow) : null,
      weeklyResponse: responseRow ? mapWeeklyResponseRow(responseRow) : null,
      articles: articleRows.map(mapArticleRow),
      notes: noteRows.map(mapNoteRow),
      quizzes: quizRows.map(mapQuiz),
      quizAttempts: attemptRows.map(mapAttemptRow),
    };
  }

  async getTeacherSnapshot(): Promise<TeacherSnapshot> {
    const {
      data: userData,
      error: userError,
    } = await this.client.auth.getUser();
    if (userError || !userData.user) {
      throw new AppError('AUTH', 'Мұғалім сессиясы табылмады. Қайта кіріңіз.');
    }
    const user = userData.user;
    const classesResult = await this.client
      .from('classes')
      .select('*')
      .eq('teacher_id', user.id)
      .order('created_at');
    const classRows = (take(classesResult, 'Сыныптарды жүктеу мүмкін болмады.') ?? []) as any[];
    const classes = classRows.map(mapClassRow);
    const classIds = classes.map((item) => item.id);
    const teacher = {
      id: user.id,
      name: String(user.user_metadata?.full_name ?? 'Мұғалім'),
      email: user.email ?? '',
    };
    if (classIds.length === 0) {
      return {
        teacher,
        classes: [],
        students: [],
        books: [],
        readingEntries: [],
        reviews: [],
        media: [],
        dailyLogs: [],
        habits: [],
        weeklyTasks: [],
        weeklyResponses: [],
        articles: [],
        progress: [],
        notes: [],
        quizzes: [],
        quizAttempts: [],
        pins: {},
      };
    }

    const [
      studentsRes,
      booksRes,
      entriesRes,
      reviewsRes,
      mediaRes,
      logsRes,
      habitsRes,
      tasksRes,
      responsesRes,
      articlesRes,
      notesRes,
      quizzesRes,
      attemptsRes,
      pinsRes,
    ] = await Promise.all([
      this.client.from('students').select('*').in('class_id', classIds),
      this.client.from('books').select('*').in('class_id', classIds),
      this.client.from('reading_entries').select('*').in('class_id', classIds),
      this.client.from('reviews').select('*').in('class_id', classIds),
      this.client.from('media_items').select('*').in('class_id', classIds),
      this.client.from('daily_logs').select('*').in('class_id', classIds),
      this.client.from('habits').select('*').in('class_id', classIds),
      this.client.from('weekly_tasks').select('*').in('class_id', classIds),
      this.client.from('weekly_responses').select('*').in('class_id', classIds),
      this.client.from('ulan_articles').select('*').in('class_id', classIds),
      this.client.from('reading_notes').select('*').in('class_id', classIds).order('created_at'),
      this.client.from('quizzes').select('*').in('class_id', classIds).order('created_at'),
      this.client.from('quiz_attempts').select('*').in('class_id', classIds).order('created_at'),
      this.client.from('student_pins').select('student_id, pin').in('class_id', classIds),
    ]);
    const pinRows = (take(pinsRes, 'Оқушы кодтарын жүктеу мүмкін болмады.') ?? []) as any[];
    const quizRows = (take(quizzesRes, 'Тесттерді жүктеу мүмкін болмады.') ?? []) as any[];
    const attemptRows = (take(attemptsRes, 'Тест нәтижелерін жүктеу мүмкін болмады.') ?? []) as any[];
    const noteRows = (take(notesRes, 'Тапсырмаларды жүктеу мүмкін болмады.') ?? []) as any[];

    const studentsRows =
      (take(studentsRes, 'Оқушыларды жүктеу мүмкін болмады.') ?? []) as any[];
    const bookRows = (take(booksRes, 'Кітаптарды жүктеу мүмкін болмады.') ?? []) as any[];
    const entryRows =
      (take(entriesRes, 'Кітап жазбаларын жүктеу мүмкін болмады.') ?? []) as any[];
    const reviewRows = (take(reviewsRes, 'Пікірлерді жүктеу мүмкін болмады.') ?? []) as any[];
    const mediaRows = (take(mediaRes, 'Суреттерді жүктеу мүмкін болмады.') ?? []) as any[];
    const logRows = (take(logsRes, 'Оқу күнделігін жүктеу мүмкін болмады.') ?? []) as any[];
    const habitRows = (take(habitsRes, 'Әдеттерді жүктеу мүмкін болмады.') ?? []) as any[];
    const taskRows = (take(tasksRes, 'Апталық тапсырмаларды жүктеу мүмкін болмады.') ?? []) as any[];
    const responseRows =
      (take(responsesRes, 'Апталық жауаптарды жүктеу мүмкін болмады.') ?? []) as any[];
    const articleRows = (take(articlesRes, 'Мақалаларды жүктеу мүмкін болмады.') ?? []) as any[];

    const bookIds = bookRows.map((row) => row.id);
    let progressRows: any[] = [];
    if (bookIds.length > 0) {
      const progressResult = await this.client
        .from('book_progress')
        .select('*')
        .in('book_id', bookIds);
      progressRows = (take(progressResult, 'Оқу барысын жүктеу мүмкін болмады.') ?? []) as any[];
    }

    const reviewIds = reviewRows.map((row) => row.id);
    let reactionRows: any[] = [];
    if (reviewIds.length > 0) {
      const reactionResult = await this.client
        .from('review_reactions')
        .select('*')
        .in('review_id', reviewIds);
      reactionRows = (take(reactionResult, 'Реакцияларды жүктеу мүмкін болмады.') ?? []) as any[];
    }

    const media = await this.resolveMediaUrls(mediaRows.map((row) => mapMediaRow(row)));

    return {
      teacher,
      classes,
      students: studentsRows.map(mapStudentRow),
      books: bookRows.map(mapBookRow),
      readingEntries: entryRows.map(mapReadingEntryRow),
      reviews: reviewRows.map((row) => mapReviewRow(row, reactionRows)),
      media,
      dailyLogs: logRows.map(mapDailyLogRow),
      habits: habitRows.map(mapHabitRow),
      weeklyTasks: taskRows.map(mapWeeklyTaskRow),
      weeklyResponses: responseRows.map(mapWeeklyResponseRow),
      articles: articleRows.map(mapArticleRow),
      progress: progressRows.map(mapProgressRow),
      notes: noteRows.map(mapNoteRow),
      quizzes: quizRows.map(mapQuiz),
      quizAttempts: attemptRows.map(mapAttemptRow),
      pins: Object.fromEntries(pinRows.map((row) => [row.student_id, row.pin])),
    };
  }

  async updateAvatar(avatar: AvatarConfig): Promise<void> {
    const { error } = await this.client.rpc('set_student_avatar', { p_avatar: avatar });
    if (error) {
      throw new AppError('FORBIDDEN', error.message || 'Аватарды сақтау мүмкін болмады.');
    }
  }

  async saveDailyLog(input: DailyLogInput): Promise<void> {
    const { studentId, classId } = this.currentStudent();
    const { error } = await this.client.from('daily_logs').upsert(
      {
        class_id: classId,
        student_id: studentId,
        date: input.date,
        minutes: input.minutes,
        pages: input.pages,
        mood: input.mood,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'student_id,date' },
    );
    if (error) throw supabaseError(error, 'Оқу күнделігін сақтау мүмкін болмады.');
  }

  async addReadingSession(minutes: number, pages: number): Promise<void> {
    const { studentId } = this.currentStudent();
    const safeMinutes = Math.max(0, Math.round(minutes));
    const safePages = Math.max(0, Math.round(pages));
    if (safeMinutes === 0 && safePages === 0) return;
    const today = qyzylordaDateKey();
    const existingResult = await this.client
      .from('daily_logs')
      .select('minutes,pages,mood')
      .eq('student_id', studentId)
      .eq('date', today)
      .maybeSingle();
    const existing = take(existingResult, 'Бүгінгі оқу жазбасын оқу мүмкін болмады.') as any | null;
    await this.saveDailyLog({
      date: today,
      minutes: Math.min(600, Number(existing?.minutes ?? 0) + safeMinutes),
      pages: Math.min(500, Number(existing?.pages ?? 0) + safePages),
      mood: existing?.mood ?? null,
    });
  }

  async saveProgress(input: {
    bookId: string;
    percent: number;
    cfi: string | null;
    bookmarks: Bookmark[];
  }): Promise<void> {
    const { studentId } = this.currentStudent();
    const { error } = await this.client.from('book_progress').upsert(
      {
        student_id: studentId,
        book_id: input.bookId,
        percent: Math.min(100, Math.max(0, input.percent)),
        cfi: input.cfi,
        bookmarks: input.bookmarks,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'student_id,book_id' },
    );
    if (error) throw supabaseError(error, 'Оқу барысын сақтау мүмкін болмады.');
  }

  async submitReadingEntry(input: NewReadingEntryInput): Promise<void> {
    const { studentId, classId } = this.currentStudent();
    const { error } = await this.client.from('reading_entries').insert({
      class_id: classId,
      student_id: studentId,
      title: input.title,
      author: input.author,
      pages: input.pages,
      genre: input.genre,
      answers: input.answers,
      status: 'pending',
      xp_awarded: 0,
    });
    if (error) throw supabaseError(error, 'Кітап жазбасын жіберу мүмкін болмады.');
  }

  async submitReview(input: NewReviewInput): Promise<void> {
    const { studentId, classId } = this.currentStudent();
    const { error } = await this.client.from('reviews').insert({
      class_id: classId,
      student_id: studentId,
      book_id: input.bookId,
      book_title: input.bookTitle,
      title: input.title,
      body: input.body,
      status: 'pending',
      typing_stats: input.typingStats,
      xp_awarded: 0,
    });
    if (error) throw supabaseError(error, 'Пікірді жіберу мүмкін болмады.');
  }

  async toggleReaction(reviewId: string, kind: ReactionKind): Promise<void> {
    const { studentId } = this.currentStudent();
    const existingResult = await this.client
      .from('review_reactions')
      .select('review_id')
      .match({ review_id: reviewId, student_id: studentId, kind })
      .maybeSingle();
    const existing = take(existingResult, 'Реакцияны тексеру мүмкін болмады.');
    if (existing) {
      const { error } = await this.client
        .from('review_reactions')
        .delete()
        .match({ review_id: reviewId, student_id: studentId, kind });
      if (error) throw supabaseError(error, 'Реакцияны жою мүмкін болмады.');
    } else {
      const { error } = await this.client.from('review_reactions').insert({
        review_id: reviewId,
        student_id: studentId,
        kind,
      });
      if (error) throw supabaseError(error, 'Реакция қосу мүмкін болмады.');
    }
  }

  async submitMedia(input: NewMediaInput): Promise<void> {
    const { studentId, classId } = this.currentStudent();
    const kind = input.kind ?? (input.blob.type.startsWith('audio/') ? 'audio' : 'image');
    const contentType = (input.blob.type || (kind === 'audio' ? 'audio/webm' : 'image/jpeg')).split(';')[0];
    const extension = mediaExtension(contentType);
    const path = `${studentId}/${randomId()}.${extension}`;
    const { error: uploadError } = await this.client.storage
      .from('media')
      .upload(path, input.blob, { contentType, upsert: false });
    if (uploadError) throw supabaseError(uploadError, 'Суретті жүктеу мүмкін болмады.');
    const { error } = await this.client.from('media_items').insert({
      class_id: classId,
      student_id: studentId,
      caption: input.caption,
      kind,
      storage_path: path,
      status: 'pending',
      warning_ack: true,
      xp_awarded: 0,
    });
    if (error) {
      await this.client.storage.from('media').remove([path]);
      throw supabaseError(error, 'Сурет туралы ақпаратты сақтау мүмкін болмады.');
    }
  }

  async saveWeeklyResponse(prompt: string, body: string): Promise<void> {
    const { studentId, classId } = this.currentStudent();
    const { error } = await this.client.from('weekly_responses').insert({
      class_id: classId,
      student_id: studentId,
      week_start: startOfWeekKey(qyzylordaDateKey()),
      prompt,
      body,
    });
    if (error) throw supabaseError(error, 'Апталық тапсырманы сақтау мүмкін болмады.');
  }

  async addHabit(title: string): Promise<void> {
    const { studentId, classId } = this.currentStudent();
    const existingResult = await this.client
      .from('habits')
      .select('title')
      .eq('student_id', studentId);
    const existing = (take(existingResult, 'Әдеттерді тексеру мүмкін болмады.') ?? []) as any[];
    if (
      existing.some(
        (habit) =>
          String(habit.title).toLocaleLowerCase('kk') === title.trim().toLocaleLowerCase('kk'),
      )
    ) {
      throw new AppError('VALIDATION', 'Бұл әдет тізімде бар.');
    }
    const { error } = await this.client.from('habits').insert({
      class_id: classId,
      student_id: studentId,
      title: title.trim(),
    });
    if (error) throw supabaseError(error, 'Әдетті қосу мүмкін болмады.');
  }

  async deleteHabit(habitId: string): Promise<void> {
    const { studentId } = this.currentStudent();
    const { error } = await this.client
      .from('habits')
      .delete()
      .eq('id', habitId)
      .eq('student_id', studentId);
    if (error) throw supabaseError(error, 'Әдетті жою мүмкін болмады.');
  }

  async toggleHabitCheck(habitId: string, date: string): Promise<void> {
    const { studentId } = this.currentStudent();
    const existingResult = await this.client
      .from('habit_checks')
      .select('habit_id')
      .match({ habit_id: habitId, date })
      .maybeSingle();
    const existing = take(existingResult, 'Әдет белгісін тексеру мүмкін болмады.');
    if (existing) {
      const { error } = await this.client
        .from('habit_checks')
        .delete()
        .match({ habit_id: habitId, date });
      if (error) throw supabaseError(error, 'Белгіні өшіру мүмкін болмады.');
    } else {
      const { error } = await this.client.from('habit_checks').insert({
        habit_id: habitId,
        student_id: studentId,
        date,
      });
      if (error) throw supabaseError(error, 'Белгі қою мүмкін болмады.');
    }
  }

  async submitArticle(input: NewArticleInput): Promise<void> {
    const { studentId, classId } = this.currentStudent();
    const { error } = await this.client.from('ulan_articles').insert({
      class_id: classId,
      student_id: studentId,
      book_id: input.bookId,
      title: input.title,
      body: input.body,
      status: 'pending',
    });
    if (error) throw supabaseError(error, 'Мақаланы жіберу мүмкін болмады.');
  }

  async markArticleSubmittedToUlan(articleId: string): Promise<void> {
    const { data, error } = await this.client.rpc('submit_article_to_ulan', {
      p_article_id: articleId,
    });
    if (error) throw supabaseError(error, 'Мақаланы белгілеу мүмкін болмады.');
    if (!data) {
      throw new AppError('FORBIDDEN', 'Тек бекітілген мақаланы ғана Ұланға жіберуге болады.');
    }
  }

  async createClass(name: string, code: string, goalBooks = 20): Promise<string> {
    const { data, error } = await this.client.rpc('teacher_create_class', {
      p_name: name,
      p_code: code,
      p_goal_books: goalBooks,
    });
    if (error) {
      throw new AppError('VALIDATION', error.message || 'Сынып құру мүмкін болмады.');
    }
    return String(data);
  }

  async setClassCode(classId: string, code: string): Promise<void> {
    const { error } = await this.client.rpc('set_class_code', {
      p_class_id: classId,
      p_code: code,
    });
    if (error) {
      throw new AppError('VALIDATION', error.message || 'Құпиясөзді ауыстыру мүмкін болмады.');
    }
  }

  async addStudent(classId: string, fullName: string): Promise<void> {
    const existingResult = await this.client
      .from('students')
      .select('full_name')
      .eq('class_id', classId);
    const existing = (take(existingResult, 'Оқушылар тізімін тексеру мүмкін болмады.') ??
      []) as any[];
    if (
      existing.some(
        (student) =>
          String(student.full_name).trim().toLocaleLowerCase('kk') ===
          fullName.trim().toLocaleLowerCase('kk'),
      )
    ) {
      throw new AppError('VALIDATION', 'Бұл аты-жөн тізімде бар.');
    }
    const { error } = await this.client.from('students').insert({
      class_id: classId,
      full_name: fullName,
    });
    if (error) {
      throw supabaseError(error, 'Оқушыны қосу мүмкін болмады.');
    }
  }

  async deleteStudent(studentId: string): Promise<void> {
    const { error } = await this.client.from('students').delete().eq('id', studentId);
    if (error) throw supabaseError(error, 'Оқушыны жою мүмкін болмады.');
  }

  async addNote(input: NewNoteInput): Promise<void> {
    const { studentId, classId } = this.currentStudent();
    const { error } = await this.client.from('reading_notes').insert({
      class_id: classId,
      student_id: studentId,
      kind: input.kind,
      book_title: input.bookTitle.trim().slice(0, 160),
      body: input.body.trim(),
    });
    if (error) throw supabaseError(error, 'Жазбаны сақтау мүмкін болмады.');
  }

  async deleteNote(noteId: string): Promise<void> {
    const { studentId } = this.currentStudent();
    const { error } = await this.client
      .from('reading_notes')
      .delete()
      .eq('id', noteId)
      .eq('student_id', studentId);
    if (error) throw supabaseError(error, 'Жазбаны өшіру мүмкін болмады.');
  }

  async submitQuiz(quizId: string, answers: number[]): Promise<QuizResult> {
    const { data, error } = await this.client.rpc('submit_quiz', {
      p_quiz_id: quizId,
      p_answers: answers,
    });
    if (error || !data) throw supabaseError(error, 'Тестті жіберу мүмкін болмады.');
    const raw = data as any;
    return { score: Number(raw.score ?? 0), total: Number(raw.total ?? 0), xp: Number(raw.xp ?? 0) };
  }

  async saveQuiz(input: SaveQuizInput): Promise<void> {
    const clean = cleanQuizInput(input);
    const row = {
      class_id: clean.classId,
      title: clean.title,
      book_title: clean.bookTitle,
      questions: clean.questions,
      updated_at: new Date().toISOString(),
    };
    const { error } = clean.id
      ? await this.client.from('quizzes').update(row).eq('id', clean.id)
      : await this.client.from('quizzes').insert(row);
    if (error) throw supabaseError(error, 'Тестті сақтау мүмкін болмады.');
  }

  async deleteQuiz(quizId: string): Promise<void> {
    const { error } = await this.client.from('quizzes').delete().eq('id', quizId);
    if (error) throw supabaseError(error, 'Тестті өшіру мүмкін болмады.');
  }

  async isAdmin(): Promise<boolean> {
    const { data, error } = await this.client.rpc('admin_is');
    if (error) return false;
    return data === true;
  }

  async getAdminOverview(): Promise<AdminOverview> {
    const { data, error } = await this.client.rpc('admin_overview');
    if (error || !data) throw supabaseError(error, 'Әкімші деректерін жүктеу мүмкін болмады.');
    const raw = data as any;
    return {
      signupOpen: Boolean(raw.signupOpen),
      totals: {
        teachers: Number(raw.totals?.teachers ?? 0),
        classes: Number(raw.totals?.classes ?? 0),
        students: Number(raw.totals?.students ?? 0),
        readingEntries: Number(raw.totals?.readingEntries ?? 0),
        reviews: Number(raw.totals?.reviews ?? 0),
        notes: Number(raw.totals?.notes ?? 0),
        finishedBooks: Number(raw.totals?.finishedBooks ?? 0),
      },
      teachers: ((raw.teachers ?? []) as any[]).map((t) => ({
        id: t.id,
        email: t.email ?? '',
        name: t.name ?? '',
        createdAt: t.createdAt,
        lastSignInAt: t.lastSignInAt ?? null,
        blocked: Boolean(t.blocked),
        classCount: Number(t.classCount ?? 0),
        studentCount: Number(t.studentCount ?? 0),
      })),
    };
  }

  async adminSetTeacherBlocked(userId: string, blocked: boolean): Promise<void> {
    const { error } = await this.client.rpc('admin_set_teacher_blocked', {
      p_user_id: userId,
      p_blocked: blocked,
    });
    if (error) throw supabaseError(error, 'Мұғалімнің кіруін өзгерту мүмкін болмады.');
  }

  async adminDeleteTeacher(userId: string): Promise<void> {
    const { error } = await this.client.rpc('admin_delete_teacher', { p_user_id: userId });
    if (error) throw supabaseError(error, 'Мұғалімді өшіру мүмкін болмады.');
  }

  async adminSetSignupOpen(open: boolean): Promise<void> {
    const { error } = await this.client.rpc('admin_set_signup_open', { p_open: open });
    if (error) throw supabaseError(error, 'Тіркелу баптауын өзгерту мүмкін болмады.');
  }

  async resetStudentPin(studentId: string): Promise<string> {
    const { data, error } = await this.client.rpc('teacher_reset_pin', { p_student_id: studentId });
    if (error || !data) throw supabaseError(error, 'Жаңа код жасау мүмкін болмады.');
    return String(data);
  }

  async setStudentBlocked(studentId: string, blocked: boolean): Promise<void> {
    const { error } = await this.client
      .from('students')
      .update({ blocked })
      .eq('id', studentId);
    if (error) throw supabaseError(error, 'Оқушы кіруін өзгерту мүмкін болмады.');
  }

  async setClassGoal(classId: string, goalBooks: number): Promise<void> {
    const { error } = await this.client
      .from('classes')
      .update({ goal_books: goalBooks })
      .eq('id', classId);
    if (error) throw supabaseError(error, 'Сынып мақсатын сақтау мүмкін болмады.');
  }

  async setWeeklyTask(classId: string, prompt: string): Promise<void> {
    const { error } = await this.client.from('weekly_tasks').upsert(
      {
        class_id: classId,
        week_start: startOfWeekKey(qyzylordaDateKey()),
        prompt,
      },
      { onConflict: 'class_id,week_start' },
    );
    if (error) throw supabaseError(error, 'Апталық тапсырманы сақтау мүмкін болмады.');
  }

  private async setModerationStatus(
    table: 'reviews' | 'media_items' | 'reading_entries' | 'ulan_articles',
    id: string,
    status: ReviewDecision,
    errorMessage: string,
  ): Promise<void> {
    const { error } = await this.client
      .from(table)
      .update({ status, reviewed_at: new Date().toISOString() })
      .eq('id', id);
    if (error) throw supabaseError(error, errorMessage);
  }

  async setReviewStatus(id: string, status: ReviewDecision): Promise<void> {
    await this.setModerationStatus('reviews', id, status, 'Пікір мәртебесін өзгерту мүмкін болмады.');
  }

  async setMediaStatus(id: string, status: ReviewDecision): Promise<void> {
    await this.setModerationStatus('media_items', id, status, 'Сурет мәртебесін өзгерту мүмкін болмады.');
  }

  async setReadingEntryStatus(id: string, status: ReviewDecision): Promise<void> {
    await this.setModerationStatus(
      'reading_entries',
      id,
      status,
      'Кітап жазбасының мәртебесін өзгерту мүмкін болмады.',
    );
  }

  async setArticleStatus(id: string, status: ReviewDecision): Promise<void> {
    await this.setModerationStatus('ulan_articles', id, status, 'Мақала мәртебесін өзгерту мүмкін болмады.');
  }

  async addBook(input: NewBookInput): Promise<void> {
    const {
      data: userData,
      error: userError,
    } = await this.client.auth.getUser();
    if (userError || !userData.user) {
      throw new AppError('AUTH', 'Мұғалім сессиясы табылмады.');
    }
    const nameCode = Array.from(input.title).reduce((sum, char) => sum + char.charCodeAt(0), 0);
    const { error } = await this.client.from('books').insert({
      class_id: input.classId,
      title: input.title,
      author: input.author,
      pages: input.pages,
      genre: input.genre,
      description: input.description,
      cover_color: COVER_COLORS[nameCode % COVER_COLORS.length],
      epub_path: null,
      created_by: userData.user.id,
    });
    if (error) throw supabaseError(error, 'Кітапты тізімге қосу мүмкін болмады.');
  }

  async deleteBook(bookId: string): Promise<void> {
    const bookResult = await this.client
      .from('books')
      .select('epub_path')
      .eq('id', bookId)
      .maybeSingle();
    const book = take(bookResult, 'Кітапты табу мүмкін болмады.') as any | null;
    if (!book) throw new AppError('NOT_FOUND', 'Кітап табылмады.');
    const { error } = await this.client.from('books').delete().eq('id', bookId);
    if (error) throw supabaseError(error, 'Кітапты жою мүмкін болмады.');
  }
}
