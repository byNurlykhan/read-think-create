import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { GuardedTextarea } from '../components/GuardedTextarea';
import { Icon, type IconName } from '../components/Icon';
import { KnowledgeTree } from '../components/KnowledgeTree';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import {
  BookCover,
  Card,
  Chip,
  EmptyState,
  ProgressBar,
  SectionTitle,
  StatTile,
} from '../components/ui';
import { MOODS, WEEKLY_TASKS } from '../lib/constants';
import {
  formatDateKey,
  localDateKey,
  shortDate,
  timeGreeting,
} from '../lib/date';
import { errorMessage } from '../lib/errors';
import {
  completedEbooks,
  currentStreak,
  displayStudentName,
  getRank,
  xpForDailyPages,
} from '../lib/progress';
import type { DailyLog, DailyLogInput, Review } from '../lib/types';
import { useAuth } from '../state/AuthContext';
import { useStudentData } from '../state/StudentDataContext';

const QUICK_ACTIONS: { to: string; label: string; hint: string; icon: IconName; tone: string }[] = [
  { to: '/review/new', label: 'Пікір жазу', hint: 'Оқығаның туралы ойлан', icon: 'pen', tone: 'blue' },
  { to: '/gallery/upload', label: 'Сурет жүктеу', hint: 'Шығармаңды бөліс', icon: 'camera', tone: 'amber' },
  { to: '/feed', label: 'Сынып лентасы', hint: 'Достарыңның пікірлері', icon: 'message', tone: 'lavender' },
  { to: '/ulan', label: 'Ұлан газеті', hint: 'Мақала жібер', icon: 'feather', tone: 'green' },
];

function defaultWeeklyPrompt(): string {
  const week = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000));
  return WEEKLY_TASKS[Math.abs(week) % WEEKLY_TASKS.length];
}

function DailyLogCard({
  todayLog,
  streak,
  onSave,
}: {
  todayLog: DailyLog | null;
  streak: number;
  onSave: (input: DailyLogInput) => Promise<void>;
}) {
  const today = localDateKey();
  const [minutes, setMinutes] = useState(todayLog?.minutes ?? 0);
  const [pages, setPages] = useState(todayLog?.pages ?? 0);
  const [mood, setMood] = useState<number | null>(todayLog?.mood ?? null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setMinutes(todayLog?.minutes ?? 0);
    setPages(todayLog?.pages ?? 0);
    setMood(todayLog?.mood ?? null);
  }, [todayLog?.minutes, todayLog?.pages, todayLog?.mood]);

  const handleSave = async () => {
    if (minutes <= 0 && pages <= 0) return;
    setSaving(true);
    try {
      await onSave({ date: today, minutes, pages, mood });
    } finally {
      setSaving(false);
    }
  };

  const selectedMood = MOODS.find((item) => item.value === mood);
  const logged = Boolean(todayLog);

  return (
    <Card className="daily-card">
      <div className="daily-card__head">
        <div className="card-heading">
          <span className="card-heading__icon card-heading__icon--blue">
            <Icon name="bookOpen" size={23} />
          </span>
          <div>
            <h2>Бүгінгі оқу</h2>
            <p>{formatDateKey(today)} · оқығаныңды белгіле</p>
          </div>
        </div>
        <span className="streak-chip" title="Қатарынан оқыған күндер">
          <Icon name="flame" size={20} filled />
          <strong>{streak}</strong>
          <span>күн</span>
        </span>
      </div>

      <div className="daily-grid">
        <div className="daily-fields">
          <label className="metric-field">
            <span className="metric-field__label">
              <Icon name="clock" size={18} />
              Оқу уақыты
            </span>
            <span className="metric-input">
              <input
                type="number"
                min={0}
                max={600}
                inputMode="numeric"
                value={minutes === 0 ? '' : minutes}
                placeholder="0"
                onChange={(event) =>
                  setMinutes(Math.min(600, Math.max(0, Number(event.target.value) || 0)))
                }
                aria-label="Оқу уақыты, минут"
              />
              <span>минут</span>
            </span>
          </label>
          <label className="metric-field">
            <span className="metric-field__label">
              <Icon name="list" size={18} />
              Оқылған бет
            </span>
            <span className="metric-input">
              <input
                type="number"
                min={0}
                max={500}
                inputMode="numeric"
                value={pages === 0 ? '' : pages}
                placeholder="0"
                onChange={(event) =>
                  setPages(Math.min(500, Math.max(0, Number(event.target.value) || 0)))
                }
                aria-label="Оқылған бет саны"
              />
              <span>бет</span>
            </span>
          </label>
        </div>

        <div className="mood-block">
          <span className="metric-field__label">
            <Icon name="sparkles" size={18} />
            Оқудан кейінгі көңіл күйің
          </span>
          <div className="mood-picker" role="group" aria-label="Көңіл күйді таңдау">
            {MOODS.map((item) => (
              <button
                key={item.value}
                type="button"
                className={`mood-option ${mood === item.value ? 'is-selected' : ''}`.trim()}
                onClick={() => setMood(item.value)}
                aria-label={item.label}
                aria-pressed={mood === item.value}
                title={item.label}
              >
                <span aria-hidden="true">{item.emoji}</span>
              </button>
            ))}
          </div>
          <p className="mood-caption">
            {selectedMood ? `Көңіл күйің: ${selectedMood.label}` : 'Қаласаң, көңіл күйіңді таңда.'}
          </p>
        </div>
      </div>

      <div className="daily-card__foot">
        <p className="points-note">
          <Icon name="star" size={17} />
          10 бет = 1 ұпай, күніне ең көбі 10 ұпай
        </p>
        <Button
          onClick={() => void handleSave()}
          loading={saving}
          disabled={minutes <= 0 && pages <= 0}
          leftIcon={<Icon name="check" size={19} />}
        >
          {logged ? 'Жаңарту' : 'Сақтау'}
        </Button>
      </div>
    </Card>
  );
}

