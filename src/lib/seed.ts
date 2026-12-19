import { BOOK_POINTS, DEFAULT_AVATAR } from './constants';
import { hashSecret } from './crypto';
import { addDays, localDateKey, startOfWeekKey } from './date';
import { DEMO_INFO } from './demo';
import type {
  Article,
  AvatarConfig,
  Book,
  BookProgress,
  DailyLog,
  Habit,
  HabitCheck,
  ReadingAnswers,
  ReadingEntry,
  ReadingNote,
  Quiz,
  QuizAttempt,
  StudentProfile,
  WeeklyResponse,
  WeeklyTask,
} from './types';
import { xpForBook, xpForDailyPages, xpForReview } from './progress';
import type {
  LocalClass,
  LocalMedia,
  LocalReview,
  LocalState,
  LocalTeacher,
} from './localTypes';

const CLASS_ID = 'class-5a-demo';
const BOOK_FAIRY = 'book-taza-bulak';
const BOOK_POEM = 'book-attyn-syny';

function isoDaysAgo(days: number, hour = 18, minute = 0): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

function student(
  id: string,
  fullName: string,
  avatar: AvatarConfig,
  xp = 0,
): StudentProfile {
  return {
    id,
    classId: CLASS_ID,
    fullName,
    avatar,
    xp,
    blocked: false,
    createdAt: isoDaysAgo(60, 10),
  };
}

interface RecentLogSpec {
  days: number[];
  pages: number[];
  minutes: number[];
  moods: number[];
}

function recentLogs(
  studentId: string,
  spec: RecentLogSpec,
  today: string,
): DailyLog[] {
  return spec.days.map((daysAgo, index) => {
    const pages = spec.pages[index];
    return {
      id: `log-${studentId}-${daysAgo}`,
      classId: CLASS_ID,
      studentId,
      date: addDays(today, -daysAgo),
      minutes: spec.minutes[index],
      pages,
      mood: spec.moods[index],
      xpAwarded: xpForDailyPages(pages),
      updatedAt: isoDaysAgo(daysAgo, 19),
    };
  });
}

function historyLogs(
  studentId: string,
  count: number,
  pages: number,
  minutes: number,
  today: string,
): DailyLog[] {
  const result: DailyLog[] = [];
  for (let i = 0; i < count; i += 1) {
    const daysAgo = 9 + i * 3;
    const date = addDays(today, -daysAgo);
    result.push({
      id: `hist-${studentId}-${i}`,
      classId: CLASS_ID,
      studentId,
      date,
      minutes,
      pages,
      mood: (i % 5) + 1,
      xpAwarded: xpForDailyPages(pages),
      updatedAt: isoDaysAgo(daysAgo, 18),
    });
  }
  return result;
}

function entry(
  id: string,
  studentId: string,
  title: string,
  author: string,
  pages: number,
  genre: ReadingEntry['genre'],
  answers: ReadingAnswers,
  status: ReadingEntry['status'],
  createdDaysAgo: number,
  approvedDaysAgo?: number,
): ReadingEntry {
  return {
    id,
    classId: CLASS_ID,
    studentId,
    title,
    author,
    pages,
    genre,
    answers,
    status,
    xpAwarded: status === 'approved' ? xpForBook(pages) : 0,
    createdAt: isoDaysAgo(createdDaysAgo, 17),
    reviewedAt:
      status === 'pending' || approvedDaysAgo === undefined
        ? null
        : isoDaysAgo(approvedDaysAgo, 12),
  };
}

const answers = (
  hero: string,
  favoriteMoment: string,
  wouldDo: string,
): ReadingAnswers => ({ hero, favoriteMoment, wouldDo });

function review(
  id: string,
  studentId: string,
  bookId: string | null,
  bookTitle: string,
  title: string,
  body: string,
  status: LocalReview['status'],
  createdDaysAgo: number,
  approvedDaysAgo?: number,
  typingStats: LocalReview['typingStats'] = null,
): LocalReview {
  return {
    id,
    classId: CLASS_ID,
    studentId,
    bookId,
    bookTitle,
    title,
    body,
    status,
    typingStats,
    xpAwarded: status === 'approved' ? xpForReview(body) : 0,
    createdAt: isoDaysAgo(createdDaysAgo, 16),
    reviewedAt:
      status === 'pending' || approvedDaysAgo === undefined
        ? null
        : isoDaysAgo(approvedDaysAgo, 11),
  };
}

function media(
  id: string,
  studentId: string,
  caption: string,
  status: LocalMedia['status'],
  createdDaysAgo: number,
  reviewedDaysAgo?: number,
): LocalMedia {
  return {
    id,
    classId: CLASS_ID,
    studentId,
    kind: 'image',
    caption,
    storagePath: null,
    status,
    warningAck: true,
    xpAwarded: status === 'approved' ? BOOK_POINTS.media : 0,
    createdAt: isoDaysAgo(createdDaysAgo, 15),
    reviewedAt:
      status === 'pending' || reviewedDaysAgo === undefined
        ? null
        : isoDaysAgo(reviewedDaysAgo, 10),
  };
}

function progress(
  studentId: string,
  bookId: string,
  percent: number,
  completedDaysAgo: number | null,
  updatedDaysAgo: number,
): BookProgress {
  return {
    studentId,
    bookId,
    percent,
    cfi: null,
    bookmarks: [],
    updatedAt: isoDaysAgo(updatedDaysAgo, 20),
    completedAt: completedDaysAgo === null ? null : isoDaysAgo(completedDaysAgo, 20),
  };
}

