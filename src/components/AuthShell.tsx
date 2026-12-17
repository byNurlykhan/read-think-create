import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Brand } from './Brand';
import { Icon, type IconName } from './Icon';

const CONTENT: Record<
  'student' | 'teacher',
  { icon: IconName; title: string; text: string; bullets: { icon: IconName; text: string }[] }
> = {
  student: {
    icon: 'bookOpen',
    title: 'Бір бет — бір жаңа әлем.',
    text: 'Кітап оқы, ойыңды жаз, сурет сал және өзіңнің оқырман жолыңды баста.',
    bullets: [
      { icon: 'bookOpen', text: 'Қағаз кітапты оқы, бетін осында белгіле' },
      { icon: 'pen', text: 'Пікірің мұғалім бекіткен соң жарияланады' },
      { icon: 'award', text: 'Аватар, медаль және оқырман күнделігі' },
    ],
  },
  teacher: {
    icon: 'graduation',
    title: 'Сыныпты бір жерден басқарыңыз.',
    text: 'Оқушылардың оқуын, пікірін және шығармашылығын жылы, қауіпсіз ортада бақылаңыз.',
    bullets: [
      { icon: 'users', text: 'Сынып пен оқушыларды басқару' },
      { icon: 'shield', text: 'Пікір, сурет және жазбаларды тексеру' },
      { icon: 'chart', text: 'Айлық есеп және сыныптың білім ағашы' },
    ],
  },
};

export function AuthShell({
  role,
  eyebrow,
  title,
  subtitle,
  children,
}: {
  role: 'student' | 'teacher';
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const content = CONTENT[role];
  return (
    <div className={`auth-shell auth-shell--${role}`}>
      <div className="auth-shell__blob auth-shell__blob--one" />
      <div className="auth-shell__blob auth-shell__blob--two" />
      <header className="auth-header">
        <Brand to="/" />
        <Link to="/" className="back-link">
          <Icon name="arrowLeft" size={20} />
          <span>Басты бет</span>
        </Link>
      </header>
      <main className="auth-layout">
        <aside className="auth-aside">
          <span className="auth-aside__icon">
            <Icon name={content.icon} size={42} />
          </span>
          <h2>{content.title}</h2>
          <p>{content.text}</p>
          <ul>
            {content.bullets.map((bullet) => (
              <li key={bullet.text}>
                <span>
                  <Icon name={bullet.icon} size={19} />
                </span>
                {bullet.text}
              </li>
            ))}
          </ul>
        </aside>
        <section className="auth-card">
          <header className="auth-card__head">
            <p className="eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </header>
          {children}
        </section>
      </main>
      <footer className="auth-footer">
        <span>READ · THINK · CREATE</span>
        <span>5-сыныпқа арналған оқу әлемі</span>
      </footer>
    </div>
  );
}
