import { useCallback, useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { errorMessage, isAuthError } from '../lib/errors';
import type { TeacherSnapshot } from '../lib/types';
import { useAuth } from '../state/AuthContext';
import { TeacherDataContext } from '../state/TeacherDataContext';
import { Brand } from './Brand';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { InstallButton } from './InstallButton';
import { PageLoader } from './ui';

const NAV_ITEMS: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/teacher', label: 'Шолу', icon: 'home', end: true },
  { to: '/teacher/moderation', label: 'Тексеру', icon: 'shield' },
  { to: '/teacher/students', label: 'Оқушылар', icon: 'users' },
  { to: '/teacher/library', label: 'Кітапхана', icon: 'library' },
  { to: '/teacher/quizzes', label: 'Тест', icon: 'checkCircle' },
  { to: '/teacher/reports', label: 'Есептер', icon: 'chart' },
];

const SELECTED_CLASS_KEY = 'rtc-teacher-selected-class-v1';

function readStoredClassId(): string {
  try {
    return localStorage.getItem(SELECTED_CLASS_KEY) ?? '';
  } catch {
    return '';
  }
}

function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export function TeacherLayout() {
  const { backend, logout } = useAuth();
  const navigate = useNavigate();
  const [snapshot, setSnapshot] = useState<TeacherSnapshot | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedClassId, setSelectedClassIdState] = useState(readStoredClassId);
  const [loggingOut, setLoggingOut] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let alive = true;
    void backend.isAdmin().then((value) => {
      if (alive) setIsAdmin(value);
    });
    return () => {
      alive = false;
    };
  }, [backend]);

  const load = useCallback(async () => {
    try {
      const data = await backend.getTeacherSnapshot();
      setSnapshot(data);
      setLoadError(null);
    } catch (error) {
      if (isAuthError(error)) {
        await logout();
        navigate('/teacher/login', { replace: true });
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

  const setSelectedClassId = useCallback((classId: string) => {
    setSelectedClassIdState(classId);
    try {
      localStorage.setItem(SELECTED_CLASS_KEY, classId);
    } catch {
      // ignore storage failures
    }
  }, []);

  useEffect(() => {
    if (!snapshot || snapshot.classes.length === 0) return;
    if (!snapshot.classes.some((item) => item.id === selectedClassId)) {
      setSelectedClassId(snapshot.classes[0].id);
    }
  }, [snapshot, selectedClassId, setSelectedClassId]);

  const selectedClass = useMemo(
    () => snapshot?.classes.find((item) => item.id === selectedClassId) ?? null,
    [snapshot, selectedClassId],
  );

  const pendingCount = useMemo(() => {
    if (!snapshot || !selectedClass) return 0;
    return (
      snapshot.reviews.filter((item) => item.classId === selectedClass.id && item.status === 'pending').length +
      snapshot.media.filter((item) => item.classId === selectedClass.id && item.status === 'pending').length +
      snapshot.readingEntries.filter((item) => item.classId === selectedClass.id && item.status === 'pending').length +
      snapshot.articles.filter((item) => item.classId === selectedClass.id && item.status === 'pending').length
    );
  }, [snapshot, selectedClass]);

  if (!snapshot) {
    if (loadError) {
      return (
        <div className="center-state">
          <div className="center-state__card card">
            <div className="empty-state__icon">
              <Icon name="alert" size={30} />
            </div>
            <h2>Панель деректерін жүктеу мүмкін болмады</h2>
            <p>{loadError}</p>
            <div className="center-state__actions">
              <Button onClick={() => void load()}>Қайталау</Button>
              <Button
                variant="ghost"
                onClick={() => {
                  void logout().then(() => navigate('/teacher/login'));
                }}
              >
                Шығу
              </Button>
            </div>
          </div>
        </div>
      );
    }
    return <PageLoader text="Мұғалім панелі дайындалып жатыр..." />;
  }

  const pendingForModeration = pendingCount;

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <TeacherDataContext.Provider
      value={{ snapshot, refresh: load, selectedClassId, setSelectedClassId, selectedClass }}
    >
      <div className="teacher-shell">
        <aside className="teacher-sidebar">
          <div className="teacher-sidebar__head">
            <Brand to="/teacher" />
          </div>
          <div className="teacher-profile-mini">
            <span className="teacher-profile-mini__avatar" aria-hidden="true">
              {initialsOf(snapshot.teacher.name)}
            </span>
            <span className="teacher-profile-mini__text">
              <strong>{snapshot.teacher.name}</strong>
              <small>{snapshot.teacher.email}</small>
            </span>
            <button
              type="button"
              className="icon-btn"
              onClick={() => void handleLogout()}
              aria-label="Шығу"
              title="Шығу"
              disabled={loggingOut}
            >
              <Icon name="logout" size={20} />
            </button>
          </div>
          <nav className="teacher-nav" aria-label="Мұғалім мәзірі">
            {[...NAV_ITEMS, ...(isAdmin ? [{ to: '/teacher/admin', label: 'Әкімші', icon: 'key' as IconName, end: false }] : [])].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `teacher-nav__item ${isActive ? 'is-active' : ''}`.trim()}
              >
                <Icon name={item.icon} size={21} />
                <span>{item.label}</span>
                {item.to === '/teacher/moderation' && pendingForModeration > 0 ? (
                  <span className="teacher-nav__count">{pendingForModeration}</span>
                ) : null}
              </NavLink>
            ))}
          </nav>
          <div className="teacher-sidebar__foot">
            {backend.mode === 'demo' ? <span className="mode-pill">Демо режим</span> : null}
            <InstallButton />
          </div>
        </aside>

        <div className="teacher-main">
          <header className="teacher-topbar">
            <label className="teacher-class-picker">
              <span>Сынып</span>
              <select
                value={selectedClassId}
                onChange={(event) => setSelectedClassId(event.target.value)}
                disabled={snapshot.classes.length === 0}
                aria-label="Сынып таңдау"
              >
                {snapshot.classes.length === 0 ? <option value="">Сынып жоқ</option> : null}
                {snapshot.classes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="teacher-topbar__right">
              {selectedClass ? (
                <span className="teacher-class-meta">
                  <Icon name="users" size={17} />
                  {snapshot.students.filter((student) => student.classId === selectedClass.id).length} оқушы
                </span>
              ) : null}
              {pendingForModeration > 0 ? (
                <NavLink to="/teacher/moderation" className="pending-pill">
                  <span>{pendingForModeration}</span>
                  тексеруді күтіп тұр
                </NavLink>
              ) : null}
              <button
                type="button"
                className="icon-btn"
                onClick={() => void load()}
                aria-label="Деректерді жаңарту"
                title="Деректерді жаңарту"
              >
                <Icon name="refresh" size={20} />
              </button>
            </div>
          </header>
          <main className="page page--teacher">
            <Outlet />
          </main>
        </div>
      </div>
    </TeacherDataContext.Provider>
  );
}
