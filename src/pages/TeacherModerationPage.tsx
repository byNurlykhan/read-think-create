import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import {
  Card,
  Chip,
  EmptyState,
  PageHeader,
  StatusBadge,
} from '../components/ui';
import { genreLabel } from '../lib/constants';
import { shortDate } from '../lib/date';
import { errorMessage } from '../lib/errors';
import type { ReadingStatus } from '../lib/types';
import { useAuth } from '../state/AuthContext';
import { useTeacherData } from '../state/TeacherDataContext';

type ModerationTab = 'reviews' | 'media' | 'entries' | 'articles';
type Decision = Extract<ReadingStatus, 'approved' | 'rejected'>;

const TABS: { id: ModerationTab; label: string; icon: 'message' | 'image' | 'book' | 'feather' }[] = [
  { id: 'reviews', label: 'Пікірлер', icon: 'message' },
  { id: 'media', label: 'Суреттер', icon: 'image' },
  { id: 'entries', label: 'Кітап жазбалары', icon: 'book' },
  { id: 'articles', label: 'Ұлан мақалалары', icon: 'feather' },
];

function formatDuration(ms: number): string {
  if (!ms) return '—';
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds} сек`;
  return `${Math.floor(seconds / 60)} мин ${seconds % 60} сек`;
}

export function TeacherModerationPage() {
  const { backend } = useAuth();
  const { snapshot, refresh, selectedClass } = useTeacherData();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [busyId, setBusyId] = useState<string | null>(null);

  const activeClass = selectedClass ?? snapshot.classes[0] ?? null;
  const requested = searchParams.get('type');
  const tab: ModerationTab = TABS.some((item) => item.id === requested)
    ? (requested as ModerationTab)
    : 'reviews';

  const people = useMemo(
    () => new Map(snapshot.students.map((student) => [student.id, student])),
    [snapshot.students],
  );

  const classData = useMemo(() => {
    if (!activeClass) {
      return {
        reviews: [],
        media: [],
        entries: [],
        articles: [],
      };
    }
    return {
      reviews: snapshot.reviews
        .filter((item) => item.classId === activeClass.id && item.status === 'pending')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      media: snapshot.media
        .filter((item) => item.classId === activeClass.id && item.status === 'pending')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      entries: snapshot.readingEntries
        .filter((item) => item.classId === activeClass.id && item.status === 'pending')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      articles: snapshot.articles
        .filter((item) => item.classId === activeClass.id && item.status === 'pending')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    };
  }, [activeClass, snapshot]);

  const counts: Record<ModerationTab, number> = {
    reviews: classData.reviews.length,
    media: classData.media.length,
    entries: classData.entries.length,
    articles: classData.articles.length,
  };

  const setTab = (next: ModerationTab) => {
    setSearchParams({ type: next }, { replace: true });
  };

  const applyDecision = async (
    kind: ModerationTab,
    id: string,
    decision: Decision,
    successText: string,
  ) => {
    if (decision === 'rejected' && !window.confirm('Бұл жазбаны қабылдамауға сенімдісің бе? Оқушы оны көре алады, бірақ жарияланбайды.')) {
      return;
    }
    setBusyId(`${kind}:${id}`);
    try {
      if (kind === 'reviews') await backend.setReviewStatus(id, decision);
      else if (kind === 'media') await backend.setMediaStatus(id, decision);
      else if (kind === 'entries') await backend.setReadingEntryStatus(id, decision);
      else await backend.setArticleStatus(id, decision);
      await refresh();
      showToast(decision === 'approved' ? successText : 'Жазба қабылданбады. Оқушыға мәртебе көрсетіледі.');
    } catch (caught) {
      showToast(errorMessage(caught), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const renderDecisionButtons = (
    kind: ModerationTab,
    id: string,
    approveText: string,
    pending: boolean,
  ) => (
    <div className="moderation-actions">
      <Button
        variant="success"
        loading={busyId === `${kind}:${id}`}
        disabled={!pending}
        onClick={() => void applyDecision(kind, id, 'approved', approveText)}
        leftIcon={<Icon name="check" size={18} />}
      >
        Бекіту
      </Button>
      <Button
        variant="ghost"
        disabled={busyId === `${kind}:${id}`}
        onClick={() => void applyDecision(kind, id, 'rejected', approveText)}
        leftIcon={<Icon name="close" size={18} />}
      >
        Қабылдамау
      </Button>
    </div>
  );

  if (!activeClass) {
    return (
      <div>
        <PageHeader
          eyebrow="Модерация"
          title="Тексеру"
          subtitle="Мұнда оқушылардың мұғалім бекітуін күтіп тұрған жазбалары көрсетіледі."
        />
        <Card>
          <EmptyState
            icon="users"
            title="Алдымен сынып құрыңыз"
            text="Сынып құрылған соң оқушылардың пікірлері, суреттері және кітап жазбалары осында келіп түседі."
          />
        </Card>
      </div>
    );
  }

  const currentTotal = counts[tab];

  return (
    <div className="moderation-page">
      <PageHeader
        eyebrow="Модерация"
        title="Тексеру"
        subtitle={`${activeClass.name} · оқушы жазбалары мұғалім бекіткен соң ғана жарияланады және ұпайға есептеледі.`}
      />

      <div className="moderation-note">
        <span>
          <Icon name="shield" size={19} />
          Бекіткенде оқушыға ұпай қосылады
        </span>
        <span>
          <Icon name="alert" size={19} />
          Күмәнді жазбада қою белгісі көрсетіледі
        </span>
        <span>
          <Icon name="clock" size={19} />
          Барлығы: {Object.values(counts).reduce((sum, value) => sum + value, 0)} кезекте
        </span>
      </div>

      <div className="moderation-tabs" role="tablist" aria-label="Тексеру бөлімдері">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={tab === item.id ? 'is-active' : ''}
            onClick={() => setTab(item.id)}
          >
            <Icon name={item.icon} size={19} />
            <span>{item.label}</span>
            <b>{counts[item.id]}</b>
          </button>
        ))}
      </div>

      {currentTotal === 0 ? (
        <Card>
          <EmptyState
            icon="checkCircle"
            title="Бұл бөлімде тексерілетін жазба жоқ"
            text="Оқушылар жаңа жазба жіберсе, ол осында пайда болады. Басқа бөлімдерді де тексеріп көр."
          />
        </Card>
      ) : null}

      {tab === 'reviews' && classData.reviews.length > 0 ? (
        <div className="moderation-list">
          {classData.reviews.map((review) => {
            const author = people.get(review.studentId);
            const stats = review.typingStats;
            return (
              <Card key={review.id} className="moderation-card">
                <header className="moderation-card__head">
                  <Avatar avatar={author?.avatar ?? { hair: 'hair-1', eyes: 'eyes-1', clothes: 'clothes-1', hat: 'none', accessory: 'none' }} size={44} />
                  <div>
                    <strong>{author?.fullName ?? 'Оқушы'}</strong>
                    <small>{shortDate(review.createdAt)}</small>
                  </div>
                  {stats?.suspicious ? (
                    <Chip tone="amber" icon="alert">
                      Күмәнді
                    </Chip>
                  ) : null}
                </header>
                <div className="moderation-card__book">
                  <Icon name="bookOpen" size={18} />
                  {review.bookTitle}
                </div>
                <h3>{review.title}</h3>
                <p className="moderation-card__body">{review.body}</p>
                {stats ? (
                  <div className={`moderation-typing ${stats.suspicious ? 'is-flagged' : ''}`.trim()}>
                    <div className="moderation-typing__head">
                      <Icon name={stats.suspicious ? 'alert' : 'info'} size={19} />
                      <strong>
                        {stats.suspicious
                          ? stats.reason ?? 'Жазба қарқыны күмәнді'
                          : 'Жазба қарқыны қалыпты'}
                      </strong>
                    </div>
                    <div className="moderation-typing__stats">
                      <span>Жылдамдық: {stats.wpm} сөз/мин</span>
                      <span>Уақыт: {formatDuration(stats.durationMs)}</span>
                      <span>Перне басу: {stats.keystrokes}</span>
                      <span>Қою әрекеті: {stats.blockedPaste}</span>
                      <span>Ең үлкен секіріс: {stats.maxInputDelta} таңба</span>
                    </div>
                  </div>
                ) : null}
                {renderDecisionButtons(
                  'reviews',
                  review.id,
                  'Пікір бекітілді. Оқушы ұпай мен медаль ала алады.',
                  review.status === 'pending',
                )}
              </Card>
            );
          })}
        </div>
      ) : null}

      {tab === 'media' && classData.media.length > 0 ? (
        <div className="moderation-grid">
          {classData.media.map((item) => {
            const author = people.get(item.studentId);
            return (
              <Card key={item.id} className="moderation-card moderation-card--media">
                <header className="moderation-card__head">
                  <Avatar avatar={author?.avatar ?? { hair: 'hair-1', eyes: 'eyes-1', clothes: 'clothes-1', hat: 'none', accessory: 'none' }} size={44} />
                  <div>
                    <strong>{author?.fullName ?? 'Оқушы'}</strong>
                    <small>{shortDate(item.createdAt)}</small>
                  </div>
                  <StatusBadge status={item.status} />
                </header>
                <div className="moderation-media">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.caption} loading="lazy" decoding="async" />
                  ) : (
                    <Icon name="image" size={40} />
                  )}
                </div>
                <h3>{item.caption}</h3>
                <p className="moderation-card__safe">
                  <Icon name="shield" size={17} />
                  Оқушы суретте бет, аты-жөн және мекенжай жоқ екенін растады.
                </p>
                {renderDecisionButtons(
                  'media',
                  item.id,
                  'Сурет бекітілді. Енді ол сынып галереясында көрінеді.',
                  item.status === 'pending',
                )}
              </Card>
            );
          })}
        </div>
      ) : null}

      {tab === 'entries' && classData.entries.length > 0 ? (
        <div className="moderation-list">
          {classData.entries.map((entry) => {
            const author = people.get(entry.studentId);
            return (
              <Card key={entry.id} className="moderation-card">
                <header className="moderation-card__head">
                  <Avatar avatar={author?.avatar ?? { hair: 'hair-1', eyes: 'eyes-1', clothes: 'clothes-1', hat: 'none', accessory: 'none' }} size={44} />
                  <div>
                    <strong>{author?.fullName ?? 'Оқушы'}</strong>
                    <small>{shortDate(entry.createdAt)}</small>
                  </div>
                  <StatusBadge status={entry.status} />
                </header>
                <h3>
                  {entry.title} <span>· {entry.author}</span>
                </h3>
                <p className="moderation-card__meta">
                  {entry.pages} бет · {genreLabel(entry.genre)}
                </p>
                <div className="moderation-answers">
                  <div>
                    <strong>Басты кейіпкер кім?</strong>
                    <p>{entry.answers.hero}</p>
                  </div>
                  <div>
                    <strong>Саған қай сәт ұнады?</strong>
                    <p>{entry.answers.favoriteMoment}</p>
                  </div>
                  <div>
                    <strong>Сен оның орнында не істер едің?</strong>
                    <p>{entry.answers.wouldDo}</p>
                  </div>
                </div>
                {renderDecisionButtons(
                  'entries',
                  entry.id,
                  'Кітап жазбасы бекітілді. Оқушы ұпай алады, білім ағашына жапырақ қосылады.',
                  entry.status === 'pending',
                )}
              </Card>
            );
          })}
        </div>
      ) : null}

      {tab === 'articles' && classData.articles.length > 0 ? (
        <div className="moderation-list">
          {classData.articles.map((article) => {
            const author = people.get(article.studentId);
            return (
              <Card key={article.id} className="moderation-card">
                <header className="moderation-card__head">
                  <Avatar avatar={author?.avatar ?? { hair: 'hair-1', eyes: 'eyes-1', clothes: 'clothes-1', hat: 'none', accessory: 'none' }} size={44} />
                  <div>
                    <strong>{author?.fullName ?? 'Оқушы'}</strong>
                    <small>{shortDate(article.createdAt)} · «Ұлан» газетіне арналған мақала</small>
                  </div>
                  <StatusBadge status={article.status} />
                </header>
                <h3>{article.title}</h3>
                <p className="moderation-card__body">{article.body}</p>
                {renderDecisionButtons(
                  'articles',
                  article.id,
                  'Мақала бекітілді. Оқушы оны «Ұлан» газетіне жібере алады.',
                  article.status === 'pending',
                )}
              </Card>
            );
          })}
        </div>
      ) : null}

    </div>
  );
}
