import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { RANKS } from '../lib/constants';
import { getRank } from '../lib/progress';
import type { Book, ReadingStatus } from '../lib/types';
import { Icon, type IconName } from './Icon';

export function Card({
  children,
  className = '',
  as: Tag = 'section',
}: {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'article' | 'div';
}) {
  return <Tag className={`card ${className}`.trim()}>{children}</Tag>;
}

export function SectionTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="section-title">
      <div>
        <h2>{title}</h2>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {action ? <div className="section-title__action">{action}</div> : null}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  eyebrow,
  backTo,
  backLabel = 'Артқа',
  actions,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  backTo?: string;
  backLabel?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      {backTo ? (
        <Link to={backTo} className="back-link">
          <Icon name="arrowLeft" size={20} />
          <span>{backLabel}</span>
        </Link>
      ) : null}
      <div className="page-header__row">
        <div>
          {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
          <h1>{title}</h1>
          {subtitle ? <p className="page-header__subtitle">{subtitle}</p> : null}
        </div>
        {actions ? <div className="page-header__actions">{actions}</div> : null}
      </div>
    </header>
  );
}

export function ProgressBar({
  value,
  label,
  tone = 'brand',
  showValue = false,
}: {
  value: number;
  label?: string;
  tone?: 'brand' | 'amber' | 'green';
  showValue?: boolean;
}) {
  const percent = Math.min(100, Math.max(0, Math.round(value)));
  return (
    <div className="progress">
      {label || showValue ? (
        <div className="progress__meta">
          <span>{label ?? ''}</span>
          {showValue ? <span>{percent}%</span> : null}
        </div>
      ) : null}
      <div
        className={`progress__track progress__track--${tone}`}
        role="progressbar"
        aria-label={label ?? 'Прогресс'}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className="progress__fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

const STATUS_LABELS: Record<ReadingStatus, string> = {
  pending: 'Тексеруде',
  approved: 'Бекітілді',
  rejected: 'Қабылданбады',
};

export function StatusBadge({ status }: { status: ReadingStatus }) {
  return (
    <span className={`badge badge--${status}`}>
      <Icon
        name={status === 'approved' ? 'checkCircle' : status === 'rejected' ? 'xCircle' : 'clock'}
        size={16}
      />
      {STATUS_LABELS[status]}
    </span>
  );
}

export function Chip({
  children,
  tone = 'blue',
  icon,
}: {
  children: ReactNode;
  tone?: 'blue' | 'amber' | 'green' | 'lavender' | 'muted';
  icon?: IconName;
}) {
  return (
    <span className={`chip chip--${tone}`}>
      {icon ? <Icon name={icon} size={16} /> : null}
      {children}
    </span>
  );
}

export function EmptyState({
  icon = 'bookOpen',
  title,
  text,
  action,
}: {
  icon?: IconName;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-state__icon">
        <Icon name={icon} size={30} />
      </div>
      <h3>{title}</h3>
      {text ? <p>{text}</p> : null}
      {action ? <div className="empty-state__action">{action}</div> : null}
    </div>
  );
}

export function PageLoader({ text = 'Дайындалып жатыр...' }: { text?: string }) {
  return (
    <div className="page-loader" role="status">
      <span className="page-loader__mark">
        <Icon name="bookOpen" size={30} />
      </span>
      <span className="spinner spinner--brand" aria-hidden="true" />
      <p>{text}</p>
    </div>
  );
}

export function BookCover({
  book,
  size = 'md',
  progress,
}: {
  book: Book;
  size?: 'sm' | 'md';
  progress?: number;
}) {
  const style = { '--cover': book.coverColor } as CSSProperties;
  return (
    <div className={`book-cover book-cover--${size}`} style={style} aria-hidden="true">
      <div className="book-cover__top">
        <Icon name="sparkles" size={size === 'sm' ? 16 : 20} />
      </div>
      <div className="book-cover__center">
        <span className="book-cover__star">✦</span>
        <strong>{book.title}</strong>
        <small>{book.author}</small>
      </div>
      <div className="book-cover__bottom">
        {progress !== undefined ? (
          <span className="book-cover__progress">{Math.round(progress)}%</span>
        ) : (
          <span>Оқу әлемі</span>
        )}
      </div>
      <span className="book-cover__circle book-cover__circle--one" />
      <span className="book-cover__circle book-cover__circle--two" />
    </div>
  );
}

export function RankBadge({
  xp,
  compact = false,
}: {
  xp: number;
  compact?: boolean;
}) {
  const { current } = getRank(xp);
  const index = RANKS.findIndex((rank) => rank.id === current.id);
  return (
    <div
      className={`rank-badge ${compact ? 'rank-badge--compact' : ''}`.trim()}
      style={{ '--rank-color': current.color, '--rank-soft': current.soft } as CSSProperties}
    >
      <span className="rank-badge__emblem" aria-hidden="true">
        {current.emoji}
      </span>
      <span className="rank-badge__text">
        <small>{index + 1}-дәреже</small>
        <strong>{current.title}</strong>
      </span>
    </div>
  );
}

export function StatTile({
  icon,
  label,
  value,
  tone = 'blue',
}: {
  icon: IconName;
  label: string;
  value: string | number;
  tone?: 'blue' | 'amber' | 'green' | 'lavender';
}) {
  return (
    <div className={`stat-tile stat-tile--${tone}`}>
      <span className="stat-tile__icon">
        <Icon name={icon} size={22} />
      </span>
      <span className="stat-tile__value">{value}</span>
      <span className="stat-tile__label">{label}</span>
    </div>
  );
}

export function Divider({ label }: { label?: string }) {
  return (
    <div className="divider" role="separator">
      {label ? <span>{label}</span> : null}
    </div>
  );
}
