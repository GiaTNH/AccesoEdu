/* oxlint-disable react/set-state-in-effect */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Award, Bell, BookOpen, CalendarDays, CircleHelp, ClipboardCheck,
  LayoutDashboard, Search, Shield, User, BarChart3, CreditCard,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const COMMON = [
  { label: 'Panel', path: '/dashboard', icon: LayoutDashboard, keywords: 'inicio resumen' },
  { label: 'Mis cursos', path: '/cursos', icon: BookOpen, keywords: 'curso matrícula asignación' },
  { label: 'Accesibilidad', path: '/accesibilidad', icon: User, keywords: 'prefencias contraste fuente tema' },
  { label: 'Perfil', path: '/perfil', icon: User, keywords: 'usuario cuenta institución' },
  { label: 'Notificaciones', path: '/notificaciones', icon: Bell, keywords: 'avisos mensajes sin leer' },
];

const BY_ROLE = {
  estudiante: [
    { label: 'Tareas', path: '/tareas', icon: ClipboardCheck, keywords: 'entregas pendientes' },
    { label: 'Calificaciones', path: '/calificaciones', icon: Award, keywords: 'notas promedio retroalimentación' },
    { label: 'Calendario', path: '/calendario', icon: CalendarDays, keywords: 'agenda fechas límite' },
    { label: 'Ayuda', path: '/ayuda', icon: CircleHelp, keywords: 'ayuda cursos' },
  ],
  docente: [
    { label: 'Tareas y evaluaciones', path: '/tareas', icon: ClipboardCheck, keywords: 'actividad cuestionario' },
    { label: 'Por calificar', path: '/calificaciones', icon: Award, keywords: 'entregas notas' },
    { label: 'Ayuda', path: '/ayuda', icon: CircleHelp, keywords: 'ayuda cursos' },
  ],
  admin: [
    { label: 'Usuarios', path: '/admin', icon: Shield, keywords: 'administración crear invitación' },
    { label: 'Reportes', path: '/reportes', icon: BarChart3, keywords: 'participación rendimiento exportar csv pdf' },
    { label: 'Suscripción', path: '/suscripcion', icon: CreditCard, keywords: 'plan vigencia usuarios renovar' },
    { label: 'Calificaciones', path: '/calificaciones', icon: Award, keywords: 'estudiantes notas consulta' },
    { label: 'Calendario', path: '/calendario', icon: CalendarDays, keywords: 'agenda fechas' },
  ],
};

export function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const dialogRef = useRef(null);
  const returnFocusRef = useRef(null);

  const actions = [...COMMON, ...(BY_ROLE[user?.rol] || [])];
  const term = query.trim().toLowerCase();
  const filtered = actions.filter(action =>
    `${action.label} ${action.keywords}`.toLowerCase().includes(term)
  );

  useEffect(() => {
    if (!open) return undefined;
    returnFocusRef.current = document.activeElement;
    // oxlint-disable-next-line react(set-state-in-effect)
    setQuery('');
    // oxlint-disable-next-line react(set-state-in-effect)
    setActiveIndex(0);
    const focusFrame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      cancelAnimationFrame(focusFrame);
      if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus();
    };
  }, [open]);

  useEffect(() => {
    // oxlint-disable-next-line react(set-state-in-effect)
    setActiveIndex(index => Math.min(index, Math.max(0, filtered.length - 1)));
  }, [filtered.length]);

  useEffect(() => {
    if (!open) return undefined;

    const handleEscape = event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onClose();
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [open, onClose]);

  const choose = action => {
    onClose();
    navigate(action.path);
  };

  const handleKeyDown = event => {
    if (event.key === 'Tab') {
      const focusable = dialogRef.current?.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusable?.length) {
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex(index => filtered.length ? (index + 1) % filtered.length : 0);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex(index => filtered.length ? (index - 1 + filtered.length) % filtered.length : 0);
      return;
    }
    if (event.key === 'Enter' && filtered[activeIndex]) {
      event.preventDefault();
      choose(filtered[activeIndex]);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="command-backdrop"
          role="presentation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={event => event.target === event.currentTarget && onClose()}
        >
          <motion.div
            ref={dialogRef}
            className="command-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Paleta de comandos"
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            onKeyDown={handleKeyDown}
          >
            <div className="command-search">
              <Search size={18} aria-hidden="true" />
              <label htmlFor="command-query" className="sr-only">Buscar una acción</label>
              <input
                ref={inputRef}
                id="command-query"
                value={query}
                onChange={event => setQuery(event.target.value)}
                placeholder="Buscar una acción…"
                autoComplete="off"
              />
              <kbd>Esc</kbd>
            </div>
            <div role="listbox" aria-label="Acciones disponibles" className="command-list">
              {filtered.length === 0 ? (
                <p role="status" className="command-empty">No hay acciones que coincidan.</p>
              ) : filtered.map((action, index) => {
                const Icon = action.icon;
                return (
                  <button
                    key={`${action.path}-${action.label}`}
                    type="button"
                    role="option"
                    aria-selected={index === activeIndex}
                    className={`command-action${index === activeIndex ? ' active' : ''}`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => choose(action)}
                  >
                    <Icon size={18} aria-hidden="true" />
                    <span>{action.label}</span>
                    <kbd>Entrar</kbd>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
