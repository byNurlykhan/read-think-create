import type { AvatarCategory, AvatarConfig, GenreId, ReactionKind } from './types';

export const GENRES: { id: GenreId; label: string }[] = [
  { id: 'fairy', label: 'Ертегі' },
  { id: 'poem', label: 'Өлең (қазақ ақыны)' },
  { id: 'story', label: 'Әңгіме / повесть' },
  { id: 'adventure', label: 'Шытырман оқиға' },
  { id: 'science', label: 'Ғылым және табиғат' },
  { id: 'history', label: 'Тарих және елтану' },
  { id: 'other', label: 'Басқа жанр' },
];

export function genreLabel(id: string): string {
  return GENRES.find((genre) => genre.id === id)?.label ?? 'Басқа жанр';
}

export const REACTIONS: { id: ReactionKind; label: string; icon: 'heart' | 'bulb' | 'book' }[] = [
  { id: 'like', label: 'Ұнады', icon: 'heart' },
  { id: 'think', label: 'Ойландырды', icon: 'bulb' },
  { id: 'want_read', label: 'Оқығым келді', icon: 'book' },
];

export const READING_QUESTIONS = [
  {
    title: 'Басты кейіпкер кім?',
    prompt: 'Ол қандай адам? Оның қандай қасиетін ерекше байқадың?',
  },
  {
    title: 'Саған қай сәт ұнады?',
    prompt: 'Сол сәт саған неге ұнады? Ол туралы қысқаша жаз.',
  },
  {
    title: 'Сен оның орнында не істер едің?',
    prompt: 'Кейіпкердің орнында болсаң, қалай шешім қабылдар едің?',
  },
] as const;

export const REVIEW_HELPERS = [
  'Маған ... ұнады, себебі ...',
  'Маған ... ұнамады, өйткені ...',
  'Құрметті кейіпкер, мен саған ... деп айтар едім ...',
] as const;

export const MOODS: { value: number; emoji: string; label: string }[] = [
  { value: 5, emoji: '🤩', label: 'Шабытты' },
  { value: 4, emoji: '😊', label: 'Көңілді' },
  { value: 3, emoji: '🙂', label: 'Тыныш' },
  { value: 2, emoji: '🤔', label: 'Ойлы' },
  { value: 1, emoji: '😴', label: 'Шаршаңқы' },
];

export const WEEKLY_TASKS = [
  'Кітаптағы жаңа 3 сөзді жазып, олармен сөйлем құра.',
  'Оқыған кітабыңның оқиғасын басқаша аяқтап көр.',
  'Кітаптағы ең ұнаған кейіпкеріңе қысқа хат жаз.',
  'Оқыған кітабыңдағы бір сәтті суретпен жеткізіп көр.',
  'Кітаптан үйренген бір пайдалы ойыңды жаз.',
] as const;

export const HABIT_SUGGESTIONS = [
  'Тәттіден бас тарту',
  'Үлкендерге алғыс айту',
  'Қоғамдық көлікте орын беру',
  'Бөлмемді жинау',
  'Таңертең ерте тұру',
  'Мұғалімге сәлемдесу',
] as const;

export const MEDAL_DEFS = [
  {
    id: 'streak7',
    title: 'Жеті күн жалыны',
    emoji: '🔥',
    description: '7 күн қатарынан оқы.',
    target: 7,
    unit: 'күн',
  },
  {
    id: 'firstReview',
    title: 'Алғашқы пікір',
    emoji: '💬',
    description: 'Алғашқы пікірің мұғалім бекіткен соң жариялансын.',
    target: 1,
    unit: 'пікір',
  },
  {
    id: 'firstDrawing',
    title: 'Алғашқы сурет',
    emoji: '🎨',
    description: 'Алғашқы суретің галереяға қосылсын.',
    target: 1,
    unit: 'сурет',
  },
  {
    id: 'fairyComplete',
    title: 'Ертегі шебері',
    emoji: '🧚',
    description: 'Ертегі жанрындағы кітапты аяқта.',
    target: 1,
    unit: 'кітап',
  },
  {
    id: 'poemRead',
    title: 'Ақын жүрегі',
    emoji: '🪶',
    description: 'Қазақ ақынының өлеңін оқы.',
    target: 1,
    unit: 'өлең',
  },
] as const;

export type MedalId = (typeof MEDAL_DEFS)[number]['id'];

