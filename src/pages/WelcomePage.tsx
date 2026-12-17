import { Link, Navigate } from 'react-router-dom';
import { Brand } from '../components/Brand';
import { Icon, type IconName } from '../components/Icon';
import { InstallButton } from '../components/InstallButton';
import { useAuth } from '../state/AuthContext';

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'bookOpen',
    title: 'Оқы',
    text: 'Қағаз кітапты оқы да, қай бетке жеткеніңді осында белгіле.',
  },
  {
    icon: 'pen',
    title: 'Ойлан',
    text: 'Оқығаның туралы өз сөзіңмен пікір жаз.',
  },
  {
    icon: 'sparkles',
    title: 'Жарат',
    text: 'Сурет сал, аватарыңды жаңарт, медаль жина.',
  },
];

export function WelcomePage() {
  const { session, ready, backend } = useAuth();

  if (ready && session) {
    return <Navigate to={session.role === 'teacher' ? '/teacher' : '/home'} replace />;
  }

  return (
    <div className="welcome-shell">
      <div className="welcome-bg welcome-bg--one" />
      <div className="welcome-bg welcome-bg--two" />
      <header className="welcome-header">
        <Brand to="/" />
        <div className="welcome-header__right">
          {backend.mode === 'demo' ? <span className="mode-pill">Демо режим</span> : null}
          <InstallButton />
        </div>
      </header>

      <main className="welcome-main">
        <section className="welcome-hero">
          <div className="welcome-hero__text">
            <span className="welcome-kicker">
              <Icon name="sparkles" size={18} />
              5-сыныпқа арналған оқу әлемі
            </span>
            <h1>
              Оқы. Ойлан.
              <br />
              <em>Жарат.</em>
            </h1>
            <p>
              «READ – THINK – CREATE» — кітап оқу әдетін қалыптастырып, қиялың мен
              жазба дағдыңды дамытатын жылы әлем. Әр бет — жаңа мүмкіндік.
            </p>
            <div className="welcome-hero__features">
              {FEATURES.map((feature) => (
                <div key={feature.title} className="welcome-feature">
                  <span>
                    <Icon name={feature.icon} size={21} />
                  </span>
                  <div>
                    <strong>{feature.title}</strong>
                    <p>{feature.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="welcome-visual" aria-hidden="true">
            <div className="welcome-visual__glow" />
            <div className="welcome-visual__card">
              <span className="welcome-visual__eyebrow">Бүгінгі оқу</span>
              <strong>Таза бұлақ</strong>
              <div className="welcome-visual__book">
                <Icon name="bookOpen" size={64} />
                <span>✦</span>
              </div>
              <div className="welcome-visual__progress">
                <span />
              </div>
              <div className="welcome-visual__meta">
                <span>45%</span>
                <span>10 бет</span>
              </div>
            </div>
            <div className="welcome-visual__float welcome-visual__float--one">
              <span>🔥</span>
              <div>
                <strong>7 күн</strong>
                <small>оқу тізбегі</small>
              </div>
            </div>
            <div className="welcome-visual__float welcome-visual__float--two">
              <span>🎨</span>
              <div>
                <strong>Жаңа сурет</strong>
                <small>галереяда</small>
              </div>
            </div>
            <div className="welcome-visual__float welcome-visual__float--three">
              <span>🏅</span>
              <div>
                <strong>Алғашқы медаль</strong>
                <small>алға жылжы</small>
              </div>
            </div>
          </div>
        </section>

        <section className="role-section" aria-labelledby="role-title">
          <div className="role-section__head">
            <div>
              <p className="eyebrow">Кім болып кіресің?</p>
              <h2 id="role-title">Өз жолыңды таңда</h2>
            </div>
          </div>
          <div className="role-grid">
            <Link to="/student/login" className="role-card role-card--student">
              <div className="role-card__top">
                <span className="role-card__icon">
                  <Icon name="bookOpen" size={30} />
                </span>
                <span className="role-card__arrow">
                  <Icon name="arrowRight" size={22} />
                </span>
              </div>
              <h3>Оқушымын</h3>
              <p>
                Кітап оқы, пікір жаз, сурет сал, аватарыңды жаңарт және жаңа
                дәрежеге жет.
              </p>
              <span className="role-card__cta">
                Оқушы болып кіру
                <Icon name="arrowRight" size={20} />
              </span>
            </Link>
            <Link to="/teacher/login" className="role-card role-card--teacher">
              <div className="role-card__top">
                <span className="role-card__icon">
                  <Icon name="graduation" size={30} />
                </span>
                <span className="role-card__arrow">
                  <Icon name="arrowRight" size={22} />
                </span>
              </div>
              <h3>Сынып жетекшісімін</h3>
              <p>
                Сынып құр, оқушыларды тірке, пікірлер мен суреттерді тексер және
                статистиканы бақыла.
              </p>
              <span className="role-card__cta">
                Мұғалім болып кіру
                <Icon name="arrowRight" size={20} />
              </span>
            </Link>
          </div>
        </section>

        <section className="welcome-note">
          <Icon name="shield" size={22} />
          <p>
            Қосымша телефон мен планшетке орнатылады. Пікір, сурет және сыныпқа
            қатысты деректер жабық ортада сақталады, ал мұғалім әр жазбаны
            алдын ала тексереді.
          </p>
        </section>
      </main>

      <footer className="welcome-footer">
        <span>READ · THINK · CREATE</span>
        <span>Оқырманнан шығармашыл тұлғаға дейін</span>
      </footer>
    </div>
  );
}