export interface SeedResult {
  state: LocalState;
  mediaBlobs: Map<string, Blob>;
}

export async function createSeed(): Promise<SeedResult> {
  const today = localDateKey();
  const teacherSecret = await hashSecret(DEMO_INFO.teacherPassword);
  const classSecret = await hashSecret(DEMO_INFO.classCode);

  const teacher: LocalTeacher = {
    id: 'teacher-demo-aigul',
    name: DEMO_INFO.teacherName,
    email: DEMO_INFO.teacherEmail,
    passwordHash: teacherSecret.hash,
    passwordSalt: teacherSecret.salt,
    createdAt: isoDaysAgo(90, 9),
  };

  const localClass: LocalClass = {
    id: CLASS_ID,
    name: DEMO_INFO.className,
    teacherId: teacher.id,
    goalBooks: 20,
    leafCount: 0,
    createdAt: isoDaysAgo(60, 9),
    codeHash: classSecret.hash,
    codeSalt: classSecret.salt,
  };

  const students: StudentProfile[] = [
    student('st-1', 'Айша Нұрланқызы', {
      hair: 'hair-3',
      eyes: 'eyes-2',
      clothes: 'clothes-2',
      hat: 'hat-2',
      accessory: 'accessory-1',
    }),
    student('st-2', 'Диана Ерболқызы', {
      hair: 'hair-2',
      eyes: 'eyes-2',
      clothes: 'clothes-2',
      hat: 'none',
      accessory: 'accessory-1',
    }),
    student('st-3', 'Аяулым Бауыржанқызы', {
      hair: 'hair-3',
      eyes: 'eyes-1',
      clothes: 'clothes-2',
      hat: 'none',
      accessory: 'none',
    }),
    student('st-4', 'Дархан Оспанұлы', {
      hair: 'hair-2',
      eyes: 'eyes-1',
      clothes: 'clothes-1',
      hat: 'hat-1',
      accessory: 'none',
    }),
    student('st-5', 'Абылай Серікұлы', {
      hair: 'hair-1',
      eyes: 'eyes-2',
      clothes: 'clothes-2',
      hat: 'none',
      accessory: 'accessory-1',
    }),
    student('st-6', 'Аружан Талғатқызы', {
      hair: 'hair-1',
      eyes: 'eyes-2',
      clothes: 'clothes-2',
      hat: 'hat-1',
      accessory: 'none',
    }),
    student('st-7', 'Нұрдәулет Асқарұлы', { ...DEFAULT_AVATAR }),
    student('st-8', 'Ерасыл Мұратұлы', { ...DEFAULT_AVATAR }),
  ];

  const books: Book[] = [
    {
      id: BOOK_FAIRY,
      classId: CLASS_ID,
      title: 'Таза бұлақ',
      author: 'Ыбырай Алтынсарин',
      pages: 10,
      genre: 'story',
      description:
        'Алтынсариннің балаларға арнап жазған бес қысқа әңгімесі. Ақсақ құмырсқа, ескі таға, қисық өскен ағаш. Кішкентай нәрседен үлкен сабақ шығады. Мәтін kazneb.kz кітапханасындағы басылымнан алынды.',
      coverColor: '#0F766E',
      epubPath: null,
      staticUrl: null,
      createdAt: isoDaysAgo(30, 9),
    },
    {
      id: BOOK_POEM,
      classId: CLASS_ID,
      title: 'Аттың сыны',
      author: 'Абай Құнанбайұлы',
      pages: 8,
      genre: 'poem',
      description:
        'Абайдың екі өлеңі. Бірінде жүйрік аттың келбеті, екіншісінде қансонарда аңға шыққан бүркітші. Мәтін kazneb.kz кітапханасындағы 1974 жылғы басылымнан алынды.',
      coverColor: '#C2410C',
      epubPath: null,
      staticUrl: null,
      createdAt: isoDaysAgo(30, 9),
    },
  ];

  const recentDailyLogs: DailyLog[] = [
    ...recentLogs(
      'st-1',
      {
        days: [0, 1, 2, 3, 4, 5, 6],
        pages: [22, 18, 30, 20, 24, 16, 26],
        minutes: [25, 20, 35, 25, 30, 20, 28],
        moods: [5, 4, 5, 4, 5, 3, 4],
      },
      today,
    ),
    ...recentLogs(
      'st-2',
      {
        days: [0, 1, 2, 3],
        pages: [18, 22, 16, 20],
        minutes: [20, 25, 20, 22],
        moods: [4, 5, 3, 4],
      },
      today,
    ),
    ...recentLogs(
      'st-3',
      {
        days: [0, 1, 2],
        pages: [20, 30, 20],
        minutes: [22, 32, 22],
        moods: [4, 4, 3],
      },
      today,
    ),
    ...recentLogs(
      'st-4',
      {
        days: [0, 2, 4],
        pages: [20, 30, 20],
        minutes: [20, 30, 25],
        moods: [3, 4, 4],
      },
      today,
    ),
    ...recentLogs(
      'st-5',
      { days: [3], pages: [20], minutes: [20], moods: [4] },
      today,
    ),
    ...recentLogs(
      'st-6',
      { days: [1], pages: [20], minutes: [20], moods: [4] },
      today,
    ),
  ];

  const historyDailyLogs: DailyLog[] = [
    ...historyLogs('st-1', 45, 30, 30, today),
    ...historyLogs('st-2', 20, 20, 20, today),
    ...historyLogs('st-3', 20, 20, 20, today),
    ...historyLogs('st-4', 20, 20, 20, today),
    ...historyLogs('st-5', 10, 20, 20, today),
    ...historyLogs('st-6', 10, 20, 20, today),
  ];

  const readingEntries: ReadingEntry[] = [
    entry(
      'entry-1',
      'st-1',
      'Қыс',
      'Абай Құнанбайұлы',
      24,
      'poem',
      answers(
        'Бұл өлеңде қыс мезгілі ақынның қиялымен тірі жанға айналған.',
        'Ақынның табиғатты адам сияқты сипаттағаны маған ерекше ұнады.',
        'Мен де қыс күні терезеден қардың жауысын тамашалап, өлең жазған болар едім.',
      ),
      'approved',
      26,
      25,
    ),
    entry(
      'entry-2',
      'st-1',
      'Алдар Көсе',
      'Халық ертегісі',
      48,
      'fairy',
      answers(
        'Алдар Көсе — ақылды, тапқыр және әділ адам.',
        'Ол байларды алдап, кедейлерге көмектескен сәт маған қатты ұнады.',
        'Мен оның орнында болсам, тапқырлықты тек жақсылыққа пайдаланар едім.',
      ),
      'approved',
      22,
      21,
    ),
    entry(
      'entry-3',
      'st-2',
      'Кішкентай ханзада',
      'Антуан де Сент-Экзюпери',
      96,
      'story',
      answers(
        'Кішкентай ханзада — мейірімді, қызықшыл және шынайы бала.',
        'Оның түлкімен достығы мен гүлге деген қамқорлығы ерекше әсер етті.',
        'Мен оның орнында болсам, достарымның қадірін ертерек білер едім.',
      ),
      'approved',
      15,
      14,
    ),
    entry(
      'entry-4',
      'st-3',
      'Абай өлеңдері',
      'Абай Құнанбайұлы',
      40,
      'poem',
      answers(
        'Өлеңдердегі сыртқы әлем мен адам жанының суреттелуі ерекше ұнады.',
        'Абайдың табиғатты жанды бейне ретінде көрсетуі маған ұнады.',
        'Мен ақынның сөздерін жаттап оқып, өз ойымды дәл жеткізуге тырысар едім.',
      ),
      'approved',
      12,
      11,
    ),
    entry(
      'entry-5',
      'st-4',
      'Батырлар жыры',
      'Халық мұрасы',
      80,
      'adventure',
      answers(
        'Батырлар — Отанын сүйген, ержүрек және әділ адамдар.',
        'Батырдың ел қорғап, әлсіздерге көмектескен сәті ұнады.',
        'Мен де елімді қорғайтын, білімді әрі батыл азамат болар едім.',
      ),
      'approved',
      10,
      9,
    ),
    entry(
      'entry-6',
      'st-5',
      'Таулар сыры',
      'Оқу шеберханасы',
      64,
      'adventure',
      answers(
        'Басты кейіпкерлер — таудың құпиясын ашатын батыл достар.',
        'Олардың қиын жолда бір-біріне қол ұшын бергені ұнады.',
        'Мен олармен бірге саяхатқа шығып, қиындықтан қорықпас едім.',
      ),
      'approved',
      8,
      7,
    ),
    entry(
      'entry-7',
      'st-6',
      'Ғажайып планета',
      'Оқу шеберханасы',
      32,
      'science',
      answers(
        'Кітаптағы басты кейіпкер — ғарышты зерттейтін жас ғалым.',
        'Жаңа планетаның сипатталуы мен ғылыми жұмбақтар маған ұнады.',
        'Мен де ғарышқа саяхат жасап, жаңа жұлдыздарды зерттер едім.',
      ),
      'approved',
      5,
      4,
    ),
    entry(
      'entry-pending-1',
      'st-5',
      'Жұлдызды кеме',
      'Оқу шеберханасы',
      56,
      'adventure',
      answers(
        'Басты кейіпкер — жұлдыздар арасында саяхаттайтын батыл бала.',
        'Ол кемесін қиын жағдайда да басқара білгені ұнады.',
        'Мен де ғарыш кемесін басқарып, жаңа планеталарды ашқым келеді.',
      ),
      'pending',
      1,
    ),
  ];

  const reviews: LocalReview[] = [
    review(
      'rv-1',
      'st-1',
      BOOK_FAIRY,
      'Таза бұлақ',
      'Ақсақ құмырсқа',
      'Маған «Сәтемір хан» әңгімесі ұнады. Құмырсқаның аяғы ақсақ, екі рет құлап түсті. Бірақ үшінші рет тамның төбесіне шығып кетті. Мен де математикадан есеп шыға бермесе тастай салатынмын. Енді тағы бір рет отырып көремін. Сәтемірге айтар едім, сен дұрыс істедің, ойыныңды тастап оқуға кеттің деп.',
      'approved',
      21,
      20,
    ),
    review(
      'rv-2',
      'st-1',
      null,
      'Кішкентай ханзада',
      'Жүрекпен көретін дос',
      'Бұл кітапта кішкентай ханзаданың түлкімен әңгімесі маған ерекше ұнады. «Сен өзің қолға алған нәрсең үшін жауаптысың» деген ой мені ойландырды. Мен кейіпкердің орнында болсам, әлдеқайда ертерек достасуға тырысар едім.',
      'approved',
      17,
      16,
    ),
    review(
      'rv-3',
      'st-2',
      null,
      'Кішкентай ханзада',
      'Түлкінің сыры',
      '«Кішкентай ханзада» кітабындағы түлкі мен ханзаданың достығы маған қатты ұнады. Олардың әңгімесінен шынайы достық тек сөзбен емес, жауапкершілікпен өлшенетінін түсіндім. Маған ең ұнаған сәт — түлкінің қолға алған нәрсеңе жауапты болу туралы сөзі.',
      'approved',
      14,
      13,
    ),
    review(
      'rv-4',
      'st-5',
      null,
      'Таулар сыры',
      'Таудағы достық',
      '«Таулар сыры» кітабындағы саяхат маған қатты ұнады. Кейіпкерлер таудың қиын жолдарынан өтіп, бір-біріне көмектесті. Сен оның орнында не істер едің деген сұраққа жауап берер едім: мен де достарыммен бірге батыл болып, қиындықты бірге жеңер едім.',
      'approved',
      7,
      6,
    ),
    review(
      'rv-5',
      'st-4',
      null,
      'Батырлар жыры',
      'Ерліктің мәні',
      '«Батырлар жыры» маған ерлік пен ел қорғаудың маңызын түсіндірді. Батырлардың Отанын сүюі мені қатты әсер етті. Мен де елімнің пайдалы азаматы болғым келеді.',
      'approved',
      6,
      5,
    ),
    review(
      'rv-6',
      'st-2',
      BOOK_FAIRY,
      'Таза бұлақ',
      'Сабыр деген шөп',
      'Бәтима мен Злиха бірдей жәшік көтеріп келе жатыр. Біреуі ахлап-үхлеп, біреуі күліп келеді. Бәтима жәшігіне сабыр деген шөп салыпты. Оқып болып күліп жібердім. Анам да маған дәл осылай айтатын еді.',
      'approved',
      4,
      3,
    ),
    review(
      'rv-7',
      'st-6',
      null,
      'Ғажайып планета',
      'Жұлдыздарға қарай',
      '«Ғажайып планетадағы» ғылыми жұмбақтар маған ерекше ұнады. Кітаптағы түсініктерді оқып, табиғаттың тылсым сырларын білгім келді. Менің ойымша, бұл кітапты ғылымды сүйетін достарыма да ұсынар едім.',
      'approved',
      3,
      2,
    ),
    review(
      'rv-pending-1',
      'st-3',
      null,
      'Абай өлеңдері',
      'Қыс пен жүрек жылуы',
      'Абайдың «Қыс» өлеңін оқығанда, алдымда ақ киімді, денелі қыс бейнесі елестеді. Ақын қысты адам сияқты сипаттап, оның мінезін де, әрекетін де шебер жеткізген. Маған ең ұнаған сәт — ақынның табиғатты тірі жанға айналдыруы. Мен өлеңді оқып отырып, өз ауылымдағы қыс күндерін есіме алдым. Қардың сықырлаған дыбысы, үйлердің мұздаған терезесі, жылы пештің жаны — бәрі көз алдымда жанданды. Абайдың сөздері қарапайым болса да, терең мағыналы. Ол оқырманды ойлануға шақырады. Менің ойымша, ақын табиғаттың суықтығын ғана емес, адам жанының жылуын да көрсеткісі келген сияқты. Бұл өлең маған туған жердің әр мезгілі әдемі екенін түсіндірді. Енді мен де қыстың әдемілігін суретке түсіргім келеді.',
      'pending',
      1,
      undefined,
      {
        keystrokes: 14,
        durationMs: 5200,
        wpm: 196,
        blockedPaste: 2,
        maxInputDelta: 263,
        suspicious: true,
        reason: 'Қою немесе сүйреп әкелу әрекеті тіркелді',
      },
    ),
  ];

  const reactionSpecs: [string, string, 'like' | 'think' | 'want_read'][] = [
    ['rv-1', 'st-2', 'like'],
    ['rv-1', 'st-3', 'like'],
    ['rv-1', 'st-6', 'like'],
    ['rv-1', 'st-4', 'think'],
    ['rv-1', 'st-2', 'want_read'],
    ['rv-1', 'st-5', 'want_read'],
    ['rv-2', 'st-2', 'like'],
    ['rv-2', 'st-3', 'think'],
    ['rv-2', 'st-2', 'want_read'],
    ['rv-2', 'st-4', 'want_read'],
    ['rv-3', 'st-1', 'like'],
    ['rv-3', 'st-6', 'like'],
    ['rv-3', 'st-3', 'think'],
    ['rv-3', 'st-5', 'want_read'],
    ['rv-4', 'st-1', 'like'],
    ['rv-4', 'st-4', 'think'],
    ['rv-4', 'st-3', 'want_read'],
    ['rv-5', 'st-1', 'like'],
    ['rv-5', 'st-2', 'like'],
    ['rv-5', 'st-5', 'think'],
    ['rv-6', 'st-3', 'like'],
    ['rv-6', 'st-1', 'think'],
    ['rv-6', 'st-4', 'want_read'],
    ['rv-7', 'st-1', 'like'],
    ['rv-7', 'st-2', 'like'],
    ['rv-7', 'st-3', 'want_read'],
    ['rv-7', 'st-5', 'want_read'],
  ];

  const mediaItems: LocalMedia[] = [
    media('md-1', 'st-1', 'Тамға өрмелеген құмырсқа', 'approved', 18, 17),
    media('md-2', 'st-2', 'Кішкентай ханзада мен түлкі', 'approved', 12, 11),
    media('md-3', 'st-3', 'Абайдың қысы', 'approved', 8, 7),
    media('md-4', 'st-6', 'Ғажайып ғаламшарлар', 'approved', 5, 4),
    media('md-5', 'st-1', 'Үміт гүлі', 'approved', 6, 5),
    media('md-pending-1', 'st-4', 'Батырлар сарайы', 'pending', 1),
  ];

  const progressItems: BookProgress[] = [
    progress('st-1', BOOK_FAIRY, 100, 2, 2),
    progress('st-1', BOOK_POEM, 100, 3, 3),
    progress('st-2', BOOK_FAIRY, 100, 1, 1),
    progress('st-3', BOOK_FAIRY, 45, null, 0),
    progress('st-3', BOOK_POEM, 100, 5, 5),
    progress('st-5', BOOK_FAIRY, 60, null, 3),
    progress('st-6', BOOK_FAIRY, 100, 4, 4),
  ];

  const weeklyTask: WeeklyTask = {
    id: `wt-${CLASS_ID}-${startOfWeekKey(today)}`,
    classId: CLASS_ID,
    weekStart: startOfWeekKey(today),
    prompt: 'Оқыған кітабыңнан жаңа 3 сөзді жаз және олармен сөйлем құра.',
    createdAt: isoDaysAgo(2, 10),
  };

  const weeklyResponses: WeeklyResponse[] = [
    {
      id: 'wr-1',
      classId: CLASS_ID,
      studentId: 'st-1',
      weekStart: weeklyTask.weekStart,
      prompt: weeklyTask.prompt,
      body:
        'Жаңа сөздерім: «мейірім», «қиял», «үміт». Мейірім — адамның жақсы қасиеті. Менің қиялымда жұлдызды кітапхана бар. Үміт әрқашан жүректе жүрсе, қиындықты жеңуге болады деп ойлаймын.',
      xpAwarded: BOOK_POINTS.weekly,
      createdAt: isoDaysAgo(1, 18),
    },
  ];

  const articles: Article[] = [
    {
      id: 'article-1',
      classId: CLASS_ID,
      studentId: 'st-1',
      bookId: BOOK_FAIRY,
      title: 'Кітап — менің жолдасым',
      body:
        'Біздің сыныпта Алтынсариннің әңгімелерін оқыдық. «Әке мен бала» деген әңгімеде бала ескі тағаны көтеруге ерінеді. Сосын әкесі түсіріп жіберген шиені он рет еңкейіп теріп жейді. Оқып отырып ұялдым. Өйткені мен де кейде бір рет жасайтын істі ертеңге қалдырып, кейін екі есе әуре болам.',
      status: 'approved',
      createdAt: isoDaysAgo(18, 16),
      reviewedAt: isoDaysAgo(17, 11),
      submittedToUlanAt: isoDaysAgo(16, 9),
    },
    {
      id: 'article-2',
      classId: CLASS_ID,
      studentId: 'st-1',
      bookId: BOOK_FAIRY,
      title: 'Ертегіден үйренгенім',
      body:
        '«Бақша ағаштары» әңгімесінде бір ағаш тіп-тік, бірі қисық өскен. Тік ағашты күтіп-баптаған екен. Әкесі баласына сен де жас ағашсың дейді. Біз де сондаймыз ғой. Мұғалім, ата-ана бізді түзейді. Бірде ренжимін, бірақ қисық ағаш болғым келмейді.',
      status: 'approved',
      createdAt: isoDaysAgo(14, 16),
      reviewedAt: isoDaysAgo(13, 11),
      submittedToUlanAt: isoDaysAgo(12, 9),
    },
    {
      id: 'article-3',
      classId: CLASS_ID,
      studentId: 'st-1',
      bookId: BOOK_POEM,
      title: 'Ақынның арманы',
      body:
        'Абайдың «Аттың сыны» өлеңін оқыдым. Бөкен қабақ, қоян жақ, бота тірсек. Ат емес, бүкіл дала жануарлары бір атқа жиналып тұрғандай. Атамның жылқысын есіме түсірдім. Енді жазда ауылға барғанда оның тұяғына, кекіліне басқаша қараймын.',
      status: 'approved',
      createdAt: isoDaysAgo(10, 16),
      reviewedAt: isoDaysAgo(9, 11),
      submittedToUlanAt: isoDaysAgo(8, 9),
    },
    {
      id: 'article-pending-1',
      classId: CLASS_ID,
      studentId: 'st-3',
      bookId: null,
      title: 'Өлеңдегі табиғат',
      body:
        'Абайдың өлеңдерін оқығанда, табиғаттың тылсым әлемі көз алдымда жанданады. Ақын әр мезгілді шебер суреттейді. Мен өлеңді оқыған сайын туған жерімді одан сайын жақсы көремін.',
      status: 'pending',
      createdAt: isoDaysAgo(2, 16),
      reviewedAt: null,
      submittedToUlanAt: null,
    },
  ];

  const habits: Habit[] = [
    {
      id: 'hb-1',
      classId: CLASS_ID,
      studentId: 'st-1',
      title: 'Тәттіден бас тарту',
      createdAt: isoDaysAgo(14, 9),
    },
    {
      id: 'hb-2',
      classId: CLASS_ID,
      studentId: 'st-1',
      title: 'Үлкендерге алғыс айту',
      createdAt: isoDaysAgo(14, 9),
    },
    {
      id: 'hb-3',
      classId: CLASS_ID,
      studentId: 'st-1',
      title: 'Қоғамдық көлікте орын беру',
      createdAt: isoDaysAgo(14, 9),
    },
    {
      id: 'hb-4',
      classId: CLASS_ID,
      studentId: 'st-2',
      title: 'Таңертеңгі жаттығу',
      createdAt: isoDaysAgo(10, 9),
    },
  ];

  const habitChecksSpec: [string, string, number[]][] = [
    ['hb-1', 'st-1', [0, 1, 3, 5]],
    ['hb-2', 'st-1', [0, 2, 4, 6]],
    ['hb-3', 'st-1', [1, 3, 5]],
    ['hb-4', 'st-2', [0, 2, 4]],
  ];
  const habitChecks: HabitCheck[] = [];
  for (const [habitId, studentId, days] of habitChecksSpec) {
    for (const daysAgo of days) {
      habitChecks.push({
        habitId,
        studentId,
        date: addDays(today, -daysAgo),
        createdAt: isoDaysAgo(daysAgo, 20),
      });
    }
  }

  const leafCount =
    readingEntries.filter((item) => item.status === 'approved').length +
    progressItems.filter((item) => item.completedAt).length;
  localClass.leafCount = leafCount;

  const state: LocalState = {
    version: 2,
    teachers: [teacher],
    classes: [localClass],
    students,
    books,
    readingEntries,
    reviews,
    reviewReactions: reactionSpecs.map(([reviewId, studentId, kind], index) => ({
      reviewId,
      studentId,
      kind,
      createdAt: isoDaysAgo(Math.max(0, 10 - index), 12),
    })),
    media: mediaItems,
    dailyLogs: [...recentDailyLogs, ...historyDailyLogs],
    habits,
    habitChecks,
    weeklyTasks: [weeklyTask],
    weeklyResponses,
    articles,
    progress: progressItems,
    notes: demoNotes(),
    quizzes: [demoQuiz()],
    quizAttempts: demoAttempts(),
    pins: { 'st-1': '1234', 'st-2': '5821', 'st-3': '3307', 'st-4': '9146', 'st-5': '2718', 'st-6': '6402', 'st-7': '4859', 'st-8': '7093' },
  };

  // Демо-деректердегі жалпы ұпай әрекеттердің нақты қосындысынан есептеледі.
  for (const item of state.students) {
    const total =
      state.dailyLogs
        .filter((log) => log.studentId === item.id)
        .reduce((sum, log) => sum + log.xpAwarded, 0) +
      state.readingEntries
        .filter((row) => row.studentId === item.id)
        .reduce((sum, row) => sum + row.xpAwarded, 0) +
      state.reviews
        .filter((row) => row.studentId === item.id)
        .reduce((sum, row) => sum + row.xpAwarded, 0) +
      state.media
        .filter((row) => row.studentId === item.id)
        .reduce((sum, row) => sum + row.xpAwarded, 0) +
      state.weeklyResponses
        .filter((row) => row.studentId === item.id)
        .reduce((sum, row) => sum + row.xpAwarded, 0) +
      state.progress.filter(
        (row) =>
          row.studentId === item.id &&
          row.completedAt !== null &&
          state.books.some((book) => book.id === row.bookId),
      ).length *
        BOOK_POINTS.ebookComplete;
    item.xp = total;
  }

  const mediaBlobs = new Map<string, Blob>();
  for (const item of state.media) {
    mediaBlobs.set(item.id, new Blob([seedDrawing(item.id)], { type: 'image/svg+xml' }));
  }

  return { state, mediaBlobs };
}

