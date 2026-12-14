import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../state/AuthContext';

export function RequireStudent() {
  const { session } = useAuth();
  if (!session) return <Navigate to="/" replace />;
  if (session.role !== 'student') return <Navigate to="/teacher" replace />;
  return <Outlet />;
}

export function RequireTeacher() {
  const { session } = useAuth();
  if (!session) return <Navigate to="/teacher/login" replace />;
  if (session.role !== 'teacher') return <Navigate to="/home" replace />;
  return <Outlet />;
}
