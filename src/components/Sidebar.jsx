import { useState, useEffect } from 'react';
import { BookOpen, LayoutDashboard, User, Upload, Shield, LogOut, GraduationCap, Menu, X } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useSpeechNav } from '../context/SpeechNavContext';

const NAV = {
  estudiante: [
    { icon: LayoutDashboard, label: 'Panel',         path: '/dashboard' },
    { icon: BookOpen,        label: 'Mis Cursos',    path: '/cursos' },
    { icon: User,            label: 'Accesibilidad', path: '/accesibilidad' },
    { icon: User,            label: 'Mi Perfil',     path: '/perfil' },
  ],
  docente: [
    { icon: LayoutDashboard, label: 'Panel',          path: '/dashboard' },
    { icon: Upload,          label: 'Mis Contenidos', path: '/docente/contenidos' },
    { icon: GraduationCap,   label: 'Mis Cursos',     path: '/cursos' },
    { icon: User,            label: 'Accesibilidad',  path: '/accesibilidad' },
    { icon: User,            label: 'Mi Perfil',      path: '/perfil' },
  ],
  admin: [
    { icon: LayoutDashboard, label: 'Panel',          path: '/dashboard' },
    { icon: Shield,          label: 'Administración', path: '/admin' },
    { icon: BookOpen,        label: 'Cursos',         path: '/cursos' },
    { icon: User,            label: 'Accesibilidad',  path: '/accesibilidad' },
    { icon: User,            label: 'Mi Perfil',      path: '/perfil' },
  ],
};

export function Sidebar() {
  const navigate  = useNavigate();
  const location  = useLocation();
  const { user, logout } = useAuth();
  const { speak } = useSpeechNav();
  const items     = NAV[user?.rol] || NAV.estudiante;
  const [open, setOpen] = useState(false);

  // Cerrar sidebar al cambiar de ruta en móvil
  useEffect(() => { setOpen(false); }, [location.pathname]);

  // Cerrar con Escape
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, []);

  const handleNav = (label, path) => {
    speak(`Navegando a ${label}`);
    navigate(path);
  };

  const SidebarContent = () => (
    <>
      <motion.button
        className="sidebar-logo"
        onClick={() => handleNav('Panel principal', '/dashboard')}
        style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4, padding: 0 }}
        aria-label="AccesoEdu — ir al panel principal"
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
      >
        <div className="sidebar-logo-icon" aria-hidden="true">
          <BookOpen size={20} />
        </div>
        <span className="sidebar-logo-text">AccesoEdu</span>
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
                onClick={() => handleNav(label, path)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={`${label}${isActive ? ', página actual' : ''}`}
                style={{ position: 'relative' }}
              >
                {isActive && (
                  <motion.span
                    layoutId="sidebar-active"
                    style={{ position: 'absolute', inset: 0, background: '#fff', borderRadius: 12, zIndex: 0 }}
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  />
                )}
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
        onClick={() => { speak('Cerrando sesión'); logout(); navigate('/login'); }}
        aria-label="Cerrar sesión"
        whileHover={{ x: 3 }}
      >
        <LogOut size={18} aria-hidden="true" />
        Cerrar sesión
      </motion.button>
    </>
  );

  return (
    <>
      {/* Botón hamburguesa — solo visible en móvil */}
      <button
        className="hamburger-btn"
        onClick={() => setOpen(v => !v)}
        aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
        aria-expanded={open}
        aria-controls="sidebar-nav"
      >
        {open ? <X size={22} /> : <Menu size={22} />}
      </button>

      {/* Sidebar desktop */}
      <nav className="sidebar sidebar-desktop" id="sidebar-nav" aria-label="Navegación principal">
        <SidebarContent />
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
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <motion.nav
              className="sidebar sidebar-mobile"
              id="sidebar-nav-mobile"
              aria-label="Navegación principal"
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: 'spring', stiffness: 340, damping: 32 }}
            >
              <button
                onClick={() => setOpen(false)}
                style={{ position: 'absolute', top: 16, right: 16, background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: 8, padding: 6, cursor: 'pointer', color: '#fff' }}
                aria-label="Cerrar menú"
              >
                <X size={18} />
              </button>
              <SidebarContent />
            </motion.nav>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