function seedDrawing(id: string): string {
  if (id === 'md-1' || id === 'md-5') {
    const title = id === 'md-5' ? 'Үміт гүлі' : 'Ақсақ құмырсқа';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#111A4B"/><stop offset="1" stop-color="#4436A8"/></linearGradient></defs>
<rect width="800" height="600" fill="url(#sky)"/>
<circle cx="150" cy="110" r="58" fill="#FFE7A3"/><circle cx="174" cy="94" r="52" fill="#1B2860"/>
${Array.from({ length: 18 }, (_, i) => `<circle cx="${(i * 97 + 40) % 780 + 10}" cy="${(i * 53 + 35) % 330 + 20}" r="${i % 3 === 0 ? 4 : 2.4}" fill="#FFF2C7" opacity="${0.5 + (i % 3) * 0.16}"/>`).join('')}
<path d="M0 510 Q160 430 320 490 T640 470 T800 505 V600 H0Z" fill="#2C2C7A"/>
<path d="M180 450 Q260 380 350 440 Q430 390 520 460 L520 520 Q350 470 180 530Z" fill="#F7EEDC"/>
<path d="M400 466 Q480 405 560 470 Q640 425 700 480 L700 522 Q540 476 400 532Z" fill="#FFF8EA"/>
<path d="M400 466V532" stroke="#B88B43" stroke-width="5"/>
<path d="M300 270 C300 210 350 185 400 185 C450 185 500 210 500 270" fill="none" stroke="#F5A524" stroke-width="7" opacity=".85"/>
<path d="M330 260 C330 225 360 210 400 210 C440 210 470 225 470 260" fill="none" stroke="#FFF2C7" stroke-width="4" opacity=".7"/>
<circle cx="400" cy="258" r="19" fill="#F5A524"/><circle cx="400" cy="258" r="8" fill="#FFF2C7"/>
<g fill="${id === 'md-5' ? '#F5A524' : '#B8A7FF'}">
<path d="M400 330 q-38 -52 -78 -8 q38 48 78 8Z"/><path d="M400 330 q38 -52 78 -8 q-38 48 -78 8Z"/>
<path d="M400 330 q-50 28 -32 72 q55 -14 32 -72Z"/><path d="M400 330 q50 28 32 72 q-55 -14 -32 -72Z"/>
</g>
<circle cx="400" cy="330" r="18" fill="${id === 'md-5' ? '#FFF8EA' : '#FFE7A3'}"/>
<path d="M120 520 Q120 450 165 410 Q210 450 210 520Z" fill="#6D5BD0"/><rect x="139" y="518" width="52" height="22" rx="10" fill="#F5A524"/>
<text x="400" y="578" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" fill="#EDEBFF">${title}</text>
</svg>`;
  }
  if (id === 'md-2') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">
<rect width="800" height="600" fill="#FFF0DD"/>
<circle cx="140" cy="120" r="95" fill="#FFE1AE"/>
<circle cx="560" cy="460" r="210" fill="#FFD8A8"/>
<circle cx="555" cy="455" r="185" fill="#FFE8C7"/>
<path d="M555 330 q25 -100 110 -78 q-8 95 -110 78Z" fill="#4B8B6F"/>
<path d="M555 330 q-55 -54 -105 -8 q38 65 105 8Z" fill="#72B08D"/>
<path d="M555 330V230" stroke="#2E6B54" stroke-width="6"/>
<path d="M500 510 q-20 -55 55 -82 q74 27 55 82 q-30 38 -55 38 q-25 0 -55 -38Z" fill="#2F54EB"/>
<circle cx="555" cy="455" r="33" fill="#FFE8C7"/>
<path d="M516 420 q-40 -42 -75 -32 q18 49 73 52Z" fill="#F5A524"/>
<path d="M557 460 q18 38 55 72" fill="none" stroke="#F5A524" stroke-width="13" stroke-linecap="round"/>
<circle cx="240" cy="390" r="11" fill="#F5A524"/><circle cx="690" cy="230" r="16" fill="#B8A7FF"/>
<path d="M260 110 l12 30 31 5 -24 21 7 32 -26 -17 -27 17 7 -32 -23 -21 31 -5Z" fill="#FFF1CC"/>
<text x="400" y="558" text-anchor="middle" font-family="Arial, sans-serif" font-size="25" fill="#7A4A20">Кішкентай ханзада</text>
</svg>`;
  }
  if (id === 'md-3') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">
<defs><linearGradient id="winter" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B8D6FF"/><stop offset="1" stop-color="#F4F9FF"/></linearGradient></defs>
<rect width="800" height="600" fill="url(#winter)"/>
<circle cx="650" cy="110" r="60" fill="#FFE8A3"/>
<path d="M0 390 L170 210 L300 350 L430 190 L620 400 L800 280 V600 H0Z" fill="#C6D9F5"/>
<path d="M170 210 L235 300 L190 285 L155 320 L120 280Z" fill="#fff"/>
<path d="M430 190 L505 315 L455 290 L410 320 L370 280Z" fill="#fff"/>
<rect y="410" width="800" height="190" fill="#F7FBFF"/>
${Array.from({ length: 16 }, (_, i) => `<circle cx="${(i * 111 + 37) % 780}" cy="${(i * 79 + 21) % 360}" r="${i % 4 === 0 ? 5 : 3}" fill="#fff" opacity=".85"/>`).join('')}
<path d="M250 470 Q250 355 400 340 Q550 355 550 470Z" fill="#F5E5C8"/>
<path d="M250 470 Q245 425 285 400 L515 400 Q555 425 550 470Z" fill="#E7D3AE"/>
<rect x="363" y="405" width="74" height="95" rx="6" fill="#2F54EB"/>
<path d="M400 405V500" stroke="#F5A524" stroke-width="4"/>
<path d="M250 400 H550" stroke="#9C7C4A" stroke-width="14"/>
<path d="M400 340V300" stroke="#9C7C4A" stroke-width="6"/>
<circle cx="400" cy="455" r="16" fill="#FFE8A3"/>
<text x="400" y="576" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" fill="#405A86">Абайдың қысы</text>
</svg>`;
  }
  if (id === 'md-4') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">
<rect width="800" height="600" fill="#191241"/>
${Array.from({ length: 30 }, (_, i) => `<circle cx="${(i * 89 + 23) % 790 + 5}" cy="${(i * 61 + 41) % 570 + 10}" r="${i % 4 === 0 ? 4 : 2.2}" fill="#EDEBFF" opacity="${0.45 + (i % 5) * 0.1}"/>`).join('')}
<circle cx="620" cy="130" r="86" fill="#F5A524"/><ellipse cx="620" cy="130" rx="196" ry="38" fill="none" stroke="#FFE1AE" stroke-width="7" transform="rotate(-18 620 130)"/>
<circle cx="170" cy="450" r="76" fill="#5B70FF"/><circle cx="145" cy="425" r="20" fill="#89A0FF" opacity=".6"/>
<circle cx="690" cy="420" r="42" fill="#FF8BA7"/>
<g transform="translate(330 360) rotate(35)">
<path d="M0 -150 Q55 -70 48 35 L-48 35 Q-55 -70 0 -150Z" fill="#F4F6FF"/>
<circle cx="0" cy="-80" r="21" fill="#8FD3FF"/><path d="M-48 35 L48 35 L36 80 L-36 80Z" fill="#F5A524"/>
<path d="M-35 80 L35 80 L0 140Z" fill="#FFB65C"/>
<path d="M-48 35 L-84 105 L-34 75Z" fill="#F5A524"/><path d="M48 35 L84 105 L34 75Z" fill="#F5A524"/>
</g>
<text x="400" y="570" text-anchor="middle" font-family="Arial, sans-serif" font-size="25" fill="#EDEBFF">Ғажайып ғаламшарлар</text>
</svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">
<rect width="800" height="600" fill="#FFF4DA"/>
<path d="M0 430 Q140 300 300 420 Q450 280 640 415 Q740 340 800 430 V600 H0Z" fill="#F5C06A"/>
<path d="M0 490 Q200 410 390 495 Q560 420 800 500 V600 H0Z" fill="#E9A84C"/>
<path d="M0 540 Q240 480 460 540 Q650 500 800 545 V600 H0Z" fill="#B97A2D"/>
<circle cx="650" cy="120" r="72" fill="#FFE8A3"/>
<path d="M310 360 Q320 250 400 230 Q480 250 490 360Z" fill="#C84B4B"/>
<path d="M290 360 H510" stroke="#8D342E" stroke-width="12"/>
<rect x="378" y="290" width="44" height="80" rx="4" fill="#F5C06A"/>
<path d="M400 230V195" stroke="#8D342E" stroke-width="6"/>
<path d="M100 500 q40 -70 80 0 q-40 28 -80 0Z" fill="#2F54EB" transform="rotate(-12 140 470)"/>
<text x="400" y="570" text-anchor="middle" font-family="Arial, sans-serif" font-size="25" fill="#6E4A1E">Батырлар сарайы</text>
</svg>`;
}

