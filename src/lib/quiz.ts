import { AppError } from './errors';
import type { QuizQuestion, SaveQuizInput } from './types';

/** Мұғалім жазған тестті тексеріп, тазалап береді. */
export function cleanQuizInput(input: SaveQuizInput): SaveQuizInput {
  const title = input.title.trim();
  if (title.length < 2) throw new AppError('VALIDATION', 'Тесттің атын жазыңыз.');
  if (input.questions.length === 0) throw new AppError('VALIDATION', 'Кемінде бір сұрақ қосыңыз.');
  if (input.questions.length > 50) throw new AppError('VALIDATION', 'Бір тестте 50 сұрақтан аспасын.');
  const questions: QuizQuestion[] = input.questions.map((question, index) => {
    const text = question.text.trim();
    const options = question.options.map((option) => option.trim()).filter(Boolean);
    if (!text) throw new AppError('VALIDATION', `${index + 1}-сұрақтың мәтіні бос тұр.`);
    if (options.length < 2) {
      throw new AppError('VALIDATION', `${index + 1}-сұраққа кемінде екі жауап нұсқасын жазыңыз.`);
    }
    const original = question.options[question.correct ?? -1]?.trim();
    const correct = original ? options.indexOf(original) : -1;
    if (correct < 0) throw new AppError('VALIDATION', `${index + 1}-сұрақтың дұрыс жауабын белгілеңіз.`);
    return { text: text.slice(0, 500), options: options.map((o) => o.slice(0, 200)), correct };
  });
  return {
    id: input.id,
    classId: input.classId,
    title: title.slice(0, 120),
    bookTitle: input.bookTitle.trim().slice(0, 160),
    questions,
  };
}
