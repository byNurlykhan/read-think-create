import { Link } from 'react-router-dom';
import { Icon } from './Icon';

export function Brand({
  to = '/',
  compact = false,
}: {
  to?: string;
  compact?: boolean;
}) {
  return (
    <Link to={to} className={`brand ${compact ? 'brand--compact' : ''}`.trim()} aria-label="READ THINK CREATE — басты бет">
      <span className="brand__mark">
        <Icon name="bookOpen" size={compact ? 22 : 28} />
      </span>
      <span className="brand__text">
        <strong>
          READ <i>·</i> THINK <i>·</i> CREATE
        </strong>
        {!compact ? <small>оқырманнан шығармашыл тұлғаға дейін</small> : null}
      </span>
    </Link>
  );
}
