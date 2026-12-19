import { useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import { Card, EmptyState, PageHeader, SectionTitle } from '../components/ui';
import { formatDateKey, localDateKey } from '../lib/date';
import { errorMessage } from '../lib/errors';
import type { Quiz, QuizQuestion } from '../lib/types';
import { useAuth } from '../state/AuthContext';
import { useTeacherData } from '../state/TeacherDataContext';

function emptyQuestion(): QuizQuestion {
  return { text: '', options: ['', '', ''], correct: 0 };
}

export function TeacherQuizzesPage() {
  const { backend } = useAuth();
  const { snapshot, refresh, selectedClass } = useTeacherData();
  const { showToast } = useToast();
  const activeClass = selectedClass ?? snapshot.classes[0] ?? null;
  const quizzes = activeClass
    ? snapshot.quizzes
        .filter((quiz) => quiz.classId === activeClass.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : [];
  const students = snapshot.students;

  const [editing, setEditing] = useState<Quiz | null>(null);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [bookTitle, setBookTitle] = useState('');
  const [questions, setQuestions] = useState<QuizQuestion[]>([emptyQuestion()]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [resultsFor, setResultsFor] = useState<string | null>(null);

  const startNew = () => {
    setEditing(null);
    setTitle('');
    setBookTitle('');
    setQuestions([emptyQuestion()]);
    setError(null);
    setOpen(true);
  };

  const startEdit = (quiz: Quiz) => {
    setEditing(quiz);
    setTitle(quiz.title);
    setBookTitle(quiz.bookTitle);
    setQuestions(quiz.questions.map((q) => ({ ...q, options: [...q.options] })));
    setError(null);
    setOpen(true);
  };

  const updateQuestion = (index: number, change: Partial<QuizQuestion>) =>
    setQuestions((list) => list.map((q, i) => (i === index ? { ...q, ...change } : q)));

  const updateOption = (qIndex: number, oIndex: number, value: string) =>
    setQuestions((list) =>
      list.map((q, i) =>
        i === qIndex ? { ...q, options: q.options.map((o, j) => (j === oIndex ? value : o)) } : q,
      ),
    );

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeClass) return;
    setError(null);
    setSaving(true);
    try {
      await backend.saveQuiz({
        id: editing?.id,
        classId: activeClass.id,
        title,
        bookTitle,
        questions,
      });
      await refresh();
      showToast(editing ? 'Тест жаңартылды.' : 'Тест қосылды. Оқушылар оны Read бөлімінен көреді.');
      setOpen(false);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (quiz: Quiz) => {
    if (!window.confirm(`«${quiz.title}» тесті мен оның нәтижелері өшеді. Өшірейін бе?`)) return;
    try {
      await backend.deleteQuiz(quiz.id);
      await refresh();
      showToast('Тест өшірілді.');
    } catch (caught) {
      showToast(errorMessage(caught), 'error');
    }
  };

  if (!activeClass) {
    return (
      <Card>
        <EmptyState icon="list" title="Алдымен сынып құрыңыз" text="Тест сыныпқа арналады. «Шолу» бетінен сынып ашыңыз." />
      </Card>
    );
  }

  return (
    <div className="teacher-quizzes-page">
      <PageHeader
        eyebrow="Тест"
        title="Кітап бойынша тест"
        subtitle={`${activeClass.name}. Сұрақты өзіңіз жазасыз, балалар Read бөлімінде тапсырады. Әр дұрыс жауапқа 1 ұпай, тек алғашқы талпыныста.`}
        actions={
          <Button onClick={startNew} leftIcon={<Icon name="plus" size={18} />}>
            Тест қосу
          </Button>
        }
      />

      {quizzes.length === 0 ? (
        <Card>
          <EmptyState
            icon="list"
            title="Әзірге тест жоқ"
            text="Бірінші тестті қосыңыз. Сұрақ саны шектеусіз дерлік, әр сұраққа екіден төртке дейін жауап нұсқасы."
            action={
              <Button onClick={startNew} leftIcon={<Icon name="plus" size={18} />}>
                Тест қосу
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="quiz-admin-list">
          {quizzes.map((quiz) => {
            const attempts = snapshot.quizAttempts.filter((a) => a.quizId === quiz.id);
            const best = new Map<string, { score: number; total: number; tries: number }>();
            attempts.forEach((a) => {
              const prev = best.get(a.studentId);
              best.set(a.studentId, {
                score: Math.max(prev?.score ?? 0, a.score),
                total: a.total,
                tries: (prev?.tries ?? 0) + 1,
              });
            });
            const showing = resultsFor === quiz.id;
            return (
              <Card key={quiz.id} className="quiz-admin-card">
                <SectionTitle
                  title={quiz.title}
                  subtitle={`${quiz.bookTitle ? `«${quiz.bookTitle}». ` : ''}${quiz.questions.length} сұрақ. ${best.size} оқушы тапсырды. Жаңартылған күні ${formatDateKey(localDateKey(new Date(quiz.updatedAt)))}.`}
                />
                <div className="quiz-admin-card__actions">
                  <Button size="sm" variant="secondary" onClick={() => startEdit(quiz)} leftIcon={<Icon name="edit" size={16} />}>
                    Түзету
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setResultsFor(showing ? null : quiz.id)}
                    leftIcon={<Icon name="chart" size={16} />}
                  >
                    {showing ? 'Нәтижені жабу' : 'Нәтиже'}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => void handleDelete(quiz)} leftIcon={<Icon name="trash" size={16} />}>
                    Өшіру
                  </Button>
                </div>
                {showing ? (
                  best.size === 0 ? (
                    <p className="quiz-admin-card__empty">Әзірге ешкім тапсырған жоқ.</p>
                  ) : (
                    <ul className="quiz-results">
                      {[...best.entries()]
                        .sort((a, b) => b[1].score - a[1].score)
                        .map(([studentId, item]) => (
                          <li key={studentId}>
                            <span>{students.find((s) => s.id === studentId)?.fullName ?? 'Өшірілген оқушы'}</span>
                            <b>
                              {item.score} / {item.total}
                            </b>
                            <small>{item.tries} рет тапсырды</small>
                          </li>
                        ))}
                    </ul>
                  )
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Тестті түзету' : 'Жаңа тест'} size="lg">
        <form className="form-stack" onSubmit={handleSave}>
          <div className="form-grid form-grid--two">
            <div className="field">
              <label className="field__label" htmlFor="quiz-title">
                Тесттің аты
              </label>
              <input
                id="quiz-title"
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                placeholder="Мысалы: Бірінші тарау бойынша"
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="quiz-book">
                Қай кітап
              </label>
              <input
                id="quiz-book"
                className="input"
                list="quiz-books"
                value={bookTitle}
                onChange={(e) => setBookTitle(e.target.value)}
                maxLength={160}
                placeholder="Міндетті емес"
              />
              <datalist id="quiz-books">
                {snapshot.books
                  .filter((b) => b.classId === activeClass.id)
                  .map((b) => (
                    <option key={b.id} value={b.title} />
                  ))}
              </datalist>
            </div>
          </div>

          {questions.map((question, qIndex) => (
            <fieldset key={qIndex} className="quiz-edit-question">
              <legend>{qIndex + 1}-сұрақ</legend>
              <textarea
                className="input"
                rows={2}
                value={question.text}
                onChange={(e) => updateQuestion(qIndex, { text: e.target.value })}
                maxLength={500}
                placeholder="Сұрақтың мәтіні"
              />
              {question.options.map((option, oIndex) => (
                <label key={oIndex} className="quiz-edit-option">
                  <input
                    type="radio"
                    name={`correct-${qIndex}`}
                    checked={question.correct === oIndex}
                    onChange={() => updateQuestion(qIndex, { correct: oIndex })}
                    aria-label="Дұрыс жауап"
                  />
                  <input
                    className="input"
                    value={option}
                    onChange={(e) => updateOption(qIndex, oIndex, e.target.value)}
                    maxLength={200}
                    placeholder={`${oIndex + 1}-нұсқа`}
                  />
                  {question.options.length > 2 ? (
                    <button
                      type="button"
                      className="icon-btn-plain"
                      aria-label="Нұсқаны алып тастау"
                      onClick={() =>
                        updateQuestion(qIndex, {
                          options: question.options.filter((_, j) => j !== oIndex),
                          correct:
                            question.correct === oIndex
                              ? 0
                              : (question.correct ?? 0) > oIndex
                                ? (question.correct ?? 0) - 1
                                : question.correct,
                        })
                      }
                    >
                      <Icon name="close" size={16} />
                    </button>
                  ) : null}
                </label>
              ))}
              <div className="quiz-edit-question__foot">
                <small>Дұрыс жауаптың алдындағы дөңгелекті белгілеңіз.</small>
                {question.options.length < 4 ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => updateQuestion(qIndex, { options: [...question.options, ''] })}
                  >
                    Нұсқа қосу
                  </Button>
                ) : null}
                {questions.length > 1 ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<Icon name="trash" size={15} />}
                    onClick={() => setQuestions((list) => list.filter((_, i) => i !== qIndex))}
                  >
                    Сұрақты өшіру
                  </Button>
                ) : null}
              </div>
            </fieldset>
          ))}

          <Button
            variant="secondary"
            onClick={() => setQuestions((list) => [...list, emptyQuestion()])}
            leftIcon={<Icon name="plus" size={18} />}
          >
            Сұрақ қосу
          </Button>

          {error ? (
            <div className="form-error" role="alert">
              <Icon name="alert" size={20} />
              <span>{error}</span>
            </div>
          ) : null}
          <div className="modal-actions">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Бас тарту
            </Button>
            <Button type="submit" loading={saving} leftIcon={<Icon name="check" size={18} />}>
              Сақтау
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
