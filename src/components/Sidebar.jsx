import { useState, useEffect, useRef } from 'react';
import {
  BookOpen, LayoutDashboard, User, Upload, Shield, LogOut, GraduationCap,
  Menu, X, ClipboardCheck, Award, CalendarDays, Bell, CircleHelp, Users,
  UserPlus, Building2, FileBarChart, CreditCard, Activity, LifeBuoy,
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';

const NAV = {
  estudiante: [
    { icon: LayoutDashboard, label: 'Panel',         path: '/dashboard' },
    { icon: BookOpen,        label: 'Mis Cursos',    path: '/cursos' },
    { icon: ClipboardCheck,  label: 'Tareas',        path: '/tareas' },
    { icon: Award,           label: 'Calificaciones', path: '/calificaciones' },
    { icon: CalendarDays,    label: 'Calendario',    path: '/calendario' },
    { icon: Bell,            label: 'Notificaciones', path: '/notificaciones' },
    { icon: CircleHelp,      label: 'Ayuda',         path: '/ayuda' },
    { icon: User,            label: 'Accesibilidad', path: '/accesibilidad' },
    { icon: User,            label: 'Mi Perfil',     path: '/perfil' },
  ],
  docente: [
    { icon: LayoutDashboard, label: 'Panel',          path: '/dashboard' },
    { icon: Upload,          label: 'Mis Contenidos', path: '/docente/contenidos' },
    { icon: GraduationCap,   label: 'Mis Cursos',     path: '/cursos' },
    { icon: ClipboardCheck,  label: 'Tareas y evaluaciones', path: '/tareas' },
    { icon: ClipboardCheck,  label: 'Por calificar', path: '/calificaciones' },
    { icon: Award,           label: 'Libro de calificaciones', path: '/calificaciones' },
    { icon: Bell,            label: 'Notificaciones', path: '/notificaciones' },
    { icon: CircleHelp,      label: 'Ayuda', path: '/ayuda' },
    { icon: User,            label: 'Accesibilidad',  path: '/accesibilidad' },
    { icon: User,            label: 'Mi Perfil',      path: '/perfil' },
  ],
  admin: [
    { icon: LayoutDashboard, label: 'Panel',          path: '/dashboard' },
    { icon: Shield,          label: 'Administración', path: '/admin' },
    { icon: BookOpen,        label: 'Cursos',         path: '/cursos' },
    { icon: UserPlus,        label: 'Asignaciones y matrículas', path: '/cursos' },
    { icon: Users,           label: 'Usuarios', path: '/admin' },
    { icon: FileBarChart,    label: 'Reportes', path: '/dashboard' },
    { icon: CreditCard,      label: 'Suscripción', path: '/admin' },
    { icon: Building2,       label: 'Institución', path: '/perfil' },
    { icon: Activity,        label: 'Actividad', path: '/admin' },
    { icon: LifeBuoy,        label: 'Soporte', path: '/ayuda' },
    { icon: Bell,            label: 'Notificaciones', path: '/notificaciones' },
    { icon: User,            label: 'Accesibilidad',  path: '/accesibilidad' },
    { icon: User,            label: 'Mi Perfil',      path: '/perfil' },
  ],
};

function SidebarContent({ items, location, user, handleNav, logout }) {
  return (
    <>
      <motion.button
        className="sidebar-logo"
        onClick={() => handleNav('/dashboard')}
        style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', width: '100%', marginBottom: 12, padding: 0 }}
        aria-label="AccesoEdu — ir al panel principal"
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
      >
        <span className="sidebar-logo-image" aria-hidden="true">
          <img src="/logo.png" alt="" />
        </span>
      </motion.button>

      <p className="sidebar-institution" title={user?.institucion}>{user?.institucion}</p>

      <ul className="sidebar-nav" role="list" style={{ listStyle: 'none' }}>
        {items.map(({ icon: Icon, label, path }, i) => {
          const isActive = location.pathname === path;
          return (
            <motion.li
              key={path}
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.06, duration: 0.3 }}
            >
              <button
                className={`nav-item${isActive ? ' active' : ''}`}
                onClick={() => handleNav(path)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={`${label}${isActive ? ', página actual' : ''}`}
                style={{ position: 'relative' }}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </button>
            </motion.li>
          );
        })}
      </ul>

      <hr className="sidebar-divider" />

      <motion.button
        className="nav-item"
        onClick={() => { logout(); handleNav('/login'); }}
        aria-label="Cerrar sesión"
        whileHover={{ x: 3 }}
      >
        <LogOut size={18} aria-hidden="true" />
        Cerrar sesión
      </motion.button>
    </>
  );
}

export function Sidebar() {
  const navigate  = useNavigate();
  const location  = useLocation();
  const { user, logout } = useAuth();
  const items     = NAV[user?.rol] || NAV.estudiante;
  const [open, setOpen] = useState(false);
  const hamburgerRef = useRef(null);
  const mobileMenuRef = useRef(null);

  // Cerrar sidebar al cambiar de ruta en móvil
  useEffect(() => { setOpen(false); }, [location.pathname]);

  // Keep keyboard focus inside the modal navigation drawer.
  useEffect(() => {
    if (!open) return undefined;

    const getFocusableItems = () => Array.from(
      mobileMenuRef.current?.querySelectorAll(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      ) || []
    );
    const focusableItems = getFocusableItems();
    focusableItems[0]?.focus();

    const handleKeyDown = event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        hamburgerRef.current?.focus();
        return;
      }

      if (event.key !== 'Tab') return;

      const currentItems = getFocusableItems();
      if (currentItems.length === 0) {
        event.preventDefault();
        return;
      }

      const first = currentItems[0];
      const last = currentItems[currentItems.length - 1];
      if (!mobileMenuRef.current?.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  const closeMenu = () => {
    setOpen(false);
    hamburgerRef.current?.focus();
  };
  const handleNav = path => {
    if (open && location.pathname === path) {
      closeMenu();
      return;
    }
    navigate(path);
  };

  return (
    <>
      {/* Botón hamburguesa — solo visible en móvil */}
      <button
        ref={hamburgerRef}
        className="hamburger-btn"
        onClick={() => setOpen(v => !v)}
        aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
        aria-expanded={open}
      >
        {open ? <X size={22} /> : <Menu size={22} />}
      </button>

      {/* Sidebar desktop */}
      <nav className="sidebar sidebar-desktop" id="sidebar-nav" aria-label="Navegación principal">
        <SidebarContent items={items} location={location} user={user} handleNav={handleNav} logout={logout} />
      </nav>

      {/* Sidebar móvil con overlay */}
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              className="sidebar-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeMenu}
              aria-hidden="true"
            />
            <motion.div
              ref={mobileMenuRef}
              className="sidebar sidebar-mobile"
              role="dialog"
              aria-modal="true"
              aria-label="Menú de navegación"
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: 'spring', stiffness: 340, damping: 32 }}
            >
              <button
                onClick={closeMenu}
                style={{ position: 'absolute', top: 16, right: 16, background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: 8, padding: 6, cursor: 'pointer', color: '#fff' }}
                aria-label="Cerrar menú"
              >
                <X size={18} />
              </button>
              <nav aria-label="Navegación principal">
                <SidebarContent items={items} location={location} user={user} handleNav={handleNav} logout={logout} />
              </nav>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