function weeklyPreview(text: string, limit = 180): string {
  const clean = text.trim();
  return clean.length > limit ? `${clean.slice(0, limit).trimEnd()}…` : clean;
}

function FeedPreview({
  reviews,
  nameOf,
}: {
  reviews: Review[];
  nameOf: (studentId: string) => string;
}) {
  return (
    <Card className="feed-preview">
      <SectionTitle
        title="Сынып лентасы"
        subtitle="Достарың не оқыды?"
        action={
          <Link to="/feed" className="text-link">
            Барлығы
            <Icon name="arrowRight" size={18} />
          </Link>
        }
      />
      {reviews.length === 0 ? (
        <EmptyState
          icon="message"
          title="Лента әзірге бос"
          text="Бірінші пікір жаз — мұғалім бекіткен соң осында жарияланады."
        />
      ) : (
        <div className="feed-preview__list">
          {reviews.map((review) => (
            <Link key={review.id} to="/feed" className="feed-mini">
              <span className="feed-mini__icon">
                <Icon name="book" size={20} />
              </span>
              <div>
                <span className="feed-mini__meta">
                  {nameOf(review.studentId)} · {shortDate(review.createdAt)}
                </span>
                <strong>{review.title}</strong>
                <p>{weeklyPreview(review.body, 130)}</p>
                <small>{review.bookTitle}</small>
              </div>
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}

export function HomePage() {
  const { snapshot, refresh } = useStudentData();
  const { backend } = useAuth();
  const { showToast } = useToast();
  const { student, classInfo, books, classmates, readingEntries, progress, reviews, dailyLogs } =
    snapshot;
  const today = localDateKey();
  const todayLog = dailyLogs.find((log) => log.date === today) ?? null;
  const streak = currentStreak(dailyLogs, today);
  const rank = getRank(student.xp);
  const firstName = displayStudentName(student.fullName);

  const [weeklyOpen, setWeeklyOpen] = useState(false);
  const [weeklyBody, setWeeklyBody] = useState('');
  const [weeklySaving, setWeeklySaving] = useState(false);

  const weeklyPrompt = snapshot.weeklyTask?.prompt ?? defaultWeeklyPrompt();
  const weeklyDone = Boolean(snapshot.weeklyResponse);

  const nameOf = useMemo(() => {
    const names = new Map(classmates.map((mate) => [mate.id, mate.fullName]));
    return (studentId: string) => names.get(studentId) ?? 'Оқушы';
  }, [classmates]);

  const approvedEntries = readingEntries.filter((entry) => entry.status === 'approved');
  const ebookCompletions = completedEbooks(books, progress);
  const ownApprovedReviews = reviews.filter(
    (review) => review.studentId === student.id && review.status === 'approved',
  );
  const ownApprovedMedia = snapshot.media.filter(
    (item) => item.studentId === student.id && item.status === 'approved',
  );

  const activeProgress = [...progress]
    .filter(
      (item) =>
        item.percent > 0 &&
        !item.completedAt &&
        books.some((book) => book.id === item.bookId),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const activeBook = activeProgress
    ? books.find((book) => book.id === activeProgress.bookId) ?? null
    : null;
  const nextBook =
    books.find((book) => !progress.some((item) => item.bookId === book.id)) ??
    books[0] ??
    null;
  const featuredBook = activeBook ?? nextBook;

  const approvedFeed = reviews
    .filter((review) => review.status === 'approved')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const leaderboard = [...classmates].sort((a, b) => b.xp - a.xp);
  const ownPosition = leaderboard.findIndex((mate) => mate.id === student.id);

  const handleSaveLog = async (input: DailyLogInput) => {
    const previousXp = todayLog?.xpAwarded ?? 0;
    const nextXp = xpForDailyPages(input.pages);
    try {
      await backend.saveDailyLog(input);
      await refresh();
      if (nextXp > previousXp) {
        showToast(`Оқуың сақталды! +${nextXp - previousXp} ұпай`);
      } else {
        showToast('Оқуың сақталды!');
      }
    } catch (error) {
      showToast(errorMessage(error), 'error');
      throw error;
    }
  };

  const handleWeeklySubmit = async () => {
    if (weeklyDone) return;
    setWeeklySaving(true);
    try {
      await backend.saveWeeklyResponse(weeklyPrompt, weeklyBody);
      await refresh();
      showToast('Апталық тапсырма орындалды! +5 ұпай');
      setWeeklyOpen(false);
      setWeeklyBody('');
    } catch (error) {
      showToast(errorMessage(error), 'error');
    } finally {
      setWeeklySaving(false);
    }
  };

  return (
    <div className="home-page">
      <section className="home-hero">
        <div className="home-hero__copy">
          <p className="eyebrow eyebrow--light">
            {timeGreeting()}, {firstName}!
          </p>
          <h1>
            Бүгін қай кітап әлеміне <em>саяхаттаймыз?</em>
          </h1>
          <p className="home-hero__lead">
            Әр оқылған бет сенің ойыңды кеңейтеді. Бүгін де бір жаңалық аш,
            бір ойды жазып қалдыр.
          </p>
          <div className="home-hero__actions">
            <Link
              to={activeBook ? `/read/${activeBook.id}` : '/library'}
              className="btn btn--amber btn--lg"
            >
              <Icon name="bookOpen" size={21} />
              <span>{activeBook ? 'Оқуды жалғастыру' : 'Кітапханаға өту'}</span>
            </Link>
            <Link to="/review/new" className="btn btn--secondary btn--lg home-hero__ghost">
              <Icon name="pen" size={20} />
              <span>Пікір жазу</span>
            </Link>
          </div>
          <div className="home-hero__tags">
            <span>
              <Icon name="flame" size={18} />
              {streak} күн қатарынан
            </span>
            <span>
              <Icon name="book" size={18} />
              {classInfo.leafCount} жапырақ
            </span>
          </div>
        </div>
        <div className="home-hero__rank">
          <div className="hero-ring">
            <svg viewBox="0 0 150 150" aria-hidden="true">
              <circle cx="75" cy="75" r="61" fill="none" stroke="rgba(255,255,255,.22)" strokeWidth="11" />
              <circle
                cx="75"
                cy="75"
                r="61"
                fill="none"
                stroke="#F5A524"
                strokeWidth="11"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 61}
                strokeDashoffset={(2 * Math.PI * 61 * (1 - rank.progressPercent / 100))}
                transform="rotate(-90 75 75)"
              />
            </svg>
            <span className="hero-ring__emoji" aria-hidden="true">
              {rank.current.emoji}
            </span>
          </div>
          <div className="home-hero__rank-text">
            <small>Қазіргі дәрежең</small>
            <strong>{rank.current.title}</strong>
            <span>
              {rank.next
                ? `${rank.next.title} дәрежесіне ${rank.xpToNext} ұпай қалды`
                : 'Ең жоғары дәреже!'}
            </span>
            <div className="home-hero__xp">
              <Icon name="star" size={19} filled />
              <strong>{student.xp}</strong>
              <span>ұпай</span>
            </div>
          </div>
        </div>
      </section>

      <div className="home-stats">
        <StatTile
          icon="bookOpen"
          label="Оқылған кітап"
          value={approvedEntries.length + ebookCompletions.length}
          tone="blue"
        />
        <StatTile icon="message" label="Бекітілген пікір" value={ownApprovedReviews.length} tone="amber" />
        <StatTile icon="image" label="Бекітілген сурет" value={ownApprovedMedia.length} tone="lavender" />
        <StatTile icon="flame" label="Оқу тізбегі" value={`${streak} күн`} tone="green" />
      </div>

      <section className="quick-actions" aria-label="Жылдам әрекеттер">
        {QUICK_ACTIONS.map((action) => (
          <Link key={action.to} to={action.to} className={`quick-action quick-action--${action.tone}`}>
            <span className="quick-action__icon">
              <Icon name={action.icon} size={24} />
            </span>
            <span className="quick-action__text">
              <strong>{action.label}</strong>
              <small>{action.hint}</small>
            </span>
            <Icon name="chevronRight" size={20} className="quick-action__chevron" />
          </Link>
        ))}
      </section>

      <div className="home-grid">
        <div className="home-main">
          <DailyLogCard todayLog={todayLog} streak={streak} onSave={handleSaveLog} />

          <Card className="current-book">
            <SectionTitle
              title="Қазіргі кітабың"
              subtitle={activeBook ? 'Оқуды сол жерден жалғастыр' : 'Бүгін жаңа әлем аш'}
              action={
                <Link to="/library" className="text-link">
                  Кітапхана
                  <Icon name="arrowRight" size={18} />
                </Link>
              }
            />
            {featuredBook ? (
              <div className="current-book__body">
                <BookCover
                  book={featuredBook}
                  size="sm"
                  progress={activeProgress?.percent}
                />
                <div className="current-book__info">
                  <Chip tone="lavender" icon="sparkles">
                    {featuredBook.genre === 'fairy'
                      ? 'Ертегі'
                      : featuredBook.genre === 'poem'
                        ? 'Өлең'
                        : 'Электрондық кітап'}
                  </Chip>
                  <h3>{featuredBook.title}</h3>
                  <p>{featuredBook.author}</p>
                  {activeProgress ? (
                    <ProgressBar
                      value={activeProgress.percent}
                      label="Оқу барысы"
                      showValue
                    />
                  ) : (
                    <p className="current-book__pages">
                      {featuredBook.pages} бет · EPUB форматы
                    </p>
                  )}
                  <Link
                    to={`/read/${featuredBook.id}`}
                    className="btn btn--primary btn--md current-book__btn"
                  >
                    <Icon name="bookOpen" size={19} />
                    <span>
                      {activeBook
                        ? 'Жалғастыру'
                        : progress.some((item) => item.bookId === featuredBook.id && item.completedAt)
                          ? 'Қайта оқу'
                          : 'Оқуды бастау'}
                    </span>
                  </Link>
                </div>
              </div>
            ) : (
              <EmptyState
                icon="library"
                title="Кітапхана әзірге бос"
                text="Сынып жетекшісі EPUB кітап қосқан соң, ол осында пайда болады. Физикалық кітапты да қосуға болады."
                action={
                  <Link to="/books/new" className="btn btn--secondary btn--md">
                    Физикалық кітап қосу
                  </Link>
                }
              />
            )}
          </Card>

          <FeedPreview reviews={approvedFeed.slice(0, 2)} nameOf={nameOf} />
        </div>

        <aside className="home-side">
          <Card className="weekly-card">
            <div className="card-heading">
              <span className="card-heading__icon card-heading__icon--amber">
                <Icon name="sparkles" size={23} />
              </span>
              <div>
                <h2>Апталық шағын тапсырма</h2>
                <p>Шығармашылыққа 5 минут</p>
              </div>
            </div>
            <p className="weekly-card__prompt">{weeklyPrompt}</p>
            {snapshot.weeklyResponse ? (
              <div className="weekly-card__done">
                <span className="weekly-done-title">
                  <Icon name="checkCircle" size={20} />
                  Орындалды
                </span>
                <p>{weeklyPreview(snapshot.weeklyResponse.body, 160)}</p>
                <small>+{snapshot.weeklyResponse.xpAwarded} ұпай</small>
              </div>
            ) : (
              <Button
                variant="secondary"
                fullWidth
                onClick={() => setWeeklyOpen(true)}
                leftIcon={<Icon name="pen" size={18} />}
              >
                Тапсырманы орындау
              </Button>
            )}
          </Card>

          <Card className="tree-card">
            <SectionTitle
              title="Білім ағашы"
              subtitle="Сыныптың ортақ мақсаты"
              action={
                <Link to="/achievements" className="text-link">
                  Толығырақ
                  <Icon name="arrowRight" size={18} />
                </Link>
              }
            />
            <KnowledgeTree leafCount={classInfo.leafCount} goal={classInfo.goalBooks} mini />
            <div className="tree-card__caption">
              <strong>
                {classInfo.leafCount} / {classInfo.goalBooks}
              </strong>
              <span>жапырақ</span>
            </div>
            <ProgressBar value={(classInfo.leafCount / classInfo.goalBooks) * 100} />
            <p className="tree-card__note">
              Бекітілген әр кітап ағашқа жаңа жапырақ қосады.
            </p>
          </Card>

          <Card className="leaderboard-card">
            <SectionTitle
              title="Сынып рейтингі"
              subtitle="Бірге оқыған қызық!"
              action={
                <Link to="/achievements" className="text-link">
                  Барлығы
                  <Icon name="arrowRight" size={18} />
                </Link>
              }
            />
            <div className="leaderboard-mini">
              {leaderboard.slice(0, 3).map((mate, index) => (
                <div
                  key={mate.id}
                  className={`leaderboard-mini__row ${mate.id === student.id ? 'is-me' : ''}`.trim()}
                >
                  <span className={`leaderboard-mini__place place-${index + 1}`}>{index + 1}</span>
                  <Avatar avatar={mate.avatar} size={38} />
                  <span className="leaderboard-mini__name">{mate.fullName}</span>
                  <span className="leaderboard-mini__xp">
                    <Icon name="star" size={16} filled />
                    {mate.xp}
                  </span>
                </div>
              ))}
            </div>
            {ownPosition >= 3 ? (
              <div className="leaderboard-mini__me">
                <span>Сенің орның: {ownPosition + 1}</span>
                <strong>{student.xp} ұпай</strong>
              </div>
            ) : null}
          </Card>
        </aside>
      </div>

      <Modal
        open={weeklyOpen}
        onClose={() => setWeeklyOpen(false)}
        title="Апталық шағын тапсырма"
        size="md"
        footer={
          <div className="modal-actions">
            <Button variant="ghost" onClick={() => setWeeklyOpen(false)}>
              Кейінірек
            </Button>
            <Button
              onClick={() => void handleWeeklySubmit()}
              loading={weeklySaving}
              disabled={weeklyBody.trim().length < 10}
              leftIcon={<Icon name="send" size={18} />}
            >
              Орындау
            </Button>
          </div>
        }
      >
        <div className="weekly-modal">
          <div className="weekly-modal__prompt">
            <Icon name="sparkles" size={22} />
            <p>{weeklyPrompt}</p>
          </div>
          <label className="field__label" htmlFor="weekly-answer">
            Сенің жауабың
          </label>
          <GuardedTextarea
            id="weekly-answer"
            value={weeklyBody}
            onChange={setWeeklyBody}
            rows={6}
            maxLength={1500}
            placeholder="Ойыңды осында жаз..."
          />
          <p className="points-note">
            <Icon name="star" size={17} />
            Орындағаның үшін +5 ұпай
          </p>
        </div>
      </Modal>
    </div>
  );
}
