import { useState, useRef, useEffect, useCallback } from 'react';
import { Search, Bell, Sun, Moon, LogOut, Check, Mic } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useAccessibility } from '../context/AccessibilityContext';
import { useNotif } from '../context/NotifContext';
import { useNavigate } from 'react-router-dom';
import { CommandPalette } from './CommandPalette';
import { useSpeechNav } from '../context/SpeechNavContext';

const ROL_LABEL = { estudiante: 'Estudiante', docente: 'Docente', admin: 'Dirección' };

export function Topbar() {
  const { user, logout } = useAuth();
  const { prefs, update } = useAccessibility();
  const { notifs, unread, markRead, markAllRead } = useNotif();
  const { enabled, supported, speak, setEnabled } = useSpeechNav();
  const navigate = useNavigate();
  const [showNotif, setShowNotif] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const closePalette = useCallback(() => setShowPalette(false), []);
  const notifRef = useRef(null);
  const notifTriggerRef = useRef(null);
  const notifPanelRef = useRef(null);

  const initials = user?.nombre?.split(' ').slice(0, 2).map(n => n[0]).join('') || 'U';

  // Cerrar panel al hacer clic fuera
  useEffect(() => {
    const handler = (e) => { if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotif(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if (!showNotif) return undefined;

    const firstFocusable = notifPanelRef.current?.querySelector(
      'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
    );
    (firstFocusable || notifPanelRef.current)?.focus();

    const handleKeyDown = event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setShowNotif(false);
        notifTriggerRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showNotif]);

  useEffect(() => {
    const openPalette = event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setShowPalette(true);
      }
    };
    window.addEventListener('keydown', openPalette);
    return () => window.removeEventListener('keydown', openPalette);
  }, []);

  const cycleFontSize = (dir) => {
    const sizes = [100, 125, 150, 175, 200];
    const idx = sizes.indexOf(prefs.fontSize);
    const next = sizes[Math.max(0, Math.min(sizes.length - 1, idx + dir))];
    update('fontSize', next);
  };

  const toggleContrast = () => {
    const themes = ['normal', 'alto', 'oscuro', 'alto-amarillo', 'daltonismo'];
    const currentIndex = themes.indexOf(prefs.contrast);
    update('contrast', themes[(currentIndex + 1) % themes.length]);
  };

  const contrastLabel = {
    normal: 'Contraste normal',
    alto: 'Alto',
    oscuro: 'Oscuro',
    'alto-amarillo': 'Amarillo y negro',
    daltonismo: 'Distinguir estados',
  };

  return (
    <>
    <header className="topbar" role="banner">
      <div className="topbar-search">
        <Search size={16} className="topbar-search-icon" aria-hidden="true" />
        <input
          type="text"
          placeholder="Buscar acciones…"
          readOnly
          aria-label="Buscar en la plataforma"
          onClick={() => setShowPalette(true)}
          onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              setShowPalette(true);
            }
          }}
          aria-haspopup="dialog"
          aria-expanded={showPalette}
        />
        <span className="topbar-search-shortcut" aria-hidden="true">Ctrl+K</span>
      </div>

      <div className="topbar-right">
        <button
          type="button"
          className={`contrast-btn${enabled ? ' active' : ''}`}
          onClick={() => {
            if (!supported) {
              speak('Este navegador no admite síntesis de voz.');
              return;
            }
            update('voiceGuide', !enabled);
            setEnabled(!enabled);
          }}
          aria-pressed={enabled}
          aria-label={`Asistente de voz de AccesoEdu: ${enabled ? 'activado' : 'desactivado'}`}
          title="Asistente de voz de AccesoEdu"
        >
          <Mic size={14} aria-hidden="true" />
          Voz: {enabled ? 'activada' : 'desactivada'}
        </button>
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
          aria-label={`Contraste: ${contrastLabel[prefs.contrast] || 'Normal'}. Clic para cambiar`}
        >
          {prefs.contrast === 'oscuro' ? <Moon size={14} aria-hidden="true" /> : <Sun size={14} aria-hidden="true" />}
          {contrastLabel[prefs.contrast]}
        </button>

        {/* Notificaciones */}
        <div className="notif-wrap" ref={notifRef}>
          <button
            ref={notifTriggerRef}
            className="notif-btn"
            onClick={() => setShowNotif(v => !v)}
            aria-label={`Notificaciones${unread > 0 ? `, ${unread} sin leer` : ''}`}
            aria-expanded={showNotif}
            aria-haspopup="dialog"
            aria-controls={showNotif ? 'notifications-panel' : undefined}
          >
            <Bell size={18} aria-hidden="true" />
            {unread > 0 && <span className="notif-badge" aria-hidden="true">{unread}</span>}
          </button>

          <AnimatePresence>
          {showNotif && (
            <motion.div
              ref={notifPanelRef}
              className="notif-panel"
              id="notifications-panel"
              role="dialog"
              aria-labelledby="notifications-title"
              tabIndex={-1}
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.18 }}
            >
              <div className="notif-panel-header">
                <h2 id="notifications-title" style={{ fontWeight: 700, fontSize: '0.9375rem' }}>Notificaciones</h2>
                {unread > 0 && (
                  <button
                    className="btn-ghost btn"
                    style={{ fontSize: '0.75rem', padding: '4px 8px' }}
                    onClick={() => {
                      markAllRead();
                      requestAnimationFrame(() => {
                        const firstNotification = notifPanelRef.current?.querySelector('.notif-item');
                        (firstNotification || notifPanelRef.current)?.focus();
                      });
                    }}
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
                  <button
                    key={n.id}
                    type="button"
                    className={`notif-item${!n.leida ? ' unread' : ''}`}
                    onClick={() => markRead(n.id)}
                    aria-label={`${n.leida ? '' : 'Sin leer: '}${n.texto}`}
                  >
                    {!n.leida && <span className="notif-dot" aria-hidden="true" />}
                    <div style={{ flex: 1, paddingLeft: n.leida ? 18 : 0 }}>
                      <p style={{ fontSize: '0.8125rem', fontWeight: n.leida ? 400 : 600, color: 'var(--text)', lineHeight: 1.4 }}>{n.texto}</p>
                      <p style={{ fontSize: '0.7rem', color: 'var(--text-sec)', marginTop: 3 }}>{n.tiempo}</p>
                  </div>
                  </button>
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
          <div className="avatar-circle" aria-hidden="true">
            {user?.avatar_url
              ? <img src={user.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
              : initials}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
            <span className="avatar-name">{user?.nombre?.split(' ')[0]}</span>
            <span className="avatar-role">{ROL_LABEL[user?.rol] || ''}</span>
          </div>
          <LogOut size={14} color="var(--text-sec)" aria-hidden="true" />
        </button>
      </div>
    </header>
    <CommandPalette open={showPalette} onClose={closePalette} />
    </>
  );
}
