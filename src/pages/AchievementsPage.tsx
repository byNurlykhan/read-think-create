import { useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { CertificateModal } from '../components/CertificateModal';
import { Icon } from '../components/Icon';
import { KnowledgeTree } from '../components/KnowledgeTree';
import {
  Card,
  Chip,
  PageHeader,
  ProgressBar,
  SectionTitle,
  StatTile,
} from '../components/ui';
import { JUNIOR_JOURNALIST_THRESHOLD, RANKS } from '../lib/constants';
import { getAchievementFacts, getRank, medalStatus } from '../lib/progress';
import { useStudentData } from '../state/StudentDataContext';

export function AchievementsPage() {
  const { snapshot } = useStudentData();
  const { student, classInfo, classmates, dailyLogs } = snapshot;
  const [certificateOpen, setCertificateOpen] = useState(false);
  const rank = getRank(student.xp);
  const facts = getAchievementFacts(snapshot);
  const medals = medalStatus(snapshot);

  const roster = useMemo(() => {
    const map = new Map(classmates.map((mate) => [mate.id, mate]));
    map.set(student.id, {
      id: student.id,
      fullName: student.fullName,
      avatar: student.avatar,
      xp: student.xp,
    });
    return Array.from(map.values()).sort((a, b) => b.xp - a.xp);
  }, [classmates, student]);

  const certificateReady = facts.approvedArticles >= JUNIOR_JOURNALIST_THRESHOLD;

  return (
    <div className="achievements-page">
      <PageHeader
        eyebrow="Өсу жолы"
        title="Жетістіктер"
        subtitle="Әр оқылған бет, жазылған пікір және салынған сурет — сенің өсуің."
        actions={
          <Link to="/diary" className="btn btn--secondary btn--md">
            <Icon name="bookOpen" size={19} />
            <span>Оқырман күнделігі</span>
          </Link>
        }
      />

      <section
        className="rank-hero"
        style={
          { '--rank-color': rank.current.color, '--rank-soft': rank.current.soft } as CSSProperties
        }
      >
        <div className="rank-hero__copy">
          <p className="eyebrow">Қазіргі дәрежең</p>
          <div className="rank-hero__title">
            <span>{rank.current.emoji}</span>
            <h2>{rank.current.title}</h2>
          </div>
          <p>{rank.current.description}</p>
          <div className="rank-hero__progress">
            <div className="rank-hero__progress-meta">
              <span>
                <Icon name="star" size={18} filled />
                {student.xp} ұпай
              </span>
              <span>
                {rank.next
                  ? `${rank.next.title} дәрежесіне ${rank.xpToNext} ұпай`
                  : 'Ең жоғары дәреже'}
              </span>
            </div>
            <ProgressBar value={rank.progressPercent} tone="amber" />
          </div>
        </div>
        <div className="rank-hero__steps">
          {RANKS.map((item) => (
            <div
              key={item.id}
              className={`rank-step ${student.xp >= item.minXp ? 'is-reached' : ''} ${item.id === rank.current.id ? 'is-current' : ''}`.trim()}
            >
              <span className="rank-step__icon">{item.emoji}</span>
              <strong>{item.title}</strong>
              <small>{item.minXp} ұпай</small>
            </div>
          ))}
        </div>
      </section>

      <div className="achievements-glance">
        <StatTile icon="flame" label="Ең ұзақ оқу тізбегі" value={`${facts.maxStreak} күн`} tone="amber" />
        <StatTile icon="message" label="Бекітілген пікір" value={facts.approvedReviews} tone="blue" />
        <StatTile icon="image" label="Бекітілген сурет" value={facts.approvedMedia} tone="lavender" />
        <StatTile icon="calendar" label="Оқу белсенділігі" value={`${dailyLogs.length} күн`} tone="green" />
      </div>

      <Card className="medals-section">
        <SectionTitle
          title="Медальдар"
          subtitle="Медаль тек нақты әрекет үшін беріледі"
          action={
            <Chip tone="amber" icon="award">
              {medals.filter((medal) => medal.unlocked).length} / {medals.length} алынды
            </Chip>
          }
        />
        <div className="medals-grid">
          {medals.map((medal) => (
            <article
              key={medal.id}
              className={`medal-card ${medal.unlocked ? 'is-unlocked' : 'is-locked'}`.trim()}
            >
              <div className="medal-card__top">
                <span className="medal-card__emoji" aria-hidden="true">
                  {medal.unlocked ? medal.emoji : '🔒'}
                </span>
                {medal.unlocked ? (
                  <span className="medal-card__check">
                    <Icon name="check" size={17} />
                    Алынды
                  </span>
                ) : (
                  <span className="medal-card__locked">Әлі алынбады</span>
                )}
              </div>
              <h3>{medal.title}</h3>
              <p>{medal.description}</p>
              <div className="medal-card__progress">
                <ProgressBar
                  value={(Math.min(medal.value, medal.target) / medal.target) * 100}
                  tone={medal.unlocked ? 'amber' : 'brand'}
                />
                <span>
                  {Math.min(medal.value, medal.target)} / {medal.target} {medal.unit}
                </span>
              </div>
            </article>
          ))}
        </div>
      </Card>

      <div className="achievements-grid">
        <Card className="tree-section">
          <SectionTitle
            title="Білім ағашы"
            subtitle="Бүкіл сынып бірге өсіп келеді"
            action={
              <Chip tone="green" icon="bookOpen">
                {classInfo.leafCount} жапырақ
              </Chip>
            }
          />
          <KnowledgeTree leafCount={classInfo.leafCount} goal={classInfo.goalBooks} />
          <div className="tree-section__goal">
            <div>
              <strong>Сынып мақсаты</strong>
              <span>
                {classInfo.leafCount} / {classInfo.goalBooks} жапырақ
              </span>
            </div>
            <ProgressBar value={(classInfo.leafCount / classInfo.goalBooks) * 100} tone="green" />
            <p>
              Әр бекітілген кітап ағашқа бір жапырақ қосады. Мақсатқа бірге
              жетейік!
            </p>
          </div>
        </Card>

        <Card className="journalist-card">
          <SectionTitle title="Ерекше марапат" subtitle="«Ұлан» газеті мен бірге" />
          <div className={`journalist-badge ${certificateReady ? 'is-ready' : ''}`.trim()}>
            <span className="journalist-badge__seal">✒</span>
            <div>
              <p className="eyebrow">«Жас тілшісі» куәлігі</p>
              <h3>{certificateReady ? 'Куәлік дайын!' : 'Куәлікке барар жол'}</h3>
              <p>
                {certificateReady
                  ? 'Сен тұрақты автор болдың! Куәлікті ашып, басып шығаруға немесе PDF етіп сақтауға болады.'
                  : `«Ұлан» газетіне ұсынылатын 3 мақалаң бекітілсін. Әзірге ${facts.approvedArticles} / ${JUNIOR_JOURNALIST_THRESHOLD} мақала бар.`}
              </p>
            </div>
          </div>
          <ProgressBar
            value={(Math.min(facts.approvedArticles, JUNIOR_JOURNALIST_THRESHOLD) / JUNIOR_JOURNALIST_THRESHOLD) * 100}
            tone="amber"
          />
          {certificateReady ? (
            <button
              type="button"
              className="btn btn--amber btn--md"
              onClick={() => setCertificateOpen(true)}
            >
              <Icon name="award" size={19} />
              <span>Куәлікті көру</span>
            </button>
          ) : (
            <Link to="/ulan" className="btn btn--secondary btn--md">
              <Icon name="feather" size={19} />
              <span>Мақала жазу</span>
            </Link>
          )}
        </Card>
      </div>

      <Card className="leaderboard">
        <SectionTitle
          title="Сынып рейтингі"
          subtitle="Барлығы бірге оқимыз — әркім өз қарқынымен"
        />
        <ol className="leaderboard-full">
          {roster.map((mate, index) => {
            const mateRank = getRank(mate.xp);
            const isMe = mate.id === student.id;
            return (
              <li key={mate.id} className={`leaderboard-full__row ${isMe ? 'is-me' : ''}`.trim()}>
                <span className={`leaderboard-full__place ${index < 3 ? `place-${index + 1}` : ''}`.trim()}>
                  {index + 1}
                </span>
                <Avatar avatar={mate.avatar} size={42} />
                <div className="leaderboard-full__name">
                  <strong>
                    {mate.fullName}
                    {isMe ? <span className="leaderboard-full__self">сен</span> : null}
                  </strong>
                  <span>{mateRank.current.title}</span>
                </div>
                <span className="leaderboard-full__xp">
                  <Icon name="star" size={17} filled />
                  {mate.xp}
                </span>
              </li>
            );
          })}
        </ol>
      </Card>

      <CertificateModal
        open={certificateOpen}
        onClose={() => setCertificateOpen(false)}
        studentName={student.fullName}
        className={classInfo.name}
      />
    </div>
  );
}
