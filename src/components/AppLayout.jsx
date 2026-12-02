import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';

/* oxlint-disable react(only-export-components) */
export function AppLayout({ children }) {
  const location = useLocation();

  useEffect(() => {
    const el = document.getElementById('page-heading');
    el?.focus();
  }, [location.pathname]);

  // Compatibility: legacy pages still pass children; the application router
  // passes no children and renders the page through <Outlet/>.
  if (children) return children;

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
              <Outlet />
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
