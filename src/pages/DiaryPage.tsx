import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import {
  BookCover,
  Card,
  Chip,
  EmptyState,
  PageHeader,
  SectionTitle,
  StatTile,
  StatusBadge,
} from '../components/ui';
import { HABIT_SUGGESTIONS, genreLabel } from '../lib/constants';
import {
  addDays,
  localDateKey,
  shortDate,
  weekdayShort,
} from '../lib/date';
import { errorMessage } from '../lib/errors';
import { completedEbooks } from '../lib/progress';
import type { MediaItem, ReadingEntry, Review } from '../lib/types';
import { useAuth } from '../state/AuthContext';
import { useStudentData } from '../state/StudentDataContext';

type DiaryTab = 'all' | 'books' | 'reviews' | 'media' | 'habits';

const TABS: { id: DiaryTab; label: string }[] = [
  { id: 'all', label: 'Барлығы' },
  { id: 'books', label: 'Кітаптар' },
  { id: 'reviews', label: 'Пікірлер' },
  { id: 'media', label: 'Суреттер' },
  { id: 'habits', label: 'Әдеттер' },
];

function ReadingBookList({
  entries,
  snapshot,
  limit,
}: {
  entries: ReadingEntry[];
  snapshot: ReturnType<typeof useStudentData>['snapshot'];
  limit?: number;
}) {
  const completed = completedEbooks(snapshot.books, snapshot.progress);
  const sortedEntries = [...entries].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  const sortedEbooks = [...completed].sort((a, b) => {
    const aDate = snapshot.progress.find((item) => item.bookId === a.id)?.completedAt ?? '';
    const bDate = snapshot.progress.find((item) => item.bookId === b.id)?.completedAt ?? '';
    return bDate.localeCompare(aDate);
  });
  const total = sortedEntries.length + sortedEbooks.length;
  if (total === 0) {
    return (
      <EmptyState
        icon="book"
        title="Әзірге кітап жоқ"
        text="Алғашқы кітабыңды оқып, оқырман күнделігіңді баста."
        action={
          <Link to="/library" className="btn btn--primary btn--md">
            Кітапханаға өту
          </Link>
        }
      />
    );
  }
  return (
    <div className="diary-list">
      {sortedEntries.slice(0, limit).map((entry) => (
        <article key={entry.id} className="diary-item">
          <span className="diary-item__icon diary-item__icon--blue">
            <Icon name="book" size={22} />
          </span>
          <div className="diary-item__body">
            <div className="diary-item__title">
              <h3>{entry.title}</h3>
              <StatusBadge status={entry.status} />
            </div>
            <p>
              {entry.author} · {genreLabel(entry.genre)} · {entry.pages} бет
            </p>
            <small>
              {shortDate(entry.createdAt)}
              {entry.status === 'approved' ? ` · +${entry.xpAwarded} ұпай` : ''}
            </small>
          </div>
        </article>
      ))}
      {sortedEbooks.slice(0, Math.max(0, (limit ?? total) - sortedEntries.length)).map((book) => {
        const itemProgress = snapshot.progress.find((item) => item.bookId === book.id);
        return (
          <article key={`ebook-${book.id}`} className="diary-item">
            <BookCover book={book} size="sm" />
            <div className="diary-item__body">
              <div className="diary-item__title">
                <h3>{book.title}</h3>
                <Chip tone="green" icon="check">
                  Аяқталды
                </Chip>
              </div>
              <p>
                {book.author} · {genreLabel(book.genre)} · электрондық кітап
              </p>
              <small>{shortDate(itemProgress?.completedAt ?? itemProgress?.updatedAt ?? book.createdAt)}</small>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function ReviewHistory({ reviews }: { reviews: Review[] }) {
  const sorted = [...reviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (sorted.length === 0) {
    return (
      <EmptyState
        icon="pen"
        title="Әзірге пікір жоқ"
        text="Оқыған кітабың туралы алғашқы пікіріңді жаз. Ол мұғалім бекіткен соң күнделікте де сақталады."
        action={
          <Link to="/review/new" className="btn btn--primary btn--md">
            Пікір жазу
          </Link>
        }
      />
    );
  }
  return (
    <div className="diary-list">
      {sorted.map((review) => (
        <article key={review.id} className="diary-item diary-item--column">
          <div className="diary-item__body">
            <div className="diary-item__title">
              <h3>{review.title}</h3>
              <StatusBadge status={review.status} />
            </div>
            <p className="diary-item__book">
              <Icon name="bookOpen" size={16} />
              {review.bookTitle}
            </p>
            <p className="diary-item__text">{review.body}</p>
            <small>
              {shortDate(review.createdAt)}
              {review.status === 'approved' ? ` · +${review.xpAwarded} ұпай` : ''}
            </small>
          </div>
        </article>
      ))}
    </div>
  );
}

function MediaHistory({ media }: { media: MediaItem[] }) {
  const sorted = [...media].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (sorted.length === 0) {
    return (
      <EmptyState
        icon="image"
        title="Әзірге сурет жоқ"
        text="Оқыған кітабың бойынша сурет салып жүкте. Ол тексерілген соң галереяға және күнделікке қосылады."
        action={
          <Link to="/gallery/upload" className="btn btn--primary btn--md">
            Сурет жүктеу
          </Link>
        }
      />
    );
  }
  return (
    <div className="diary-media-grid">
      {sorted.map((item) => (
        <article key={item.id} className="diary-media">
          <span className="diary-media__image">
            {item.imageUrl ? (
              <img src={item.imageUrl} alt={item.caption} loading="lazy" decoding="async" />
            ) : (
              <Icon name="image" size={30} />
            )}
          </span>
          <div className="diary-media__body">
            <strong>{item.caption}</strong>
            <small>{shortDate(item.createdAt)}</small>
            <StatusBadge status={item.status} />
          </div>
        </article>
      ))}
    </div>
  );
}

function HabitsPanel() {
  const { backend } = useAuth();
  const { snapshot, refresh } = useStudentData();
  const { showToast } = useToast();
  const today = localDateKey();
  const [title, setTitle] = useState('');
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, index) => addDays(today, -6 + index)),
    [today],
  );
  const suggestions = HABIT_SUGGESTIONS.filter(
    (suggestion) =>
      !snapshot.habits.some(
        (habit) => habit.title.toLocaleLowerCase('kk') === suggestion.toLocaleLowerCase('kk'),
      ),
  );

  const handleAdd = async () => {
    if (title.trim().length < 2) return;
    setAdding(true);
    try {
      await backend.addHabit(title.trim());
      await refresh();
      showToast('Жаңа әдет қосылды!');
      setTitle('');
    } catch (error) {
      showToast(errorMessage(error), 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleToggle = async (habitId: string, date: string) => {
    setBusy(`${habitId}:${date}`);
    try {
      await backend.toggleHabitCheck(habitId, date);
      await refresh();
    } catch (error) {
      showToast(errorMessage(error), 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async (habitId: string, habitTitle: string) => {
    if (!window.confirm(`«${habitTitle}» әдетін және оның белгілерін жоюды қалайсың ба?`)) return;
    setBusy(habitId);
    try {
      await backend.deleteHabit(habitId);
      await refresh();
      showToast('Әдет жойылды.');
    } catch (error) {
      showToast(errorMessage(error), 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="habits-panel">
      <div className="habits-add">
        <div className="field">
          <label className="field__label" htmlFor="habit-title">
            Жаңа жақсы әдет қос
          </label>
          <div className="input-wrap">
            <Icon name="sparkles" size={20} />
            <input
              id="habit-title"
              className="input input--with-icon"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Мысалы: тәттіден бас тарту"
              maxLength={80}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  void handleAdd();
                }
              }}
            />
          </div>
        </div>
        <Button
          onClick={() => void handleAdd()}
          loading={adding}
          disabled={title.trim().length < 2}
          leftIcon={<Icon name="plus" size={18} />}
        >
          Қосу
        </Button>
      </div>
      {suggestions.length > 0 ? (
        <div className="habit-suggestions">
          <span>Ұсыныстар:</span>
          {suggestions.slice(0, 4).map((suggestion) => (
            <button key={suggestion} type="button" onClick={() => setTitle(suggestion)}>
              {suggestion}
            </button>
          ))}
        </div>
      ) : null}

      {snapshot.habits.length === 0 ? (
        <EmptyState
          icon="sparkles"
          title="Жеке әдеттерің әзірге жоқ"
          text="Кез келген жақсы әдетті қос: тәттіден бас тарту, үлкендерге алғыс айту, қоғамдық көлікте орын беру... Күн сайын белгілеп отыр."
        />
      ) : (
        <div className="habit-list">
          {snapshot.habits.map((habit) => {
            const checks = new Set(
              snapshot.habitChecks
                .filter((check) => check.habitId === habit.id)
                .map((check) => check.date),
            );
            const doneThisWeek = days.filter((date) => checks.has(date)).length;
            return (
              <article key={habit.id} className="habit-card">
                <div className="habit-card__head">
                  <div>
                    <h3>{habit.title}</h3>
                    <p>Осы аптада {doneThisWeek} / 7 күн</p>
                  </div>
                  <button
                    type="button"
                    className="icon-btn icon-btn--danger"
                    aria-label={`${habit.title} әдетін жою`}
                    onClick={() => void handleDelete(habit.id, habit.title)}
                    disabled={busy === habit.id}
                  >
                    <Icon name="trash" size={19} />
                  </button>
                </div>
                <div className="habit-days" role="group" aria-label={`${habit.title} бойынша 7 күндік белгі`}>
                  {days.map((date) => {
                    const done = checks.has(date);
                    const isToday = date === today;
                    const isBusy = busy === `${habit.id}:${date}`;
                    return (
                      <button
                        key={date}
                        type="button"
                        className={`habit-day ${done ? 'is-done' : ''} ${isToday ? 'is-today' : ''}`.trim()}
                        onClick={() => void handleToggle(habit.id, date)}
                        aria-pressed={done}
                        aria-label={`${date} күні орындалды ма?`}
                        title={date}
                        disabled={isBusy}
                      >
                        <span>{weekdayShort(date)}</span>
                        <span className="habit-day__mark">
                          {isBusy ? <span className="spinner spinner--small" /> : done ? <Icon name="check" size={17} /> : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}
      <p className="habits-note">
        <Icon name="info" size={17} />
        Жеке әдеттер — күнделікті жеңістер. Олар оқу ұпайына есептелмейді, бірақ
        өсуіңді көрсетеді.
      </p>
    </div>
  );
}

export function DiaryPage() {
  const { snapshot } = useStudentData();
  const { student, readingEntries, reviews, media, habits, books, progress } = snapshot;
  const [tab, setTab] = useState<DiaryTab>('all');
  const ownReviews = reviews
    .filter((review) => review.studentId === student.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const ownMedia = media
    .filter((item) => item.studentId === student.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const completed = completedEbooks(books, progress);
  const counts: Record<DiaryTab, number> = {
    all: readingEntries.length + completed.length + ownReviews.length + ownMedia.length + habits.length,
    books: readingEntries.length + completed.length,
    reviews: ownReviews.length,
    media: ownMedia.length,
    habits: habits.length,
  };

  return (
    <div className="diary-page">
      <PageHeader
        backTo="/profile"
        eyebrow="Оқырман күнделігі"
        title="Менің жолым"
        subtitle="Оқыған кітаптарың, пікірлерің, суреттерің және жақсы әдеттерің бір жерде жиналады."
        actions={
          <Link to="/review/new" className="btn btn--primary btn--md">
            <Icon name="pen" size={19} />
            <span>Пікір жазу</span>
          </Link>
        }
      />

      <div className="diary-summary">
        <StatTile icon="bookOpen" label="Кітап" value={counts.books} tone="blue" />
        <StatTile icon="message" label="Пікір" value={counts.reviews} tone="amber" />
        <StatTile icon="image" label="Сурет" value={counts.media} tone="lavender" />
        <StatTile icon="sparkles" label="Әдет" value={counts.habits} tone="green" />
      </div>

      <div className="diary-tabs" role="tablist" aria-label="Күнделік бөлімдері">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={tab === item.id ? 'is-active' : ''}
            onClick={() => setTab(item.id)}
          >
            {item.label}
            <span>{counts[item.id]}</span>
          </button>
        ))}
      </div>

      {tab === 'all' ? (
        <div className="diary-all">
          {counts.books === 0 && counts.reviews === 0 && counts.media === 0 && counts.habits === 0 ? (
            <Card>
              <EmptyState
                icon="bookOpen"
                title="Күнделігің әлі бос"
                text="Бірінші кітабыңды оқып, пікір жаз немесе сурет сал. Бәрі осы жерде сақталады."
                action={
                  <Link to="/library" className="btn btn--primary btn--md">
                    Кітапханаға өту
                  </Link>
                }
              />
            </Card>
          ) : (
            <>
              <Card>
                <SectionTitle
                  title="Соңғы кітаптар"
                  action={<button type="button" className="text-link" onClick={() => setTab('books')}>Барлығы</button>}
                />
                <ReadingBookList entries={readingEntries} snapshot={snapshot} limit={3} />
              </Card>
              <Card>
                <SectionTitle
                  title="Соңғы пікірлер"
                  action={<button type="button" className="text-link" onClick={() => setTab('reviews')}>Барлығы</button>}
                />
                <ReviewHistory reviews={ownReviews.slice(0, 2)} />
              </Card>
              <Card>
                <SectionTitle
                  title="Соңғы суреттер"
                  action={<button type="button" className="text-link" onClick={() => setTab('media')}>Барлығы</button>}
                />
                <MediaHistory media={ownMedia.slice(0, 3)} />
              </Card>
              <Card className="diary-habits-tease">
                <div>
                  <span className="card-heading__icon card-heading__icon--green">
                    <Icon name="sparkles" size={23} />
                  </span>
                  <div>
                    <h2>Жеке әдеттер</h2>
                    <p>Күнделікті жақсы әдеттеріңді белгілеп отыр.</p>
                  </div>
                </div>
                <Button variant="secondary" onClick={() => setTab('habits')}>
                  Әдеттерге өту
                </Button>
              </Card>
            </>
          )}
        </div>
      ) : null}

      {tab === 'books' ? (
        <Card>
          <ReadingBookList entries={readingEntries} snapshot={snapshot} />
        </Card>
      ) : null}

      {tab === 'reviews' ? (
        <Card>
          <ReviewHistory reviews={ownReviews} />
        </Card>
      ) : null}

      {tab === 'media' ? (
        <Card>
          <MediaHistory media={ownMedia} />
        </Card>
      ) : null}

      {tab === 'habits' ? (
        <Card>
          <HabitsPanel />
        </Card>
      ) : null}
    </div>
  );
}
