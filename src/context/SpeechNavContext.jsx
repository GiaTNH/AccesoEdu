import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';

const SpeechNavContext = createContext(null);

// Textos que se leen al enfocar elementos interactivos
function getLabel(el) {
  if (!el) return '';
  // aria-label explícito
  if (el.getAttribute('aria-label')) return el.getAttribute('aria-label');
  // aria-labelledby
  const lby = el.getAttribute('aria-labelledby');
  if (lby) {
    const ref = document.getElementById(lby);
    if (ref) return ref.textContent.trim();
  }
  // label asociado (for=id)
  if (el.id) {
    const lbl = document.querySelector(`label[for="${el.id}"]`);
    if (lbl) return lbl.textContent.trim();
  }
  // placeholder
  if (el.placeholder) return el.placeholder;
  // textContent del botón/enlace
  const txt = el.textContent?.trim();
  if (txt) return txt;
  // alt de imagen
  if (el.tagName === 'IMG') return el.alt || 'imagen';
  return '';
}

function getRoleDesc(el) {
  const tag = el.tagName.toLowerCase();
  const role = el.getAttribute('role') || '';
  const type = el.type || '';

  if (role === 'tab') return 'pestaña';
  if (role === 'radio') return `opción${el.getAttribute('aria-checked') === 'true' ? ', seleccionada' : ''}`;
  if (role === 'switch' || type === 'checkbox') return `interruptor, ${el.checked ? 'activado' : 'desactivado'}`;
  if (tag === 'button' || role === 'button') {
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') return 'botón, deshabilitado';
    return 'botón';
  }
  if (tag === 'a') return 'enlace';
  if (tag === 'input') {
    if (type === 'range') return `control deslizante, valor ${el.value}`;
    if (type === 'search') return 'campo de búsqueda';
    if (type === 'email') return 'campo de correo electrónico';
    if (type === 'password') return 'campo de contraseña';
    return 'campo de texto';
  }
  if (tag === 'select') return 'lista desplegable';
  if (tag === 'textarea') return 'área de texto';
  return '';
}

function getAriaState(el) {
  const parts = [];
  if (el.getAttribute('aria-expanded') === 'true') parts.push('expandido');
  if (el.getAttribute('aria-expanded') === 'false') parts.push('contraído');
  if (el.getAttribute('aria-pressed') === 'true') parts.push('presionado');
  if (el.getAttribute('aria-current') === 'page') parts.push('página actual');
  if (el.getAttribute('aria-required') === 'true') parts.push('requerido');
  return parts.join(', ');
}

export function SpeechNavProvider({ children }) {
  const [enabled, setEnabled] = useState(() => {
    try { return JSON.parse(localStorage.getItem('accesoedu_prefs') || '{}').screenReader === true; } catch { return false; }
  });
  const synthRef = useRef(window.speechSynthesis);
  const lastEl = useRef(null);

  const speak = useCallback((text, interrupt = true) => {
    if (!enabled || !text) return;
    const synth = synthRef.current;
    if (interrupt) synth.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = 'es-ES';
    utt.rate = 1.1;
    utt.volume = 1;
    // Preferir voz en español si está disponible
    const voices = synth.getVoices();
    const esVoice = voices.find(v => v.lang.startsWith('es'));
    if (esVoice) utt.voice = esVoice;
    synth.speak(utt);
  }, [enabled]);

  // Escuchar foco en cualquier elemento interactivo
  useEffect(() => {
    if (!enabled) return;
    const handler = (e) => {
      const el = e.target;
      if (el === lastEl.current) return;
      lastEl.current = el;
      const tag = el.tagName?.toLowerCase();
      const interactive = ['button', 'a', 'input', 'select', 'textarea'].includes(tag)
        || el.getAttribute('role') === 'button'
        || el.getAttribute('role') === 'tab'
        || el.getAttribute('role') === 'radio'
        || el.getAttribute('tabindex') !== null;
      if (!interactive) return;

      const label = getLabel(el);
      const roleDesc = getRoleDesc(el);
      const state = getAriaState(el);
      const parts = [label, roleDesc, state].filter(Boolean);
      speak(parts.join(', '));
    };
    document.addEventListener('focusin', handler);
    return () => document.removeEventListener('focusin', handler);
  }, [enabled, speak]);

  // Escuchar cambios de valor en inputs/selects/sliders
  useEffect(() => {
    if (!enabled) return;
    const handler = (e) => {
      const el = e.target;
      const tag = el.tagName?.toLowerCase();
      if (tag === 'input' && el.type === 'range') {
        speak(`${el.value}`);
      } else if (tag === 'select') {
        speak(`${el.options[el.selectedIndex]?.text}`);
      } else if (tag === 'input' && el.type === 'checkbox') {
        speak(el.checked ? 'activado' : 'desactivado');
      }
    };
    document.addEventListener('input', handler);
    return () => document.removeEventListener('input', handler);
  }, [enabled, speak]);

  // Escuchar teclas para anunciar lo que se presiona en contexto de navegación
  useEffect(() => {
    if (!enabled) return;
    const handler = (e) => {
      const el = document.activeElement;
      if (!el) return;
      // Anunciar Enter/Space en botones
      if ((e.key === 'Enter' || e.key === ' ') && (el.tagName === 'BUTTON' || el.getAttribute('role') === 'button')) {
        const label = getLabel(el);
        if (label) speak(`Activando: ${label}`);
      }
      // Anunciar Escape
      if (e.key === 'Escape') speak('Cancelado');
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [enabled, speak]);

  // Sincronizar con cambios en preferencias de accesibilidad
  useEffect(() => {
    const handler = () => {
      try {
        const prefs = JSON.parse(localStorage.getItem('accesoedu_prefs') || '{}');
        setEnabled(!!prefs.screenReader);
      } catch {}
    };
    window.addEventListener('storage', handler);
    // También escuchar cambios en la misma pestaña via evento custom
    window.addEventListener('accesoedu_prefs_changed', handler);
    return () => {
      window.removeEventListener('storage', handler);
      window.removeEventListener('accesoedu_prefs_changed', handler);
    };
  }, []);

  return (
    <SpeechNavContext.Provider value={{ enabled, setEnabled, speak }}>
      {children}
    </SpeechNavContext.Provider>
  );
}

export const useSpeechNav = () => useContext(SpeechNavContext);
