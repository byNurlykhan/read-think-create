import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import {
  Card,
  Chip,
  EmptyState,
  PageHeader,
  SectionTitle,
  StatusBadge,
} from '../components/ui';
import { REACTIONS } from '../lib/constants';
import { shortDate } from '../lib/date';
import { errorMessage } from '../lib/errors';
import type { ReactionKind, Review } from '../lib/types';
import { useAuth } from '../state/AuthContext';
import { useStudentData } from '../state/StudentDataContext';

export function FeedPage() {
  const { backend } = useAuth();
  const { snapshot, refresh } = useStudentData();
  const { showToast } = useToast();
  const { reviews, classmates, student } = snapshot;
  const [reacting, setReacting] = useState<string | null>(null);

  const people = useMemo(() => {
    const map = new Map(classmates.map((mate) => [mate.id, mate]));
    map.set(student.id, {
      id: student.id,
      fullName: student.fullName,
      avatar: student.avatar,
      xp: student.xp,
    });
    return map;
  }, [classmates, student]);

  const approved = reviews
    .filter((review) => review.status === 'approved')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const myModeration = reviews
    .filter((review) => review.studentId === student.id && review.status !== 'approved')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const handleReaction = async (review: Review, kind: ReactionKind) => {
    setReacting(`${review.id}:${kind}`);
    try {
      await backend.toggleReaction(review.id, kind);
      await refresh();
    } catch (error) {
      showToast(errorMessage(error), 'error');
    } finally {
      setReacting(null);
    }
  };

  return (
    <div className="feed-page">
      <PageHeader
        eyebrow="Бірге оқимыз"
        title="Сынып лентасы"
        subtitle="Бекітілген пікірлер мен жылы реакциялар. Мұнда тек қолдау бар."
        actions={
          <>
            <Link to="/ulan" className="btn btn--secondary btn--md">
              <Icon name="feather" size={19} />
              <span>Ұланға мақала</span>
            </Link>
            <Link to="/review/new" className="btn btn--primary btn--md">
              <Icon name="pen" size={19} />
              <span>Пікір жазу</span>
            </Link>
          </>
        }
      />

      <div className="feed-rules">
        <span>
          <Icon name="shield" size={19} />
          Пікірлер мұғалім бекіткен соң жарияланады
        </span>
        <span>
          <Icon name="heart" size={19} />
          Тек 3 дайын жылы реакция
        </span>
        <span>
          <Icon name="lock" size={19} />
          Еркін пікір жоқ — қауіпсіз орта
        </span>
      </div>

      {myModeration.length > 0 ? (
        <Card className="feed-moderation-card">
          <SectionTitle
            title="Сенің тексерілетін жазбаларың"
            subtitle="Бекітілген соң олар лентаға шығады"
          />
          <div className="own-moderation-list">
            {myModeration.map((review) => (
              <article key={review.id} className="own-moderation">
                <div className="own-moderation__head">
                  <div>
                    <h3>{review.title}</h3>
                    <p>{review.bookTitle}</p>
                  </div>
                  <StatusBadge status={review.status} />
                </div>
                <p className="own-moderation__text">{review.body}</p>
                {review.status === 'pending' ? (
                  <p className="entry-card__note">
                    <Icon name="clock" size={17} />
                    Мұғалім тексереді. Мақұлданған соң пікір лентада және күнделікте
                    пайда болады.
                  </p>
                ) : (
                  <p className="entry-card__note entry-card__note--muted">
                    Бұл пікір қабылданбады. Сынып жетекшісінен себебін сұрауға болады.
                  </p>
                )}
              </article>
            ))}
          </div>
        </Card>
      ) : null}

      {approved.length === 0 ? (
        <Card>
          <EmptyState
            icon="message"
            title="Лента әзірге бос"
            text="Бірінші болып пікір жаз! Ол мұғалім бекіткен соң осы жерде пайда болады."
            action={
              <Link to="/review/new" className="btn btn--primary btn--md">
                Бірінші пікірді жазу
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="review-feed">
          {approved.map((review) => {
            const author = people.get(review.studentId);
            const isMine = review.studentId === student.id;
            return (
              <article key={review.id} className={`review-card ${isMine ? 'is-mine' : ''}`.trim()}>
                <header className="review-card__head">
                  <Avatar
                    avatar={
                      author?.avatar ?? {
                        hair: 'hair-1',
                        eyes: 'eyes-1',
                        clothes: 'clothes-1',
                        hat: 'none',
                        accessory: 'none',
                      }
                    }
                    size={48}
                  />
                  <div className="review-card__author">
                    <strong>{author?.fullName ?? 'Оқушы'}</strong>
                    <span>
                      {shortDate(review.createdAt)} · {review.bookTitle}
                    </span>
                  </div>
                  {isMine ? <Chip tone="lavender">Сенің пікірің</Chip> : null}
                </header>
                <div className="review-card__title">
                  <Icon name="bookOpen" size={22} />
                  <h2>{review.title}</h2>
                </div>
                <p className="review-card__body">{review.body}</p>
                <footer className="review-card__foot">
                  <div className="reaction-row" role="group" aria-label="Реакциялар">
                    {REACTIONS.map((reaction) => {
                      const active = review.reactions[reaction.id].includes(student.id);
                      const count = review.reactions[reaction.id].length;
                      const busy = reacting === `${review.id}:${reaction.id}`;
                      return (
                        <button
                          key={reaction.id}
                          type="button"
                          className={`reaction-btn ${active ? 'is-active' : ''}`.trim()}
                          onClick={() => void handleReaction(review, reaction.id)}
                          disabled={isMine || busy}
                          aria-pressed={active}
                          title={isMine ? 'Өз пікіріңе реакция қоса алмайсың' : reaction.label}
                        >
                          <Icon name={reaction.icon} size={18} filled={active} />
                          <span>{reaction.label}</span>
                          <span className="reaction-btn__count">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                  {isMine ? (
                    <p className="review-card__own-note">
                      Достарың осы пікірге жылы реакция қоса алады.
                    </p>
                  ) : null}
                </footer>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
