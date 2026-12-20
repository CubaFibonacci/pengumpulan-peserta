import { useEffect, useState } from 'react';
import App from './App.jsx';
import AdminApp from './admin/AdminApp.jsx';

const PUBLIC_TITLE = 'PADECO 2026 — Portal Pengumpulan Karya';
const ADMIN_TITLE = 'Dashboard Admin — PADECO 2026';

/**
 * Dashboard admin bisa dibuka lewat dua bentuk URL:
 * - path  : /admin  (butuh fallback SPA di server hosting)
 * - hash  : #/admin (selalu berfungsi di hosting statis apa pun)
 */
function isAdminLocation(location = window.location) {
  if (/\/admin\/?$/i.test(location.pathname)) return true;
  return /^#\/?admin(?:\/.*)?$/i.test(location.hash);
}

/**
 * Memilih tampilan berdasarkan URL: portal publik atau dashboard admin.
 * Perpindahan lewat `#/admin` atau tombol kembali/forward browser langsung
 * mengganti tampilan tanpa memuat ulang halaman.
 */
export default function Root() {
  const [view, setView] = useState(() => (isAdminLocation() ? 'admin' : 'public'));

  useEffect(() => {
    const syncView = () => setView(isAdminLocation() ? 'admin' : 'public');

    window.addEventListener('hashchange', syncView);
    window.addEventListener('popstate', syncView);

    return () => {
      window.removeEventListener('hashchange', syncView);
      window.removeEventListener('popstate', syncView);
    };
  }, []);

  useEffect(() => {
    document.title = view === 'admin' ? ADMIN_TITLE : PUBLIC_TITLE;
  }, [view]);

  if (view === 'admin') return <AdminApp key="admin" />;

  return <App key="public" />;
}