const DEMO_QUIZ_ID = 'quiz-taza-bulak';

function demoQuiz(): Quiz {
  return {
    id: DEMO_QUIZ_ID,
    classId: CLASS_ID,
    title: '«Таза бұлақ» бойынша',
    bookTitle: 'Таза бұлақ',
    questions: [
      { text: '«Таза бұлақ» кітабын кім жазған?', options: ['Абай Құнанбайұлы', 'Ыбырай Алтынсарин', 'Мағжан Жұмабаев'], correct: 1 },
      { text: 'Әңгімелердегі басты ой қандай?', options: ['Кішкентай нәрседен үлкен сабақ шығады', 'Байлық бәрінен маңызды', 'Жалғыз жүрген жақсы'], correct: 0 },
      { text: 'Ескі таға туралы әңгіме нені үйретеді?', options: ['Ұқыпсыздықты', 'Ұсақ нәрсені елемей қоймауды', 'Асығуды'], correct: 1 },
    ],
    createdAt: isoDaysAgo(5, 9),
    updatedAt: isoDaysAgo(5, 9),
  };
}

function demoAttempts(): QuizAttempt[] {
  const make = (studentId: string, score: number, days: number): QuizAttempt => ({
    id: `attempt-${studentId}`,
    quizId: DEMO_QUIZ_ID,
    classId: CLASS_ID,
    studentId,
    answers: [],
    score,
    total: 3,
    xpAwarded: score,
    createdAt: isoDaysAgo(days, 16),
  });
  return [make('st-2', 3, 4), make('st-3', 2, 3), make('st-4', 3, 2), make('st-5', 1, 2)];
}

