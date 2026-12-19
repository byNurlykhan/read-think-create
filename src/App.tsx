import { Suspense, useEffect } from 'react';
import {
  HashRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { Button } from './components/Button';
import { Icon } from './components/Icon';
import { RequireStudent, RequireTeacher } from './components/RouteGuards';
import { StudentLayout } from './components/StudentLayout';
import { TeacherLayout } from './components/TeacherLayout';
import { ToastProvider } from './components/Toast';
import { PageLoader } from './components/ui';
import { AchievementsPage } from './pages/AchievementsPage';
import { AvatarBuilderPage } from './pages/AvatarBuilderPage';
import { DiaryPage } from './pages/DiaryPage';
import { FeedPage } from './pages/FeedPage';
import { GalleryPage } from './pages/GalleryPage';
import { GalleryUploadPage } from './pages/GalleryUploadPage';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { PhysicalBookPage } from './pages/PhysicalBookPage';
import { ProfilePage } from './pages/ProfilePage';
import { ReviewComposerPage } from './pages/ReviewComposerPage';
import { TasksPage } from './pages/TasksPage';
import { QuizPage } from './pages/QuizPage';
import { TeacherQuizzesPage } from './pages/TeacherQuizzesPage';
import { AdminPage } from './pages/AdminPage';
import { StudentLoginPage } from './pages/StudentLoginPage';
import { TeacherDashboardPage } from './pages/TeacherDashboardPage';
import { TeacherLibraryPage } from './pages/TeacherLibraryPage';
import { TeacherLoginPage } from './pages/TeacherLoginPage';
import { TeacherModerationPage } from './pages/TeacherModerationPage';
import { TeacherReportsPage } from './pages/TeacherReportsPage';
import { TeacherStudentsPage } from './pages/TeacherStudentsPage';
import { UlanPage } from './pages/UlanPage';
import { WelcomePage } from './pages/WelcomePage';
import { AuthProvider, useAuth } from './state/AuthContext';
import { exitPublicDemo, isPublicDemo } from './lib/demoMode';


function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function SplashScreen() {
  return (
    <div className="splash-screen">
      <div className="splash-screen__bg splash-screen__bg--one" />
      <div className="splash-screen__bg splash-screen__bg--two" />
      <div className="splash-screen__content">
        <span className="splash-screen__mark">
          <Icon name="bookOpen" size={48} />
        </span>
        <strong>
          READ <i>·</i> THINK <i>·</i> CREATE
        </strong>
        <p>оқырманнан шығармашыл тұлғаға дейін</p>
        <span className="spinner spinner--brand" aria-hidden="true" />
      </div>
    </div>
  );
}

function BootErrorScreen({ message }: { message: string }) {
  return (
    <div className="center-state">
      <div className="center-state__card card">
        <div className="empty-state__icon">
          <Icon name="alert" size={30} />
        </div>
        <h2>Қосымшаны ашу мүмкін болмады</h2>
        <p>{message}</p>
        <div className="center-state__actions">
          <Button onClick={() => window.location.reload()}>Қайта жүктеу</Button>
        </div>
      </div>
    </div>
  );
}

function PublicDemoBar() {
  if (!isPublicDemo()) return null;
  const base = import.meta.env.BASE_URL || '/';
  return (
    <div className="public-demo-bar" role="note">
      <span>Демо нұсқа. Мұнда жасалған ештеңе нағыз жүйеге түспейді.</span>
      <a href={`${base}?demo=student`}>Оқушы панелі</a>
      <a href={`${base}?demo=teacher`}>Мұғалім панелі</a>
      <button type="button" onClick={exitPublicDemo}>
        Шығу
      </button>
    </div>
  );
}

function AppRoutes() {
  const { ready, bootError } = useAuth();

  if (!ready) return <SplashScreen />;
  if (bootError) return <BootErrorScreen message={bootError} />;

  return (
    <>
      <PublicDemoBar />
      <ScrollToTop />
      <Suspense fallback={<PageLoader text="Кітап ашылып жатыр..." />}>
        <Routes>
          <Route path="/" element={<WelcomePage />} />
          <Route path="/student/login" element={<StudentLoginPage />} />
          <Route path="/teacher/login" element={<TeacherLoginPage />} />

          <Route element={<RequireStudent />}>
            <Route element={<StudentLayout />}>
              <Route path="/home" element={<HomePage />} />
              <Route path="/library" element={<LibraryPage />} />
              <Route path="/achievements" element={<AchievementsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/gallery" element={<GalleryPage />} />
              <Route path="/gallery/upload" element={<GalleryUploadPage />} />
              <Route path="/feed" element={<FeedPage />} />
              <Route path="/review/new" element={<ReviewComposerPage />} />
              <Route path="/books/new" element={<PhysicalBookPage />} />
              <Route path="/tasks" element={<TasksPage />} />
              <Route path="/quiz/:quizId" element={<QuizPage />} />
              <Route path="/read/:bookId" element={<Navigate to="/library" replace />} />
              <Route path="/diary" element={<DiaryPage />} />
              <Route path="/avatar" element={<AvatarBuilderPage />} />
              <Route path="/ulan" element={<UlanPage />} />
            </Route>
          </Route>

          <Route element={<RequireTeacher />}>
            <Route path="/teacher" element={<TeacherLayout />}>
              <Route index element={<TeacherDashboardPage />} />
              <Route path="moderation" element={<TeacherModerationPage />} />
              <Route path="students" element={<TeacherStudentsPage />} />
              <Route path="library" element={<TeacherLibraryPage />} />
              <Route path="reports" element={<TeacherReportsPage />} />
              <Route path="admin" element={<AdminPage />} />
              <Route path="quizzes" element={<TeacherQuizzesPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}

export default function App() {
  return (
    <HashRouter>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </HashRouter>
  );
}
