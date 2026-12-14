import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { CertificateModal } from '../components/CertificateModal';
import { Icon, type IconName } from '../components/Icon';
import { useToast } from '../components/Toast';
import {
  Card,
  Chip,
  PageHeader,
  ProgressBar,
  RankBadge,
  SectionTitle,
  StatTile,
} from '../components/ui';
import { JUNIOR_JOURNALIST_THRESHOLD } from '../lib/constants';
import { errorMessage } from '../lib/errors';
import {
  completedEbooks,
  getAchievementFacts,
  getRank,
  maxStreak,
} from '../lib/progress';
import { useAuth } from '../state/AuthContext';
import { useStudentData } from '../state/StudentDataContext';

const MENU_ITEMS: { to: string; icon: IconName; title: string; text: string }[] = [
  {
    to: '/diary',
    icon: 'bookOpen',
    title: 'Оқырман күнделігі',
    text: 'Барлық кітап, пікір, сурет және әдеттер бір жерде',
  },
  {
    to: '/achievements',
    icon: 'trophy',
    title: 'Жетістіктер',
    text: 'Медальдар, дәрежең және сынып рейтингі',
  },
  {
    to: '/gallery',
    icon: 'image',
    title: 'Сурет галереясы',
    text: 'Сыныптың шығармашылық галереясы',
  },
  {
    to: '/feed',
    icon: 'message',
    title: 'Сынып лентасы',
    text: 'Бекітілген пікірлер мен жылы реакциялар',
  },
];

