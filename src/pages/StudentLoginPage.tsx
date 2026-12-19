import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AuthShell } from '../components/AuthShell';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { EmptyState, PageLoader } from '../components/ui';
import { DEMO_INFO } from '../lib/demo';
import { errorMessage } from '../lib/errors';
import type { LoginClassOption } from '../lib/types';
import { useAuth } from '../state/AuthContext';

export function StudentLoginPage() {
  const { backend, session, ready, loginStudent } = useAuth();
  const navigate = useNavigate();
  const [classes, setClasses] = useState<LoginClassOption[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [code, setCode] = useState('');
  const [pin, setPin] = useState('');
  const [search, setSearch] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (session) return;
    let active = true;
    (async () => {
      try {
        const options = await backend.getLoginOptions();
        if (!active) return;
        setClasses(options);
        setSelectedClassId(options[0]?.id ?? '');
      } catch (caught) {
        if (active) setLoadError(errorMessage(caught));
      }
    })();
    return () => {
      active = false;
    };
  }, [backend, session]);

  const selectedClass = useMemo(
    () => classes?.find((item) => item.id === selectedClassId) ?? null,
    [classes, selectedClassId],
  );

  const visibleStudents = useMemo(() => {
    const students = selectedClass?.students ?? [];
    const query = search.trim().toLocaleLowerCase('kk');
    if (!query) return students;
    return students.filter((student) =>
      student.fullName.toLocaleLowerCase('kk').includes(query),
    );
  }, [search, selectedClass]);

  if (ready && session) {
    return (
      <Navigate to={session.role === 'teacher' ? '/teacher' : '/home'} replace />
    );
  }

  const handleClassChange = (classId: string) => {
    setSelectedClassId(classId);
    setSelectedStudentId('');
    setSearch('');
    setError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedClassId || !selectedStudentId || !code.trim() || pin.trim().length !== 4) return;
    setSubmitting(true);
    setError(null);
    try {
      await loginStudent(selectedClassId, selectedStudentId, code.trim(), pin.trim());
      navigate('/home', { replace: true });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      role="student"
      eyebrow="Оқушы кіруі"
      title="Кітап әлеміне қош келдің!"
      subtitle="Сыныбыңды таңда, атыңды тізімнен тап. Сосын сынып құпиясөзі мен өзіңнің жеке PIN-кодыңды жаз."
    >
      {loadError ? (
        <div className="form-error" role="alert">
          <Icon name="alert" size={20} />
          <span>{loadError}</span>
        </div>
      ) : null}

      {classes === null && !loadError ? <PageLoader text="Сыныптар тізімі жүктеліп жатыр..." /> : null}

      {classes && classes.length === 0 ? (
        <EmptyState
          icon="users"
          title="Әзірге сынып жоқ"
          text="Сынып жетекшісі алдымен сынып құрып, оқушыларды тізімге қосуы керек."
        />
      ) : null}

      {classes && classes.length > 0 ? (
        <form className="login-form" onSubmit={handleSubmit}>
          <div className="field">
            <span className="field__label">Сыныбың</span>
            <div className="choice-row" role="group" aria-label="Сынып таңдау">
              {classes.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`choice-pill ${item.id === selectedClassId ? 'is-selected' : ''}`.trim()}
                  onClick={() => handleClassChange(item.id)}
                  aria-pressed={item.id === selectedClassId}
                >
                  <Icon name="users" size={18} />
                  <span>{item.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="student-search">
              Аты-жөнің
            </label>
            <div className="input-wrap">
              <Icon name="search" size={20} />
              <input
                id="student-search"
                className="input input--with-icon"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Тізімнен атыңды ізде"
                autoComplete="off"
              />
            </div>
            {selectedClass?.students.length ? (
              <div className="student-pick-grid" role="group" aria-label="Оқушыны таңдау">
                {visibleStudents.map((student) => {
                  const selected = student.id === selectedStudentId;
                  return (
                    <button
                      key={student.id}
                      type="button"
                      className={`student-pick ${selected ? 'is-selected' : ''} ${student.blocked ? 'is-blocked' : ''}`.trim()}
                      onClick={() => {
                        setSelectedStudentId(student.id);
                        setError(null);
                        // Тізім ұзын болса, құпиясөз өрісі төменде қалып қояды.
                        window.setTimeout(() => {
                          codeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          codeRef.current?.focus({ preventScroll: true });
                        }, 60);
                      }}
                      disabled={student.blocked}
                      aria-pressed={selected}
                      title={student.blocked ? 'Кіруі уақытша бұғатталған' : undefined}
                    >
                      <span className="student-pick__initial">
                        {student.blocked ? (
                          <Icon name="lock" size={18} />
                        ) : (
                          student.fullName.trim().charAt(0)
                        )}
                      </span>
                      <span className="student-pick__name">{student.fullName}</span>
                      {selected ? (
                        <span className="student-pick__check">
                          <Icon name="check" size={17} />
                        </span>
                      ) : null}
                      {student.blocked ? (
                        <small className="student-pick__blocked">Уақытша бұғатталған</small>
                      ) : null}
                    </button>
                  );
                })}
                {visibleStudents.length === 0 ? (
                  <p className="muted-text">Бұл атаумен оқушы табылмады. Басқаша іздеп көр.</p>
                ) : null}
              </div>
            ) : selectedClass ? (
              <p className="muted-text">
                Бұл сыныпта әзірге оқушы тіркелмеген. Сынып жетекшісіне хабарлас.
              </p>
            ) : null}
          </div>

          <div className="field">
            <label className="field__label" htmlFor="class-code">
              Сыныптың құпиясөзі
            </label>
            <div className="input-wrap">
              <Icon name="key" size={20} />
              <input
                id="class-code"
                ref={codeRef}
                className="input input--with-icon input--with-action"
                type={showCode ? 'text' : 'password'}
                value={code}
                onChange={(event) => {
                  setCode(event.target.value);
                  setError(null);
                }}
                placeholder="Сынып жетекшісі берген құпиясөз"
                autoComplete="off"
                maxLength={64}
              />
              <button
                type="button"
                className="input-action"
                onClick={() => setShowCode((value) => !value)}
                aria-label={showCode ? 'Құпиясөзді жасыру' : 'Құпиясөзді көрсету'}
              >
                <Icon name={showCode ? 'eyeOff' : 'eye'} size={20} />
              </button>
            </div>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="student-pin">
              Жеке PIN-код
            </label>
            <div className="input-wrap">
              <Icon name="lock" size={20} />
              <input
                id="student-pin"
                className="input input--with-icon"
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                value={pin}
                onChange={(event) => {
                  setPin(event.target.value.replace(/\D/g, '').slice(0, 4));
                  setError(null);
                }}
                placeholder="4 сан, мұғалім береді"
                autoComplete="off"
                maxLength={4}
              />
            </div>
            <p className="field__hint">Бұл кодты ешкімге айтпа. Ол сенің атыңды басқадан қорғайды.</p>
          </div>

          {error ? (
            <div className="form-error" role="alert">
              <Icon name="alert" size={20} />
              <span>{error}</span>
            </div>
          ) : null}

          <Button
            type="submit"
            size="lg"
            fullWidth
            loading={submitting}
            disabled={!selectedClassId || !selectedStudentId || !code.trim() || pin.length !== 4}
            rightIcon={<Icon name="arrowRight" size={21} />}
          >
            Кіру
          </Button>

          {backend.mode === 'demo' ? (
            <div className="demo-hint">
              <Icon name="info" size={19} />
              <p>
                <strong>Демо режим.</strong> 5 «А» сыныбын таңдап, кез келген оқушыны
                белгіле. Сынып құпиясөзі: <code>{DEMO_INFO.classCode}</code>, PIN кез келген 4 сан.
              </p>
            </div>
          ) : (
            <p className="login-help">
              Тізімде атың жоқ па, не кодыңды ұмыттың ба? Сынып жетекшісіне айт, ол көмектеседі.
            </p>
          )}
        </form>
      ) : null}
    </AuthShell>
  );
}
