import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { GuardedTextarea } from '../components/GuardedTextarea';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import { Card, PageHeader } from '../components/ui';
import { GENRES, READING_QUESTIONS } from '../lib/constants';
import { errorMessage } from '../lib/errors';
import { xpForBook } from '../lib/progress';
import type { GenreId, ReadingAnswers } from '../lib/types';
import { useAuth } from '../state/AuthContext';
import { useStudentData } from '../state/StudentDataContext';

export function PhysicalBookPage() {
  const { backend } = useAuth();
  const { refresh } = useStudentData();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [title, setTitle] = useState(params.get('title') ?? '');
  const [author, setAuthor] = useState(params.get('author') ?? '');
  const [pages, setPages] = useState(Number(params.get('pages')) || 0);
  const [genre, setGenre] = useState<GenreId>((params.get('genre') as GenreId) || 'story');
  const [answers, setAnswers] = useState<ReadingAnswers>({
    hero: '',
    favoriteMoment: '',
    wouldDo: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const answerKeys: (keyof ReadingAnswers)[] = ['hero', 'favoriteMoment', 'wouldDo'];
  const ready =
    title.trim().length > 0 &&
    author.trim().length >= 2 &&
    pages >= 1 &&
    answerKeys.every((key) => answers[key].trim().length >= 10);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!ready) {
      setError('Барлық өрісті толтырыңыз. Жауаптар кемінде 10 таңба болуы керек.');
      return;
    }
    setSubmitting(true);
    try {
      await backend.submitReadingEntry({
        title: title.trim(),
        author: author.trim(),
        pages,
        genre,
        answers,
      });
      await refresh();
      showToast('Кітап жазбаң мұғалім тексеруіне жіберілді.');
      navigate('/library');
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="narrow-page">
      <PageHeader
        backTo="/library"
        title="Оқыған кітабым"
        subtitle="Қағаз кітап оқыдың ба? Ол туралы қысқаша жазып, үш сұраққа жауап бер."
        eyebrow="Оқырман күнделігі"
      />

      <Card className="form-card">
        <form className="form-stack" onSubmit={handleSubmit}>
          <div className="form-grid form-grid--two">
            <div className="field">
              <label className="field__label" htmlFor="book-title">
                Кітап аты
              </label>
              <input
                id="book-title"
                className="input"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Мысалы: Кішкентай ханзада"
                maxLength={160}
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="book-author">
                Авторы
              </label>
              <input
                id="book-author"
                className="input"
                value={author}
                onChange={(event) => setAuthor(event.target.value)}
                placeholder="Мысалы: Антуан де Сент-Экзюпери"
                maxLength={100}
                autoComplete="off"
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="book-pages">
                Бет саны
              </label>
              <input
                id="book-pages"
                className="input"
                type="number"
                inputMode="numeric"
                min={1}
                max={5000}
                value={pages === 0 ? '' : pages}
                onChange={(event) => setPages(Number(event.target.value) || 0)}
                placeholder="Мысалы: 96"
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="book-genre">
                Жанры
              </label>
              <select
                id="book-genre"
                className="input"
                value={genre}
                onChange={(event) => setGenre(event.target.value as GenreId)}
              >
                {GENRES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="answers-list">
            {READING_QUESTIONS.map((question, index) => {
              const key = answerKeys[index];
              return (
                <div key={question.title} className="answer-block">
                  <div className="answer-block__head">
                    <span className="answer-block__number">{index + 1}</span>
                    <div>
                      <label className="field__label" htmlFor={`answer-${key}`}>
                        {question.title}
                      </label>
                      <p>{question.prompt}</p>
                    </div>
                  </div>
                  <GuardedTextarea
                    id={`answer-${key}`}
                    value={answers[key]}
                    onChange={(value) => setAnswers((current) => ({ ...current, [key]: value }))}
                    rows={4}
                    maxLength={1000}
                    placeholder="Өз сөзіңмен жаз..."
                  />
                </div>
              );
            })}
          </div>

          <div className="points-banner">
            <span className="points-banner__icon">
              <Icon name="star" size={24} filled />
            </span>
            <div>
              <strong>Мұғалім бекіткен соң {xpForBook(pages)} ұпай</strong>
              <p>
                Ұпай кітап көлеміне қарай беріледі (ең көбі 20 ұпай), ал бекітілген
                кітап сыныптың білім ағашына жаңа жапырақ қосады.
              </p>
            </div>
          </div>

          {error ? (
            <div className="form-error" role="alert">
              <Icon name="alert" size={20} />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="form-actions">
            <Button variant="ghost" onClick={() => navigate('/library')}>
              Бас тарту
            </Button>
            <Button
              type="submit"
              loading={submitting}
              disabled={!ready}
              leftIcon={<Icon name="send" size={19} />}
            >
              Мұғалімге жіберу
            </Button>
          </div>
          <p className="form-footnote">
            <Icon name="info" size={17} />
            Жіберілген жазба мұғалім тексерген соң ғана ұпайға және кітапханаға қосылады.
          </p>
        </form>
      </Card>
    </div>
  );
}