export function ProfilePage() {
  const { snapshot } = useStudentData();
  const { student, classInfo, readingEntries, books, progress, reviews, media } = snapshot;
  const { logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [certificateOpen, setCertificateOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const facts = getAchievementFacts(snapshot);
  const rank = getRank(student.xp);
  const approvedEntries = readingEntries.filter((entry) => entry.status === 'approved');
  const completed = completedEbooks(books, progress);
  const ownApprovedReviews = reviews.filter(
    (review) => review.studentId === student.id && review.status === 'approved',
  );
  const certificateReady = facts.approvedArticles >= JUNIOR_JOURNALIST_THRESHOLD;

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/', { replace: true });
    } catch (error) {
      showToast(errorMessage(error), 'error');
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="profile-page">
      <PageHeader
        eyebrow="Менің әлемім"
        title="Профиль"
        subtitle="Оқырман жолың туралы бәрі осында."
      />

      <section className="profile-hero">
        <div className="profile-hero__avatar">
          <Avatar avatar={student.avatar} size={132} />
        </div>
        <div className="profile-hero__copy">
          <p className="eyebrow">Оқушы</p>
          <h2>{student.fullName}</h2>
          <p className="profile-hero__class">
            <Icon name="users" size={18} />
            {classInfo.name}
          </p>
          <RankBadge xp={student.xp} />
        </div>
        <div className="profile-hero__actions">
          <Link to="/avatar" className="btn btn--primary btn--md">
            <Icon name="user" size={19} />
            <span>Аватарды өзгерту</span>
          </Link>
          <Link to="/diary" className="btn btn--secondary btn--md">
            <Icon name="bookOpen" size={19} />
            <span>Күнделікті ашу</span>
          </Link>
        </div>
        <div className="profile-hero__rank">
          <div className="profile-hero__rank-meta">
            <span>
              <Icon name="star" size={18} filled />
              {student.xp} ұпай
            </span>
            <span>
              {rank.next
                ? `${rank.next.title}-ге дейін ${rank.xpToNext} ұпай`
                : 'Ең жоғары дәреже'}
            </span>
          </div>
          <ProgressBar value={rank.progressPercent} tone="amber" />
        </div>
      </section>

      <div className="profile-stats">
        <StatTile
          icon="bookOpen"
          label="Оқылған кітап"
          value={approvedEntries.length + completed.length}
          tone="blue"
        />
        <StatTile icon="message" label="Бекітілген пікір" value={ownApprovedReviews.length} tone="amber" />
        <StatTile
          icon="image"
          label="Бекітілген сурет"
          value={media.filter((item) => item.studentId === student.id && item.status === 'approved').length}
          tone="lavender"
        />
        <StatTile
          icon="flame"
          label="Ең ұзақ тізбек"
          value={`${maxStreak(snapshot.dailyLogs)} күн`}
          tone="green"
        />
      </div>

      <div className="profile-grid">
        <Card className="profile-menu">
          <SectionTitle title="Менің беттерім" subtitle="Барлық оқу және шығармашылық тарихың" />
          <div className="profile-menu__list">
            {MENU_ITEMS.map((item) => (
              <Link key={item.to} to={item.to} className="menu-row">
                <span className="menu-row__icon">
                  <Icon name={item.icon} size={22} />
                </span>
                <span className="menu-row__text">
                  <strong>{item.title}</strong>
                  <small>{item.text}</small>
                </span>
                <Icon name="chevronRight" size={20} />
              </Link>
            ))}
          </div>
        </Card>

        <div className="profile-side">
          <Card className="profile-certificate">
            <SectionTitle title="«Ұлан» газеті" subtitle="Жас тілшінің жолы" />
            <div className={`certificate-teaser ${certificateReady ? 'is-ready' : ''}`.trim()}>
              <span className="certificate-teaser__icon">
                <Icon name="feather" size={28} />
              </span>
              <div>
                <h3>{certificateReady ? '«Жас тілшісі» куәлігі дайын' : 'Куәлікке дейін аз қалды'}</h3>
                <p>
                  {certificateReady
                    ? 'Тұрақты автор атандың! Куәлікті ашып, басып шығаруға болады.'
                    : `«Ұланға» ұсынылатын 3 мақалаң бекітілсін. Әзірге ${facts.approvedArticles} / ${JUNIOR_JOURNALIST_THRESHOLD} мақала бар.`}
                </p>
              </div>
            </div>
            <ProgressBar
              value={
                (Math.min(facts.approvedArticles, JUNIOR_JOURNALIST_THRESHOLD) /
                  JUNIOR_JOURNALIST_THRESHOLD) *
                100
              }
              tone="amber"
            />
            <div className="profile-certificate__actions">
              {certificateReady ? (
                <Button
                  variant="amber"
                  onClick={() => setCertificateOpen(true)}
                  leftIcon={<Icon name="award" size={19} />}
                >
                  Куәлікті көру
                </Button>
              ) : (
                <Link to="/ulan" className="btn btn--secondary btn--md">
                  <Icon name="feather" size={19} />
                  <span>Мақала жазу</span>
                </Link>
              )}
              <Chip tone={certificateReady ? 'green' : 'muted'} icon="feather">
                {facts.approvedArticles} мақала
              </Chip>
            </div>
          </Card>

          <Card className="profile-avatar-info">
            <div className="profile-avatar-info__row">
              <span className="profile-avatar-info__icon">
                <Icon name="sparkles" size={24} />
              </span>
              <div>
                <h3>Аватар коллекциясы</h3>
                <p>Жаңа шаш, киім және аксессуарлар оқу ұпайың артқан сайын ашылады.</p>
              </div>
            </div>
            <Link to="/avatar" className="text-link">
              Конструкторды ашу
              <Icon name="arrowRight" size={18} />
            </Link>
          </Card>

          <Card className="profile-logout">
            <div>
              <h3>Құрылғыдан шығу</h3>
              <p>Сабақ біткен соң есептік жазбадан шығып қоюға болады.</p>
            </div>
            <Button
              variant="ghost"
              onClick={() => void handleLogout()}
              loading={loggingOut}
              leftIcon={<Icon name="logout" size={19} />}
            >
              Шығу
            </Button>
          </Card>
        </div>
      </div>

      <CertificateModal
        open={certificateOpen}
        onClose={() => setCertificateOpen(false)}
        studentName={student.fullName}
        className={classInfo.name}
      />
    </div>
  );
}
