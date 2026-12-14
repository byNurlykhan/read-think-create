import { useEffect, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import type { MedalId } from '../lib/constants';
import { MEDAL_DEFS } from '../lib/constants';
import { Button } from './Button';

const CONFETTI_COLORS = ['#F5A524', '#2F54EB', '#8B5CF6', '#10B981', '#FB7185', '#60A5FA'];

export function MedalCelebration({
  medals,
  onClose,
}: {
  medals: MedalId[];
  onClose: () => void;
}) {
  useEffect(() => {
    if (!medals.length) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [medals.length, onClose]);

  if (!medals.length) return null;
  const items = medals
    .map((id) => MEDAL_DEFS.find((medal) => medal.id === id))
    .filter((item): item is (typeof MEDAL_DEFS)[number] => Boolean(item));

  return createPortal(
    <div className="celebration" role="dialog" aria-modal="true" aria-label="Жаңа медаль">
      <div className="confetti" aria-hidden="true">
        {Array.from({ length: 28 }, (_, index) => (
          <span
            key={index}
            style={
              {
                left: `${(index * 37 + 11) % 100}%`,
                background: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
                animationDelay: `${(index % 7) * 0.16}s`,
                animationDuration: `${2.2 + (index % 4) * 0.35}s`,
                rotate: `${index * 23}deg`,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <div className="celebration__card">
        <div className="celebration__halo" aria-hidden="true">
          <span>{items[0].emoji}</span>
        </div>
        <p className="eyebrow">Жаңа жетістік!</p>
        <h2>{items.length === 1 ? 'Жаңа медаль алдың!' : 'Жаңа медальдар алдың!'}</h2>
        <div className="celebration__medals">
          {items.map((medal) => (
            <div key={medal.id} className="celebration__medal">
              <span aria-hidden="true">{medal.emoji}</span>
              <div>
                <strong>{medal.title}</strong>
                <p>{medal.description}</p>
              </div>
            </div>
          ))}
        </div>
        <Button onClick={onClose} fullWidth size="lg">
          Керемет!
        </Button>
      </div>
    </div>,
    document.body,
  );
}
