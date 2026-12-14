import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import { Card, Chip, PageHeader } from '../components/ui';
import { AVATAR_CATEGORIES, AVATAR_ITEMS, RANKS } from '../lib/constants';
import { errorMessage } from '../lib/errors';
import { getRank } from '../lib/progress';
import type { AvatarCategory, AvatarConfig } from '../lib/types';
import { useAuth } from '../state/AuthContext';
import { useStudentData } from '../state/StudentDataContext';

export function AvatarBuilderPage() {
  const { backend } = useAuth();
  const { snapshot, refresh } = useStudentData();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { student, classInfo } = snapshot;
  const [category, setCategory] = useState<AvatarCategory>('hair');
  const [draft, setDraft] = useState<AvatarConfig>({ ...student.avatar });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = AVATAR_CATEGORIES.some(
    (item) => draft[item.id] !== student.avatar[item.id],
  );
  const rank = getRank(student.xp);
  const nextUnlock = AVATAR_CATEGORIES.flatMap((item) => AVATAR_ITEMS[item.id])
    .map((item) => item.unlockXp)
    .filter((xp) => xp > student.xp)
    .sort((a, b) => a - b)[0];

  const handleSave = async () => {
    setError(null);
    setSaving(true);
    try {
      await backend.updateAvatar(draft);
      await refresh();
      showToast('Аватарың жаңартылды!');
      navigate('/profile');
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="avatar-builder-page">
      <PageHeader
        backTo="/profile"
        eyebrow="Менің кейпім"
        title="Аватар конструкторы"
        subtitle="Шашыңды, көзіңді, киіміңді, бас киіміңді және аксессуарыңды өзің таңда."
      />

      <div className="avatar-builder">
        <Card className="avatar-preview">
          <div className="avatar-preview__stage">
            <span className="avatar-preview__spark avatar-preview__spark--one">✦</span>
            <span className="avatar-preview__spark avatar-preview__spark--two">✧</span>
            <Avatar avatar={draft} size={260} />
          </div>
          <div className="avatar-preview__info">
            <strong>{student.fullName}</strong>
            <span>{classInfo.name}</span>
          </div>
          <div className="avatar-preview__rank">
            <span
              style={{
                width: 38,
                height: 38,
                borderRadius: '50%',
                background: rank.current.soft,
                color: rank.current.color,
                display: 'grid',
                placeItems: 'center',
                fontSize: 20,
              }}
              aria-hidden="true"
            >
              {rank.current.emoji}
            </span>
            <div>
              <strong>{rank.current.title}</strong>
              <small>{student.xp} ұпай</small>
            </div>
            <Chip tone="blue" icon="star">
              Ұпай жина, жаңа элемент аш
            </Chip>
          </div>
          <p className="avatar-preview__hint">
            {nextUnlock !== undefined
              ? `Келесі жаңа элемент ${nextUnlock} ұпайдан кейін ашылады.`
              : 'Барлық аватар элементтері ашылды!'}
          </p>
        </Card>

        <Card className="avatar-options">
          <div className="avatar-tabs" role="tablist" aria-label="Аватар бөліктері">
            {AVATAR_CATEGORIES.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={category === item.id}
                className={category === item.id ? 'is-active' : ''}
                onClick={() => setCategory(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="avatar-options__head">
            <div>
              <h2>{AVATAR_CATEGORIES.find((item) => item.id === category)?.label}</h2>
              <p>Элементті басып, алдын ала көріп шық. Құлыпталғандары әлі ашылмаған.</p>
            </div>
            <span className="count-chip">
              {
                AVATAR_ITEMS[category].filter((item) => item.unlockXp <= student.xp).length
              } / {AVATAR_ITEMS[category].length} ашық
            </span>
          </div>

          <div className="avatar-option-grid" role="tabpanel">
            {AVATAR_ITEMS[category].map((item) => {
              const locked = item.unlockXp > student.xp;
              const selected = draft[category] === item.id;
              const preview: AvatarConfig = { ...draft, [category]: item.id };
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`avatar-option ${selected ? 'is-selected' : ''} ${locked ? 'is-locked' : ''}`.trim()}
                  disabled={locked}
                  onClick={() => setDraft(preview)}
                  aria-pressed={selected}
                  title={
                    locked
                      ? `${item.label} — ${item.unlockXp} ұпайдан кейін ашылады`
                      : item.label
                  }
                >
                  <span className="avatar-option__preview">
                    <Avatar avatar={preview} size={78} />
                    {locked ? (
                      <span className="avatar-option__lock">
                        <Icon name="lock" size={22} />
                      </span>
                    ) : null}
                  </span>
                  <span className="avatar-option__label">{item.label}</span>
                  {locked ? (
                    <span className="avatar-option__req">
                      <Icon name="star" size={14} />
                      {item.unlockXp} ұпай
                    </span>
                  ) : selected ? (
                    <span className="avatar-option__selected">
                      <Icon name="check" size={15} />
                      Таңдалды
                    </span>
                  ) : (
                    <span className="avatar-option__open">Ашық</span>
                  )}
                </button>
              );
            })}
          </div>

          {error ? (
            <div className="form-error" role="alert">
              <Icon name="alert" size={20} />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="avatar-options__foot">
            <Button variant="ghost" onClick={() => navigate('/profile')}>
              Бас тарту
            </Button>
            <Button
              onClick={() => void handleSave()}
              loading={saving}
              disabled={!dirty}
              leftIcon={<Icon name="check" size={19} />}
            >
              Аватарды сақтау
            </Button>
          </div>

          <div className="avatar-levels">
            <Icon name="sparkles" size={19} />
            <p>
              Дәрежелер: {RANKS.map((item) => item.title).join(' → ')}. Ұпай оқудан,
              пікірден, суреттен және апталық тапсырмадан жиналады.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