export const RANKS = [
  {
    id: 'ushqyn',
    title: 'Ұшқын',
    minXp: 0,
    emoji: '✨',
    description: 'Оқуға алғашқы қадам — ең үлкен батылдық!',
    color: '#F5A524',
    soft: '#FFF3D6',
  },
  {
    id: 'bala',
    title: 'Бала оқырман',
    minXp: 50,
    emoji: '📖',
    description: 'Кітаппен дос болдың. Енді ойың да өсіп келеді!',
    color: '#2F54EB',
    soft: '#EEF2FF',
  },
  {
    id: 'zerek',
    title: 'Зерек оқырман',
    minXp: 150,
    emoji: '💡',
    description: 'Кітаптан тек оқиға емес, ой да жинап жүрсің!',
    color: '#0F9D7A',
    soft: '#E5F8F2',
  },
  {
    id: 'dana',
    title: 'Дана оқырман',
    minXp: 350,
    emoji: '🦉',
    description: 'Ойың терең, қаламың жүйрік. Үлкен жол күтіп тұр!',
    color: '#7A3CE7',
    soft: '#F0E9FF',
  },
] as const;

export type Rank = (typeof RANKS)[number];

export interface AvatarItem {
  id: string;
  label: string;
  unlockXp: number;
}

export const AVATAR_CATEGORIES: { id: AvatarCategory; label: string; short: string }[] = [
  { id: 'hair', label: 'Шаш', short: 'Шаш' },
  { id: 'eyes', label: 'Көз', short: 'Көз' },
  { id: 'clothes', label: 'Киім', short: 'Киім' },
  { id: 'hat', label: 'Бас киім', short: 'Бас киім' },
  { id: 'accessory', label: 'Аксессуар', short: 'Аксессуар' },
];

export const AVATAR_ITEMS: Record<AvatarCategory, AvatarItem[]> = {
  hair: [
    { id: 'hair-1', label: 'Қара шаш', unlockXp: 0 },
    { id: 'hair-2', label: 'Қоңыр толқын', unlockXp: 20 },
    { id: 'hair-3', label: 'Алтын өрім', unlockXp: 60 },
    { id: 'hair-4', label: 'Көк жалын', unlockXp: 120 },
  ],
  eyes: [
    { id: 'eyes-1', label: 'Мейірімді', unlockXp: 0 },
    { id: 'eyes-2', label: 'Жұлдызды', unlockXp: 30 },
    { id: 'eyes-3', label: 'Күлкілі', unlockXp: 80 },
    { id: 'eyes-4', label: 'Салмақты', unlockXp: 150 },
  ],
  clothes: [
    { id: 'clothes-1', label: 'Мектеп көгі', unlockXp: 0 },
    { id: 'clothes-2', label: 'Жұлдызды жейде', unlockXp: 25 },
    { id: 'clothes-3', label: 'Жайлы жолақ', unlockXp: 70 },
    { id: 'clothes-4', label: 'Зерделі кеудеше', unlockXp: 140 },
  ],
  hat: [
    { id: 'none', label: 'Киімеймін', unlockXp: 0 },
    { id: 'hat-1', label: 'Кепка', unlockXp: 40 },
    { id: 'hat-2', label: 'Бөрік', unlockXp: 90 },
    { id: 'hat-3', label: 'Сиқыршы қалпағы', unlockXp: 180 },
  ],
  accessory: [
    { id: 'none', label: 'Жоқ', unlockXp: 0 },
    { id: 'accessory-1', label: 'Дөңгелек көзілдірік', unlockXp: 35 },
    { id: 'accessory-2', label: 'Жұлдызды сырға', unlockXp: 75 },
    { id: 'accessory-3', label: 'Көңілді құлаққап', unlockXp: 160 },
  ],
};

export const DEFAULT_AVATAR: AvatarConfig = {
  hair: 'hair-1',
  eyes: 'eyes-1',
  clothes: 'clothes-1',
  hat: 'none',
  accessory: 'none',
};

export const COVER_COLORS = [
  '#2F54EB',
  '#6D3CE7',
  '#0F8A7B',
  '#D97706',
  '#C2416B',
  '#2563EB',
  '#0E7490',
  '#4F46E5',
];

export const BOOK_POINTS = {
  dailyMax: 10,
  bookFlat: 5,
  bookPageStep: 20,
  bookMaxBonus: 15,
  reviewFlat: 5,
  reviewWordStep: 30,
  reviewMaxBonus: 10,
  media: 10,
  ebookComplete: 10,
  weekly: 5,
} as const;

export const JUNIOR_JOURNALIST_THRESHOLD = 3;

export function emptyReactions(): Record<ReactionKind, string[]> {
  return { like: [], think: [], want_read: [] };
}
