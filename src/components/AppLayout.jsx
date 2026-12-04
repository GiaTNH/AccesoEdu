import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';

/* oxlint-disable react/only-export-components */
export function AppLayout({ children }) {
  const location = useLocation();
  const scrollPositions = useRef(new Map());
  const currentPath = useRef(location.pathname);

  useEffect(() => {
    const rememberScrollPosition = () => {
      scrollPositions.current.set(currentPath.current, window.scrollY);
    };
    window.addEventListener('scroll', rememberScrollPosition, { passive: true });
    return () => window.removeEventListener('scroll', rememberScrollPosition);
  }, []);

  useEffect(() => {
    if (currentPath.current !== location.pathname) {
      scrollPositions.current.set(currentPath.current, window.scrollY);
      currentPath.current = location.pathname;
    }

    const titles = {
      '/dashboard': 'Panel',
      '/cursos': 'Cursos',
      '/calificaciones': 'Calificaciones',
      '/tareas': 'Tareas',
      '/calendario': 'Calendario',
      '/notificaciones': 'Notificaciones',
      '/ayuda': 'Ayuda',
      '/accesibilidad': 'Accesibilidad',
      '/perfil': 'Perfil',
      '/admin': 'Administración',
      '/reportes': 'Reportes',
      '/suscripcion': 'Suscripción',
      '/docente/contenidos': 'Contenidos',
    };
    const title = titles[location.pathname] || 'AccesoEdu';
    document.title = `${title} | AccesoEdu`;

    const savedScrollPosition = scrollPositions.current.get(location.pathname) || 0;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById('page-heading')?.focus({ preventScroll: true });
      window.scrollTo(0, savedScrollPosition);
    });
    return () => window.cancelAnimationFrame(frame);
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
          <main id="main-content" className="main-content" tabIndex={-1}>
            <Outlet />
          </main>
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
