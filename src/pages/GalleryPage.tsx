import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { Icon } from '../components/Icon';
import { Modal } from '../components/Modal';
import {
  Card,
  EmptyState,
  PageHeader,
  SectionTitle,
  StatusBadge,
} from '../components/ui';
import { shortDate } from '../lib/date';
import type { MediaItem } from '../lib/types';
import { useStudentData } from '../state/StudentDataContext';

export function GalleryPage() {
  const { snapshot } = useStudentData();
  const { media, classmates, student } = snapshot;
  const [selected, setSelected] = useState<MediaItem | null>(null);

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

  const images = media.filter((item) => item.kind !== 'audio');
  const approved = images
    .filter((item) => item.status === 'approved')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const mine = images
    .filter((item) => item.studentId === student.id && item.status !== 'approved')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="gallery-page">
      <PageHeader
        eyebrow="Шығармашылық"
        title="Сурет галереясы"
        subtitle="Оқыған кітаптарың бойынша салған суреттерің. Мұғалім бекіткен суреттер ғана сынып галереясына шығады."
        actions={
          <Link to="/gallery/upload" className="btn btn--primary btn--md">
            <Icon name="camera" size={19} />
            <span>Сурет жүктеу</span>
          </Link>
        }
      />

      <div className="gallery-safety">
        <span className="gallery-safety__icon">
          <Icon name="shield" size={22} />
        </span>
        <p>
          Сурет жүктемес бұрын онда <strong>бет, аты-жөн, мекенжай</strong> сияқты
          жеке деректер жоқ екенін тексер. Сурет автоматты түрде кішірейтіледі.
        </p>
      </div>

      {approved.length === 0 ? (
        <Card>
          <EmptyState
            icon="image"
            title="Галерея әзірге бос"
            text="Оқыған кітабың бойынша сурет салып, телефоныңнан түсіріп жүкте. Бекітілген соң ол осында пайда болады."
            action={
              <Link to="/gallery/upload" className="btn btn--primary btn--md">
                Бірінші суретті жүктеу
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="gallery-grid">
          {approved.map((item) => {
            const author = people.get(item.studentId);
            return (
              <button
                key={item.id}
                type="button"
                className="gallery-card"
                onClick={() => setSelected(item)}
                aria-label={`${item.caption} — суретті үлкейтіп көру`}
              >
                <span className="gallery-card__image">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.caption} loading="lazy" decoding="async" />
                  ) : (
                    <span className="gallery-card__placeholder">
                      <Icon name="image" size={32} />
                    </span>
                  )}
                </span>
                <span className="gallery-card__foot">
                  <span className="gallery-card__author">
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
                      size={32}
                    />
                    <span>
                      <strong>{item.caption}</strong>
                      <small>
                        {author?.fullName ?? 'Оқушы'} · {shortDate(item.createdAt)}
                      </small>
                    </span>
                  </span>
                  <Icon name="eye" size={20} />
                </span>
              </button>
            );
          })}
        </div>
      )}

      {mine.length > 0 ? (
        <Card className="pending-gallery">
          <SectionTitle
            title="Сенің тексерудегі суреттерің"
            subtitle="Оларды әзірге тек сен және сынып жетекшісі көре алады"
          />
          <div className="pending-gallery__grid">
            {mine.map((item) => (
              <article key={item.id} className="pending-gallery__item">
                <span className="pending-gallery__image">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.caption} loading="lazy" decoding="async" />
                  ) : (
                    <Icon name="image" size={30} />
                  )}
                </span>
                <div className="pending-gallery__text">
                  <strong>{item.caption}</strong>
                  <StatusBadge status={item.status} />
                </div>
              </article>
            ))}
          </div>
        </Card>
      ) : null}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.caption ?? 'Сурет'}
        size="lg"
      >
        {selected ? (
          <div className="lightbox">
            {selected.imageUrl ? (
              <img src={selected.imageUrl} alt={selected.caption} />
            ) : (
              <div className="gallery-card__placeholder">
                <Icon name="image" size={40} />
              </div>
            )}
            <div className="lightbox__meta">
              <span>
                <Icon name="user" size={18} />
                {people.get(selected.studentId)?.fullName ?? 'Оқушы'}
              </span>
              <span>
                <Icon name="calendar" size={18} />
                {shortDate(selected.createdAt)}
              </span>
            </div>
            <p>{selected.caption}</p>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
