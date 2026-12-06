import { Navigate, useLocation } from 'react-router-dom';
import { dashboardPath, useAuth } from '../context/AuthContext';

export default function RoleRoute({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="mx-auto max-w-3xl px-5 py-20 text-center text-cocoa/60">Memeriksa sesi...</div>;
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (!roles.includes(user.role)) {
    return <Navigate to={dashboardPath(user.role)} replace />;
  }
  return children;
}
