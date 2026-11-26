import { useState, useRef, useEffect } from 'react';
import { Search, Bell, Sun, Moon, LogOut, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useAccessibility } from '../context/AccessibilityContext';
import { useNotif } from '../context/NotifContext';
import { useNavigate } from 'react-router-dom';

const ROL_LABEL = { estudiante: 'Estudiante', docente: 'Docente', admin: 'Administrador' };

export function Topbar() {
  const { user, logout } = useAuth();
  const { prefs, update } = useAccessibility();
  const { notifs, unread, markRead, markAllRead } = useNotif();
  const navigate = useNavigate();
  const [showNotif, setShowNotif] = useState(false);
  const notifRef = useRef(null);

  const initials = user?.nombre?.split(' ').slice(0, 2).map(n => n[0]).join('') || 'U';

  // Cerrar panel al hacer clic fuera
  useEffect(() => {
    const handler = (e) => { if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotif(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const cycleFontSize = (dir) => {
    const sizes = [100, 125, 150, 175, 200];
    const idx = sizes.indexOf(prefs.fontSize);
    const next = sizes[Math.max(0, Math.min(sizes.length - 1, idx + dir))];
    update('fontSize', next);
  };

  const toggleContrast = () => {
    const cycle = { normal: 'alto', alto: 'oscuro', oscuro: 'normal' };
    update('contrast', cycle[prefs.contrast]);
  };

  const contrastLabel = { normal: 'Contraste', alto: 'Alto', oscuro: 'Oscuro' };

  return (
    <header className="topbar" role="banner">
      <div className="topbar-search">
        <Search size={16} className="topbar-search-icon" aria-hidden="true" />
        <input
          type="search"
          placeholder="Buscar cursos, lecciones…"
          aria-label="Buscar en la plataforma"
        />
      </div>

      <div className="topbar-right">
        {/* Control de fuente */}
        <div className="font-ctrl" role="group" aria-label="Tamaño de fuente">
          <button onClick={() => cycleFontSize(-1)} aria-label="Reducir fuente">A−</button>
          <span className="sep" aria-hidden="true" />
          <button
            onClick={() => update('fontSize', 100)}
            className={prefs.fontSize === 100 ? 'active' : ''}
            aria-label="Fuente normal"
            aria-pressed={prefs.fontSize === 100}
          >A</button>
          <span className="sep" aria-hidden="true" />
          <button onClick={() => cycleFontSize(1)} aria-label="Aumentar fuente" style={{ fontSize: '1rem' }}>A+</button>
        </div>

        {/* Contraste */}
        <button
          className={`contrast-btn${prefs.contrast !== 'normal' ? ' active' : ''}`}
          onClick={toggleContrast}
          aria-pressed={prefs.contrast !== 'normal'}
          aria-label={`Contraste: ${contrastLabel[prefs.contrast]}. Clic para cambiar`}
        >
          {prefs.contrast === 'oscuro' ? <Moon size={14} aria-hidden="true" /> : <Sun size={14} aria-hidden="true" />}
          {contrastLabel[prefs.contrast]}
        </button>

        {/* Notificaciones */}
        <div className="notif-wrap" ref={notifRef}>
          <button
            className="notif-btn"
            onClick={() => setShowNotif(v => !v)}
            aria-label={`Notificaciones${unread > 0 ? `, ${unread} sin leer` : ''}`}
            aria-expanded={showNotif}
            aria-haspopup="true"
          >
            <Bell size={18} aria-hidden="true" />
            {unread > 0 && <span className="notif-badge" aria-hidden="true">{unread}</span>}
          </button>

          <AnimatePresence>
          {showNotif && (
            <motion.div
              className="notif-panel"
              role="dialog"
              aria-label="Panel de notificaciones"
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.18 }}
            >
              <div className="notif-panel-header">
                <span style={{ fontWeight: 700, fontSize: '0.9375rem' }}>Notificaciones</span>
                {unread > 0 && (
                  <button
                    className="btn-ghost btn"
                    style={{ fontSize: '0.75rem', padding: '4px 8px' }}
                    onClick={markAllRead}
                  >
                    <Check size={12} aria-hidden="true" /> Marcar todas leídas
                  </button>
                )}
              </div>
              {notifs.length === 0 ? (
                <p style={{ padding: '20px 16px', color: 'var(--text-sec)', fontSize: '0.875rem', textAlign: 'center' }}>
                  Sin notificaciones
                </p>
              ) : (
                notifs.map(n => (
                  <div
                    key={n.id}
                    className={`notif-item${!n.leida ? ' unread' : ''}`}
                    onClick={() => markRead(n.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={e => e.key === 'Enter' && markRead(n.id)}
                    aria-label={`${n.leida ? '' : 'Sin leer: '}${n.texto}`}
                  >
                    {!n.leida && <span className="notif-dot" aria-hidden="true" />}
                    <div style={{ flex: 1, paddingLeft: n.leida ? 18 : 0 }}>
                      <p style={{ fontSize: '0.8125rem', fontWeight: n.leida ? 400 : 600, color: 'var(--text)', lineHeight: 1.4 }}>{n.texto}</p>
                      <p style={{ fontSize: '0.7rem', color: 'var(--text-sec)', marginTop: 3 }}>{n.tiempo}</p>
                    </div>
                  </div>
                ))
              )}
            </motion.div>
          )}
          </AnimatePresence>
        </div>

        {/* Avatar */}
        <button
          className="avatar-btn"
          onClick={() => { logout(); navigate('/login'); }}
          aria-label={`${user?.nombre} — Cerrar sesión`}
        >
          <div className="avatar-circle" aria-hidden="true">{initials}</div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
            <span className="avatar-name">{user?.nombre?.split(' ')[0]}</span>
            <span className="avatar-role">{ROL_LABEL[user?.rol] || ''}</span>
          </div>
          <LogOut size={14} color="var(--text-sec)" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
