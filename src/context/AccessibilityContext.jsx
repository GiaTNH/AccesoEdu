import { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

const AccessibilityContext = createContext(null);

const DEFAULTS = { fontSize: 100, contrast: 'normal', subtitles: false, reduceMotion: false, screenReader: false };

const isConfigured = () => {
  const url = import.meta.env.VITE_SUPABASE_URL;
  return url && url !== 'https://TU_PROYECTO.supabase.co' && !url.includes('placeholder');
};

export function AccessibilityProvider({ children }) {
  const { user } = useAuth();
  const [prefs, setPrefs] = useState(() => {
    try {
      const s = localStorage.getItem('accesoedu_prefs');
      return s ? { ...DEFAULTS, ...JSON.parse(s) } : DEFAULTS;
    } catch { return DEFAULTS; }
  });

  // Cargar desde Supabase cuando hay usuario
  useEffect(() => {
    if (!user?.id || !isConfigured()) return;
    supabase
      .from('preferencias_accesibilidad')
      .select('*')
      .eq('usuario_id', user.id)
      .single()
      .then(({ data }) => {
        if (data) {
          const loaded = {
            fontSize:     data.tamano_fuente_pct,
            contrast:     data.contraste,
            subtitles:    data.subtitulos,
            reduceMotion: data.reducir_animaciones,
            screenReader: data.lector_pantalla,
          };
          setPrefs(loaded);
          localStorage.setItem('accesoedu_prefs', JSON.stringify(loaded));
        }
      });
  }, [user?.id]);

  // Aplicar al DOM
  useEffect(() => {
    localStorage.setItem('accesoedu_prefs', JSON.stringify(prefs));
    document.documentElement.style.setProperty('--scale', (prefs.fontSize / 100).toFixed(3));
    document.body.classList.remove('contrast-alto', 'contrast-oscuro');
    if (prefs.contrast === 'alto')   document.body.classList.add('contrast-alto');
    if (prefs.contrast === 'oscuro') document.body.classList.add('contrast-oscuro');
    document.body.classList.toggle('reduce-motion', prefs.reduceMotion);
    window.dispatchEvent(new Event('accesoedu_prefs_changed'));
  }, [prefs]);

  const update = (key, value) => setPrefs(p => ({ ...p, [key]: value }));

  const saveToCloud = async () => {
    if (!user?.id || !isConfigured()) return { ok: true };
    const { error } = await supabase.from('preferencias_accesibilidad').upsert({
      usuario_id:          user.id,
      tamano_fuente_pct:   prefs.fontSize,
      contraste:           prefs.contrast,
      subtitulos:          prefs.subtitles,
      reducir_animaciones: prefs.reduceMotion,
      lector_pantalla:     prefs.screenReader,
      actualizado_en:      new Date().toISOString(),
    }, { onConflict: 'usuario_id' });
    return { ok: !error, error: error?.message };
  };

  return (
    <AccessibilityContext.Provider value={{ prefs, update, saveToCloud }}>
      {children}
    </AccessibilityContext.Provider>
  );
}

export const useAccessibility = () => useContext(AccessibilityContext);
