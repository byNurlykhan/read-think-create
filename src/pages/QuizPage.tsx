import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import { Card, EmptyState, PageHeader } from '../components/ui';
import { errorMessage } from '../lib/errors';
import type { QuizResult } from '../lib/types';
import { useAuth } from '../state/AuthContext';
import { useStudentData } from '../state/StudentDataContext';

export function QuizPage() {
  const { quizId } = useParams();
  const { backend } = useAuth();
  const { snapshot, refresh } = useStudentData();
  const { showToast } = useToast();
  const quiz = snapshot.quizzes.find((item) => item.id === quizId);
  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    quiz ? quiz.questions.map(() => null) : [],
  );
  const [result, setResult] = useState<QuizResult | null>(null);
  const [sending, setSending] = useState(false);

  if (!quiz) {
    return (
      <Card>
        <EmptyState
          icon="list"
          title="Тест табылмады"
          text="Мұғалім оны өшірген болуы мүмкін."
          action={
            <Link to="/tasks" className="btn btn--primary btn--md">
              Тапсырмаларға оралу
            </Link>
          }
        />
      </Card>
    );
  }

  const answered = answers.filter((a) => a !== null).length;
  const tries = snapshot.quizAttempts.filter((a) => a.quizId === quiz.id).length;

  const submit = async () => {
    if (answered < quiz.questions.length) {
      showToast('Барлық сұраққа жауап бер.', 'error');
      return;
    }
    setSending(true);
    try {
      const res = await backend.submitQuiz(quiz.id, answers.map((a) => a ?? -1));
      setResult(res);
      await refresh();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (caught) {
      showToast(errorMessage(caught), 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="narrow-page quiz-page">
      <PageHeader
        backTo="/tasks"
        eyebrow="Read. Тест"
        title={quiz.title}
        subtitle={`${quiz.bookTitle ? `«${quiz.bookTitle}». ` : ''}${quiz.questions.length} сұрақ. ${
          tries === 0 ? 'Әр дұрыс жауапқа 1 ұпай аласың.' : 'Қайта тапсыруға болады, бірақ ұпай алғашқы жолы ғана берілген.'
        }`}
      />

      {result ? (
        <Card className="quiz-result">
          <span className="quiz-result__score">
            {result.score} / {result.total}
          </span>
          <p>
            {result.score === result.total
              ? 'Бәрі дұрыс! Кітапты мұқият оқығаның көрініп тұр.'
              : result.score >= result.total / 2
                ? 'Жаман емес. Қателескен жерлеріңді кітаптан қайта тауып оқы.'
                : 'Кітапқа тағы бір үңіліп шық, сосын қайта тапсырып көр.'}
            {result.xp > 0 ? ` +${result.xp} ұпай.` : ''}
          </p>
          <div className="quiz-result__actions">
            <Button
              variant="secondary"
              onClick={() => {
                setResult(null);
                setAnswers(quiz.questions.map(() => null));
              }}
            >
              Қайта тапсыру
            </Button>
            <Link to="/tasks" className="btn btn--primary btn--md">
              Тапсырмаларға оралу
            </Link>
          </div>
        </Card>
      ) : (
        <>
          {quiz.questions.map((question, qIndex) => (
            <Card key={qIndex} className="quiz-question">
              <h3>
                {qIndex + 1}. {question.text}
              </h3>
              <div className="quiz-options">
                {question.options.map((option, oIndex) => (
                  <label
                    key={oIndex}
                    className={`quiz-option ${answers[qIndex] === oIndex ? 'is-picked' : ''}`.trim()}
                  >
                    <input
                      type="radio"
                      name={`q-${qIndex}`}
                      checked={answers[qIndex] === oIndex}
                      onChange={() =>
                        setAnswers((list) => list.map((a, i) => (i === qIndex ? oIndex : a)))
                      }
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
            </Card>
          ))}
          <div className="quiz-submit">
            <small>
              {answered} / {quiz.questions.length} сұраққа жауап берілді
            </small>
            <Button
              loading={sending}
              disabled={answered < quiz.questions.length}
              onClick={() => void submit()}
              leftIcon={<Icon name="send" size={18} />}
            >
              Жіберу
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
