import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AuthShell } from '../components/AuthShell';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { DEMO_INFO } from '../lib/demo';
import { errorMessage } from '../lib/errors';
import { useAuth } from '../state/AuthContext';

type Mode = 'login' | 'register';

export function TeacherLoginPage() {
  const { backend, session, ready, loginTeacher, registerTeacher } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (ready && session) {
    return <Navigate to={session.role === 'teacher' ? '/teacher' : '/home'} replace />;
  }

  const switchMode = (nextMode: Mode) => {
    setMode(nextMode);
    setError(null);
    setInfo(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setInfo(null);
    if (mode === 'login') {
      if (!email.trim() || !password) {
        setError('Электрондық пошта мен құпиясөзді толтырыңыз.');
        return;
      }
      setSubmitting(true);
      try {
        await loginTeacher(email.trim(), password);
        navigate('/teacher', { replace: true });
      } catch (caught) {
        setError(errorMessage(caught));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (name.trim().length < 2) {
      setError('Аты-жөніңізді толық жазыңыз.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Электрондық поштаны дұрыс енгізіңіз.');
      return;
    }
    if (password.length < 8) {
      setError('Құпиясөз кемінде 8 таңба болуы керек.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Құпиясөздер сәйкес келмейді.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await registerTeacher({ name: name.trim(), email: email.trim(), password });
      if (result.needsEmailConfirmation) {
        setInfo(
          'Тіркелу сәтті өтті. Электрондық поштаңызға жіберілген сілтемені растаған соң кіріңіз.',
        );
        setMode('login');
        setPassword('');
        setConfirmPassword('');
      } else {
        navigate('/teacher', { replace: true });
      }
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      role="teacher"
      eyebrow="Мұғалім кіруі"
      title={mode === 'login' ? 'Сынып жетекшісі ретінде кіріңіз' : 'Мұғалім тіркелгісін ашыңыз'}
      subtitle={
        mode === 'login'
          ? 'Жеке электрондық поштаңыз бен құпиясөзіңізбен кіріп, сыныбыңызды басқарыңыз.'
          : 'Тіркелген соң сынып құрып, оқушыларды тізімге қосып, ортақ құпиясөз орната аласыз.'
      }
    >
      <div className="auth-tabs" role="tablist" aria-label="Кіру немесе тіркелу">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'login'}
          className={mode === 'login' ? 'is-active' : ''}
          onClick={() => switchMode('login')}
        >
          Кіру
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'register'}
          className={mode === 'register' ? 'is-active' : ''}
          onClick={() => switchMode('register')}
        >
          Тіркелу
        </button>
      </div>

      <form className="login-form" onSubmit={handleSubmit}>
        {mode === 'register' ? (
          <div className="field">
            <label className="field__label" htmlFor="teacher-name">
              Аты-жөніңіз
            </label>
            <div className="input-wrap">
              <Icon name="user" size={20} />
              <input
                id="teacher-name"
                className="input input--with-icon"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Мысалы: Айгүл Мұратова"
                autoComplete="name"
                maxLength={80}
              />
            </div>
          </div>
        ) : null}

        <div className="field">
          <label className="field__label" htmlFor="teacher-email">
            Электрондық пошта
          </label>
          <div className="input-wrap">
            <Icon name="mail" size={20} />
            <input
              id="teacher-email"
              className="input input--with-icon"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="ustaz@mektep.kz"
              autoComplete="email"
            />
          </div>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="teacher-password">
            Құпиясөз
          </label>
          <div className="input-wrap">
            <Icon name="lock" size={20} />
            <input
              id="teacher-password"
              className="input input--with-icon input--with-action"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={mode === 'register' ? 'Кемінде 8 таңба' : 'Құпиясөзіңіз'}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
            <button
              type="button"
              className="input-action"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Құпиясөзді жасыру' : 'Құпиясөзді көрсету'}
            >
              <Icon name={showPassword ? 'eyeOff' : 'eye'} size={20} />
            </button>
          </div>
        </div>

        {mode === 'register' ? (
          <div className="field">
            <label className="field__label" htmlFor="teacher-password-confirm">
              Құпиясөзді қайталаңыз
            </label>
            <div className="input-wrap">
              <Icon name="shield" size={20} />
              <input
                id="teacher-password-confirm"
                className="input input--with-icon"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Құпиясөзді тағы бір рет жазыңыз"
                autoComplete="new-password"
              />
            </div>
          </div>
        ) : null}

        {info ? (
          <div className="form-info" role="status">
            <Icon name="info" size={20} />
            <span>{info}</span>
          </div>
        ) : null}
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
          rightIcon={<Icon name="arrowRight" size={21} />}
        >
          {mode === 'login' ? 'Кіру' : 'Тіркелу'}
        </Button>

        {backend.mode === 'demo' && mode === 'login' ? (
          <div className="demo-hint demo-hint--teacher">
            <Icon name="info" size={19} />
            <div>
              <p>
                <strong>Демо мұғалім:</strong> {DEMO_INFO.teacherEmail}
                <br />
                Құпиясөз: <code>{DEMO_INFO.teacherPassword}</code>
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setEmail(DEMO_INFO.teacherEmail);
                  setPassword(DEMO_INFO.teacherPassword);
                  setError(null);
                }}
              >
                Демо деректерді қою
              </Button>
            </div>
          </div>
        ) : null}
      </form>
    </AuthShell>
  );
}