function demoNotes(): ReadingNote[] {
  const items: [string, ReadingNote['kind'], string, string, number][] = [
    ['st-1', 'insight', 'Таза бұлақ', 'Құмырсқаның ақсақ болса да үйіне жеткенін оқып, мен де бір ісімді аяғына дейін жеткізуге уәде бердім.', 6],
    ['st-1', 'insight', 'Таза бұлақ', 'Ағашты жас кезінде түзеу керек екен. Әдет те сол сияқты, ерте бастаған оңай.', 5],
    ['st-1', 'insight', 'Аттың сыны', 'Абай атты суреттегенде әр мүшесін айтады. Мұқият қарасаң, қарапайым нәрсе де әдемі көрінеді.', 4],
    ['st-1', 'word', 'Таза бұлақ', 'Тұяқ. Аттың аяғының ең төменгі мүйізді бөлігі.', 4],
    ['st-1', 'word', 'Аттың сыны', 'Сауыр. Аттың арқасының артқы жағы.', 3],
    ['st-1', 'quote', 'Таза бұлақ', '«Бір таға үшін бір ат жоғалды» деген ой ұнады, себебі ұсақ нәрсенің де мәні бар.', 3],
    ['st-1', 'question', 'Таза бұлақ', 'Ыбырай ата, бұл әңгімелерді балаларға арнап неге қысқа етіп жаздыңыз?', 2],
    ['st-1', 'letter', 'Таза бұлақ', 'Сәлем, кішкентай құмырсқа! Сен аяғың ауырса да тоқтамадың. Мен сабақ қиын болғанда сені есіме аламын. Сен маған шыдамдылықты үйреттің, рахмет саған.', 1],
    ['st-2', 'insight', 'Таза бұлақ', 'Жалқаулық бір күнде көрінбейді, бірақ бір күні бәрібір алдыңнан шығады.', 3],
    ['st-3', 'word', 'Аттың сыны', 'Құлан. Жабайы жылқы тұқымдас жануар.', 2],
  ];
  return items.map(([studentId, kind, bookTitle, body, days], index) => ({
    id: `note-${index}`,
    classId: CLASS_ID,
    studentId,
    kind,
    bookTitle,
    body,
    createdAt: isoDaysAgo(days, 17),
  }));
}
