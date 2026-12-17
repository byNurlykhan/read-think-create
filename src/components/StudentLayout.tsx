import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { unlockedMedalIds } from '../lib/progress';
import type { MedalId } from '../lib/constants';
import { errorMessage, isAuthError } from '../lib/errors';
import type { StudentSnapshot } from '../lib/types';
import { useAuth } from '../state/AuthContext';
import { StudentDataContext } from '../state/StudentDataContext';
import { Avatar } from './Avatar';
import { Brand } from './Brand';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { InstallButton } from './InstallButton';
import { MedalCelebration } from './MedalCelebration';
import { PageLoader } from './ui';

const NAV_ITEMS: { to: string; label: string; icon: IconName }[] = [
  { to: '/home', label: 'Басты бет', icon: 'home' },
  { to: '/library', label: 'Кітапхана', icon: 'library' },
  { to: '/tasks', label: 'Тапсырма', icon: 'bulb' },
  { to: '/achievements', label: 'Жетістіктер', icon: 'trophy' },
  { to: '/profile', label: 'Профиль', icon: 'user' },
];

const SEEN_MEDALS_PREFIX = 'rtc-seen-medals-v1:';

function readSeenMedals(studentId: string): string[] | null {
  try {
    const raw = localStorage.getItem(`${SEEN_MEDALS_PREFIX}${studentId}`);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : null;
  } catch {
    return null;
  }
}

function writeSeenMedals(studentId: string, ids: string[]): void {
  try {
    localStorage.setItem(`${SEEN_MEDALS_PREFIX}${studentId}`, JSON.stringify(ids));
  } catch {
    // localStorage unavailable
  }
}

export function StudentLayout() {
  const { backend, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [snapshot, setSnapshot] = useState<StudentSnapshot | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<MedalId[]>([]);
  const isReader = location.pathname.startsWith('/read/');

  const load = useCallback(async () => {
    try {
      const data = await backend.getStudentSnapshot();
      setSnapshot(data);
      setLoadError(null);
    } catch (error) {
      if (isAuthError(error)) {
        await logout();
        navigate('/', { replace: true });
        return;
      }
      setLoadError(errorMessage(error));
    }
  }, [backend, logout, navigate]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const handleFocus = () => {
      if (document.visibilityState === 'visible') void load();
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
  }, [load]);

  const studentId = snapshot?.student.id;

  useEffect(() => {
    if (!snapshot || !studentId) return;
    const earned = unlockedMedalIds(snapshot);
    const seen = readSeenMedals(studentId);
    if (seen === null) {
      // First visit on this device: don't fire a pile of celebrations for medals that were already earned.
      writeSeenMedals(studentId, earned);
      return;
    }
    const fresh = earned.filter((id) => !seen.includes(id));
    if (fresh.length) {
      writeSeenMedals(studentId, Array.from(new Set([...seen, ...earned])));
      setCelebration(fresh);
    }
  }, [snapshot, studentId]);

  if (!snapshot) {
    if (loadError) {
      return (
        <div className="center-state">
          <div className="center-state__card card">
            <div className="empty-state__icon">
              <Icon name="alert" size={30} />
            </div>
            <h2>Деректерді жүктеу мүмкін болмады</h2>
            <p>{loadError}</p>
            <div className="center-state__actions">
              <Button onClick={() => void load()}>Қайталау</Button>
              <Button
                variant="ghost"
                onClick={() => {
                  void logout().then(() => navigate('/'));
                }}
              >
                Шығу
              </Button>
            </div>
          </div>
        </div>
      );
    }
    return <PageLoader text="Кітап әлемі ашылып жатыр..." />;
  }

  const contextValue = { snapshot, refresh: load };

  if (isReader) {
    return (
      <StudentDataContext.Provider value={contextValue}>
        <Outlet />
      </StudentDataContext.Provider>
    );
  }

  return (
    <StudentDataContext.Provider value={contextValue}>
      <div className="student-shell">
        <header className="topbar">
          <div className="topbar__inner">
            <Brand to="/home" />
            <div className="topbar__right">
              {backend.mode === 'demo' ? <span className="mode-pill">Демо</span> : null}
              <span className="xp-pill" title="Жалпы оқу ұпайың">
                <Icon name="star" size={19} filled />
                <strong>{snapshot.student.xp}</strong>
                <span>ұпай</span>
              </span>
              <InstallButton />
              <Link to="/profile" className="topbar__avatar" aria-label="Профильге өту">
                <Avatar avatar={snapshot.student.avatar} size={42} />
              </Link>
            </div>
          </div>
        </header>
        <main className="page page--student">
          <Outlet />
        </main>
        <nav className="bottom-nav" aria-label="Негізгі бөлімдер">
          <div className="bottom-nav__inner">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `bottom-nav__item ${isActive ? 'is-active' : ''}`.trim()}
              >
                <Icon name={item.icon} size={23} />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      </div>
      <MedalCelebration medals={celebration} onClose={() => setCelebration([])} />
    </StudentDataContext.Provider>
  );
}
