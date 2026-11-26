import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useSpeechNav } from '../context/SpeechNavContext';

const ROUTE_NAMES = {
  '/dashboard':          'Panel principal',
  '/cursos':             'Mis cursos',
  '/accesibilidad':      'Perfil de accesibilidad',
  '/docente/contenidos': 'Gestión de contenidos',
  '/admin':              'Panel de administración',
};

function getRouteName(pathname) {
  if (pathname.startsWith('/leccion/'))      return 'Lección';
  if (pathname.startsWith('/cuestionario/')) return 'Cuestionario';
  return ROUTE_NAMES[pathname] || 'Página';
}

export function AppLayout({ children }) {
  const location = useLocation();
  const { speak } = useSpeechNav();

  useEffect(() => {
    const el = document.getElementById('page-heading');
    if (el) {
      el.focus();
      setTimeout(() => {
        const title = el.textContent?.trim();
        if (title) speak(`${title}. ${getRouteName(location.pathname)}`);
      }, 150);
    }
  }, [location.pathname]); // eslint-disable-line

  return (
    <>
      <a href="#main-content" className="skip-link">Saltar al contenido principal</a>
      <div id="sr-announcer" aria-live="assertive" aria-atomic="true" className="sr-only" />
      <div className="app-layout">
        <Sidebar />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <Topbar />
          <AnimatePresence mode="wait">
            <motion.main
              key={location.pathname}
              id="main-content"
              className="main-content"
              tabIndex={-1}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
            >
              {children}
            </motion.main>
          </AnimatePresence>
        </div>
      </div>
    </>
  );
}

export function announce(msg) {
  const el = document.getElementById('sr-announcer');
  if (el) {
    el.textContent = '';
    requestAnimationFrame(() => { el.textContent = msg; });
  }
}
