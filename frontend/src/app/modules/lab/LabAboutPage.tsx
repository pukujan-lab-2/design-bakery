import { Navigate, useLocation } from 'react-router-dom';

/** Legacy /about route: redirects cleanly to /work (or /people#experience) so old bookmarks keep working. */
export function LabAboutPage() {
  const { hash } = useLocation();
  const target = hash === '#experience' ? '/people#experience' : '/work';
  return <Navigate to={target} replace />;
}
