import type { NoteKind } from './types';
import type { IconName } from '../components/Icon';

export type TaskBlock = 'read' | 'think' | 'create';

export interface NoteTask {
  kind: NoteKind;
  block: TaskBlock;
  /** Тапсырманың толық атауы. */
  title: string;
  /** Мұғалімнің тізімінде көрінетін қысқа атауы. */
  short: string;
  target: number;
  icon: IconName;
  hint: string;
  placeholder: string;
  minLength: number;
}

export const NOTE_TASKS: NoteTask[] = [
  {
    kind: 'insight',
    block: 'think',
    title: '10 инсайт жаз',
    short: 'инсайт',
    target: 10,
    icon: 'bulb',
    hint: 'Оқып отырып басыңа келген жаңа ойды бір-екі сөйлеммен түрт. Мысалы, кейіпкердің бір ісінен өзіңе қандай сабақ алдың.',
    placeholder: 'Мен бүгін мынаны түсіндім...',
    minLength: 20,
  },
  {
    kind: 'word',
    block: 'read',
    title: '15 жаңа сөз бен термин үйрен',
    short: 'сөз',
    target: 15,
    icon: 'search',
    hint: 'Кітаптан бұрын естімеген сөзді не терминді тауып, мағынасын үлкендерден не сөздіктен сұрап жаз.',
    placeholder: 'Сөз. Мағынасы...',
    minLength: 5,
  },
  {
    kind: 'quote',
    block: 'read',
    title: '5 ұнаған сөйлем',
    short: 'дәйексөз',
    target: 5,
    icon: 'bookmark',
    hint: 'Жүрегіңе жеткен бір сөйлемді кітаптан сол күйінде көшіріп ал. Неге ұнағанын да қоса жаз.',
    placeholder: '«...» деген сөйлем ұнады, себебі...',
    minLength: 15,
  },
  {
    kind: 'question',
    block: 'think',
    title: 'Авторға 5 сұрақ',
    short: 'сұрақ',
    target: 5,
    icon: 'message',
    hint: 'Автор қасыңда отырса, одан не сұрар едің? Түсінбеген жеріңді де, таңданған жеріңді де сұра.',
    placeholder: 'Неге кейіпкер...',
    minLength: 10,
  },
  {
    kind: 'summary',
    block: 'read',
    title: 'Кітаптың қысқа мазмұны',
    short: 'мазмұн',
    target: 3,
    icon: 'list',
    hint: 'Оқып біткен кітабыңды досыңа айтып бергендей бес-алты сөйлеммен баянда.',
    placeholder: 'Бұл кітап ... туралы. Басында...',
    minLength: 80,
  },
  {
    kind: 'letter',
    block: 'create',
    title: 'Кейіпкерге хат',
    short: 'хат',
    target: 1,
    icon: 'mail',
    hint: 'Ұнаған не ренжіткен кейіпкерге хат жаз. Оған не айтқың келеді, қандай кеңес бересің?',
    placeholder: 'Сәлем, ...! Сенің кітабыңды оқып шықтым...',
    minLength: 80,
  },
  {
    kind: 'ending',
    block: 'create',
    title: 'Басқаша соңы',
    short: 'соңы',
    target: 1,
    icon: 'feather',
    hint: 'Кітап басқаша аяқталса қалай болар еді? Өз нұсқаңды жаз.',
    placeholder: 'Егер мен автор болсам, соңы былай бітер еді...',
    minLength: 80,
  },
];

export function noteTask(kind: NoteKind): NoteTask {
  return NOTE_TASKS.find((task) => task.kind === kind) ?? NOTE_TASKS[0];
}

export function noteTaskLabel(kind: NoteKind): string {
  return noteTask(kind).title;
}
