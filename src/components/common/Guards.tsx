import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/stores/auth';
export function RequireAuth() {
  const { session, ready } = useAuth(); const loc = useLocation();
  if (!ready) return <div className="skeleton m-6 h-40" />;
  if (!session) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return <Outlet />;
}
// UI convenience only: every admin operation is re-authorized by RLS / SECURITY DEFINER functions.
export function RequireSuperAdmin() {
  const { session, ready, isSuperAdmin } = useAuth();
  if (!ready) return <div className="skeleton m-6 h-40" />;
  if (!session) return <Navigate to="/login" replace />;
  if (!isSuperAdmin) return <Navigate to="/merchant" replace />;
  return <Outlet />;
}
