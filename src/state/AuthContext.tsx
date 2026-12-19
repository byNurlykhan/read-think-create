import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Backend, RegisterTeacherInput } from '../lib/backend';
import { getBackend } from '../lib/backendFactory';
import { DEMO_INFO } from '../lib/demo';
import { readDemoRequest } from '../lib/demoMode';
import { errorMessage } from '../lib/errors';
import type { Session } from '../lib/types';

interface AuthContextValue {
  backend: Backend;
  session: Session;
  ready: boolean;
  bootError: string | null;
  loginTeacher: (email: string, password: string) => Promise<void>;
  registerTeacher: (input: RegisterTeacherInput) => Promise<{ needsEmailConfirmation: boolean }>;
  loginStudent: (classId: string, studentId: string, code: string, pin: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<Session>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const backend = useMemo(() => getBackend(), []);
  const [session, setSession] = useState<Session>(null);
  const [ready, setReady] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await backend.init();
        const demoRole = readDemoRequest();
        if (demoRole) {
          if (demoRole === 'teacher') {
            await backend.loginTeacher(DEMO_INFO.teacherEmail, DEMO_INFO.teacherPassword);
          } else {
            const options = await backend.getLoginOptions();
            const demoClass = options[0];
            const demoStudent = demoClass?.students.find((s) => s.fullName.startsWith('Айша')) ?? demoClass?.students[0];
            if (demoClass && demoStudent) {
              await backend.loginStudent(demoClass.id, demoStudent.id, DEMO_INFO.classCode, '1234');
            }
          }
          const target = demoRole === 'teacher' ? '#/teacher' : '#/home';
          window.history.replaceState(null, '', `${window.location.pathname}${target}`);
        }
        const storedSession = await backend.getSession();
        if (active) {
          setSession(storedSession);
          setReady(true);
        }
      } catch (error) {
        if (active) {
          setBootError(errorMessage(error));
          setReady(true);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [backend]);

  const refreshSession = useCallback(async () => {
    const nextSession = await backend.getSession();
    setSession(nextSession);
    return nextSession;
  }, [backend]);

  const loginTeacher = useCallback(
    async (email: string, password: string) => {
      await backend.loginTeacher(email, password);
      await refreshSession();
    },
    [backend, refreshSession],
  );

  const registerTeacher = useCallback(
    async (input: RegisterTeacherInput) => {
      const result = await backend.registerTeacher(input);
      await refreshSession();
      return result;
    },
    [backend, refreshSession],
  );

  const loginStudent = useCallback(
    async (classId: string, studentId: string, code: string, pin: string) => {
      await backend.loginStudent(classId, studentId, code, pin);
      await refreshSession();
    },
    [backend, refreshSession],
  );

  const logout = useCallback(async () => {
    await backend.logout();
    setSession(null);
  }, [backend]);

  const value = useMemo<AuthContextValue>(
    () => ({
      backend,
      session,
      ready,
      bootError,
      loginTeacher,
      registerTeacher,
      loginStudent,
      logout,
      refreshSession,
    }),
    [
      backend,
      session,
      ready,
      bootError,
      loginTeacher,
      registerTeacher,
      loginStudent,
      logout,
      refreshSession,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth тек AuthProvider ішінде қолданылады');
  return context;
}
