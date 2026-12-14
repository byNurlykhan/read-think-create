import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { GuardedTextarea, type GuardedTextareaHandle } from '../components/GuardedTextarea';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import { Card, PageHeader } from '../components/ui';
import { REVIEW_HELPERS } from '../lib/constants';
import { errorMessage } from '../lib/errors';
import { countWords } from '../lib/progress';
import { useAuth } from '../state/AuthContext';
import { useStudentData } from '../state/StudentDataContext';

interface BookOption {
  value: string;
  label: string;
  bookId: string | null;
  bookTitle: string;
}

export function ReviewComposerPage() {
  const { backend } = useAuth();
  const { snapshot, refresh } = useStudentData();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const textareaRef = useRef<GuardedTextareaHandle>(null);

  const bookOptions = useMemo<BookOption[]>(() => {
    const options: BookOption[] = [];
    const startedBooks = snapshot.books.filter((book) =>
      snapshot.progress.some(
        (item) => item.bookId === book.id && (item.percent > 0 || item.completedAt),
      ),
    );
    for (const entry of snapshot.readingEntries) {
      options.push({
        value: `entry:${entry.id}`,
        label: `${entry.title} — ${entry.author}`,
        bookId: null,
        bookTitle: entry.title,
      });
    }
    for (const book of startedBooks) {
      options.push({
        value: `book:${book.id}`,
        label: `${book.title} — ${book.author}`,
        bookId: book.id,
        bookTitle: book.title,
      });
    }
    return options;
  }, [snapshot.books, snapshot.progress, snapshot.readingEntries]);

  const [choice, setChoice] = useState(() => {
    const wanted = searchParams.get('book');
    if (wanted) {
      const matched = bookOptions.find(
        (option) => option.bookTitle.toLocaleLowerCase('kk') === wanted.toLocaleLowerCase('kk'),
      );
      if (matched) return matched.value;
    }
    return bookOptions[0]?.value ?? 'other';
  });
  const [customBookTitle, setCustomBookTitle] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedOption = bookOptions.find((option) => option.value === choice) ?? null;
  const bookTitle =
    choice === 'other' ? customBookTitle.trim() : selectedOption?.bookTitle ?? '';
  const bookId = choice === 'other' ? null : selectedOption?.bookId ?? null;
  const words = countWords(body);
  const canSubmit = body.trim().length >= 20 && bookTitle.length > 0;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!bookTitle) {
      setError('Қай кітап туралы жазғаныңды таңда немесе атын жаз.');
      return;
    }
    if (body.trim().length < 20) {
      setError('Пікір кемінде 20 таңба болуы керек. Ойыңды толықтап жаз.');
      return;
    }
    const typingStats = textareaRef.current?.getStats(body) ?? {
      keystrokes: 0,
      durationMs: 0,
      wpm: 0,
      blockedPaste: 0,
      maxInputDelta: 0,
      suspicious: false,
    };
    setSubmitting(true);
    try {
      await backend.submitReview({
        bookId,
        bookTitle,
        title: title.trim() || `${bookTitle} туралы пікір`,
        body: body.trim(),
        typingStats,
      });
      await refresh();
      showToast('Пікірің мұғалім тексеруіне жіберілді. Бекітілген соң лентаға шығады.');
      navigate('/feed');
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="narrow-page">
      <PageHeader
        backTo="/feed"
        eyebrow="Ойлан және жаз"
        title="Пікір жазу"
        subtitle="Оқыған кітабың туралы өз ойыңды бөліс. Пікіріңді мұғалім тексерген соң сынып лентасына шығарады."
      />

      <Card className="form-card">
        <form className="form-stack" onSubmit={handleSubmit}>
          <div className="field">
            <label className="field__label" htmlFor="review-book">
              Қай кітап туралы жазып отырсың?
            </label>
            <select
              id="review-book"
              className="input"
              value={choice}
              onChange={(event) => setChoice(event.target.value)}
            >
              {bookOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
              <option value="other">Басқа кітап...</option>
            </select>
          </div>

          {choice === 'other' ? (
            <div className="field">
              <label className="field__label" htmlFor="review-other-book">
                Кітап аты
              </label>
              <input
                id="review-other-book"
                className="input"
                value={customBookTitle}
                onChange={(event) => setCustomBookTitle(event.target.value)}
                placeholder="Мысалы: Қыс"
                maxLength={160}
                autoComplete="off"
              />
            </div>
          ) : null}

          <div className="field">
            <label className="field__label" htmlFor="review-title">
              Пікір тақырыбы
            </label>
            <input
              id="review-title"
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Мысалы: Кітап — менің досым"
              maxLength={120}
              autoComplete="off"
            />
            <p className="field__hint">Бос қалдырсаң, тақырыпты өзіміз қоямыз.</p>
          </div>

          <div className="field">
            <div className="field__label-row">
              <label className="field__label" htmlFor="review-body">
                Пікірің
              </label>
              <span className="char-count">
                {body.trim().length} / 3000 таңба · {words} сөз
              </span>
            </div>
            <GuardedTextarea
              ref={textareaRef}
              id="review-body"
              value={body}
              onChange={setBody}
              rows={9}
              maxLength={3000}
              placeholder="Оқыған кітабың туралы ойыңды осында жаз..."
            />
          </div>

          <div className="review-helpers">
            <div className="review-helpers__head">
              <Icon name="bulb" size={21} />
              <strong>Жазуға көмектесетін сұрақтар</strong>
            </div>
            <div className="review-helpers__grid">
              {REVIEW_HELPERS.map((helper) => (
                <p key={helper}>{helper}</p>
              ))}
            </div>
          </div>

          <div className="form-info">
            <Icon name="shield" size={20} />
            <span>
              Жазба қарқының мұғалім тексере алады. Пікірің бекітілген соң сыныптастар
              оған тек дайын жылы реакциялармен жауап береді.
            </span>
          </div>

          {error ? (
            <div className="form-error" role="alert">
              <Icon name="alert" size={20} />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="form-actions">
            <Button variant="ghost" onClick={() => navigate('/feed')}>
              Бас тарту
            </Button>
            <Button
              type="submit"
              loading={submitting}
              disabled={!canSubmit}
              leftIcon={<Icon name="send" size={19} />}
            >
              Мұғалімге жіберу
            </Button>
          </div>
          <p className="form-footnote">
            <Icon name="info" size={17} />
            Пікір алдымен мұғалімнің тексеруіне түседі. Мақұлданған соң ғана ұпай
            беріледі және ол сынып лентасында пайда болады.
          </p>
        </form>
      </Card>
    </div>
  );
}
