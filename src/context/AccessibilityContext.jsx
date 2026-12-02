/* oxlint-disable react(only-export-components) */
import { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { isSupabaseEnabled } from '../lib/backendMode';
import { useAuth } from './AuthContext';

const AccessibilityContext = createContext(null);

const FONT_FAMILIES = Object.freeze({
  interfaz: "'Plus Jakarta Sans', sans-serif",
  sistema: "system-ui, -apple-system, 'Segoe UI', sans-serif",
  arial: 'Arial, Helvetica, sans-serif',
  verdana: 'Verdana, Geneva, sans-serif',
});

const DEFAULTS = Object.freeze({
  fontSize: 100,
  fontFamily: 'interfaz',
  contrast: 'normal',
  lineHeight: 1.5,
  letterSpacing: 0,
  wordSpacing: 0,
  paragraphSpacing: 2,
  lineWidth: 72,
  subtitles: true,
  subtitlesSize: 100,
  reduceMotion: false,
  voiceGuide: false,
  cursorLarge: false,
  highlightLinks: false,
  readingRuler: false,
  distractionFree: false,
  audioSpeed: 1,
  voiceSpeed: 1,
  autoplay: false,
});

const getStorageKey = userId => `accesoedu_prefs:${userId || 'guest'}`;
const preferenceCache = new Map();

function normalizePrefs(value = {}) {
  const legacyVoiceGuide = value.voiceGuide ?? value.screenReader;
  return {
    ...DEFAULTS,
    ...value,
    fontFamily: Object.prototype.hasOwnProperty.call(FONT_FAMILIES, value.fontFamily)
      ? value.fontFamily
      : DEFAULTS.fontFamily,
    voiceGuide: Boolean(legacyVoiceGuide ?? DEFAULTS.voiceGuide),
  };
}

function readLocalPrefs(key) {
  if (preferenceCache.has(key)) return preferenceCache.get(key);
  try {
    const saved = localStorage.getItem(key);
    const prefs = normalizePrefs(saved ? JSON.parse(saved) : {});
    preferenceCache.set(key, prefs);
    return prefs;
  } catch (error) {
    console.warn('No se pudieron leer las preferencias locales de accesibilidad.', error);
    preferenceCache.set(key, DEFAULTS);
    return DEFAULTS;
  }
}

function fromDatabase(data) {
  return normalizePrefs({
    fontSize: data.tamano_fuente_pct,
    fontFamily: data.familia_tipografica ?? DEFAULTS.fontFamily,
    contrast: data.contraste,
    lineHeight: Number(data.interlineado ?? DEFAULTS.lineHeight),
    letterSpacing: Number(data.espaciado_letras ?? DEFAULTS.letterSpacing),
    wordSpacing: Number(data.espaciado_palabras ?? DEFAULTS.wordSpacing),
    paragraphSpacing: Number(data.espaciado_parrafos ?? DEFAULTS.paragraphSpacing),
    lineWidth: data.ancho_linea_em ?? DEFAULTS.lineWidth,
    subtitles: data.subtitulos,
    subtitlesSize: data.subtitulos_tamano_pct ?? DEFAULTS.subtitlesSize,
    reduceMotion: data.reducir_animaciones,
    voiceGuide: data.guia_voz ?? data.lector_pantalla,
    cursorLarge: data.cursor_grande ?? DEFAULTS.cursorLarge,
    highlightLinks: data.resaltar_enlaces ?? DEFAULTS.highlightLinks,
    readingRuler: data.regla_lectura ?? DEFAULTS.readingRuler,
    distractionFree: data.lectura_sin_distracciones ?? DEFAULTS.distractionFree,
    audioSpeed: Number(data.velocidad_audio ?? DEFAULTS.audioSpeed),
    voiceSpeed: Number(data.velocidad_voz ?? DEFAULTS.voiceSpeed),
    autoplay: data.reproduccion_automatica ?? DEFAULTS.autoplay,
  });
}

export function AccessibilityProvider({ children }) {
  const { user } = useAuth();
  const [prefsByUser, setPrefsByUser] = useState({});
  const [cloudError, setCloudError] = useState('');
  const storageKey = getStorageKey(user?.id);
  const prefs = prefsByUser[storageKey] || readLocalPrefs(storageKey);

  useEffect(() => {
    let active = true;
    const userId = user?.id;
    const key = getStorageKey(userId);

    if (!userId || !isSupabaseEnabled()) return () => { active = false; };

    supabase
      .from('preferencias_accesibilidad')
      .select('*')
      .eq('usuario_id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setCloudError('No se pudieron cargar las preferencias guardadas en la nube.');
          console.error('Error al cargar preferencias de accesibilidad.', error);
          return;
        }
        if (!data) return;
        const cloudPrefs = fromDatabase(data);
        preferenceCache.set(key, cloudPrefs);
        setPrefsByUser(previous => ({ ...previous, [key]: cloudPrefs }));
      });

    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    preferenceCache.set(storageKey, prefs);
    try {
      localStorage.setItem(storageKey, JSON.stringify(prefs));
    } catch (error) {
      console.warn('No se pudieron guardar localmente las preferencias de accesibilidad.', error);
    }

    const root = document.documentElement;
    root.style.setProperty('--scale', (prefs.fontSize / 100).toFixed(3));
    root.style.setProperty('--user-font-family', FONT_FAMILIES[prefs.fontFamily]);
    root.style.setProperty('--user-line-height', String(prefs.lineHeight));
    root.style.setProperty('--user-letter-spacing', `${prefs.letterSpacing}em`);
    root.style.setProperty('--user-word-spacing', `${prefs.wordSpacing}em`);
    root.style.setProperty('--user-paragraph-spacing', `${prefs.paragraphSpacing}em`);
    root.style.setProperty('--user-line-width', `${prefs.lineWidth}ch`);
    root.style.setProperty('--subtitle-scale', (prefs.subtitlesSize / 100).toFixed(2));

    const body = document.body;
    body.classList.remove('contrast-alto', 'contrast-oscuro', 'contrast-alto-amarillo', 'contrast-daltonismo');
    if (prefs.contrast === 'alto') body.classList.add('contrast-alto');
    if (prefs.contrast === 'oscuro') body.classList.add('contrast-oscuro');
    if (prefs.contrast === 'alto-amarillo') body.classList.add('contrast-alto-amarillo');
    if (prefs.contrast === 'daltonismo') body.classList.add('contrast-daltonismo');
    body.classList.toggle('reduce-motion', prefs.reduceMotion);
    body.classList.toggle('large-cursor', prefs.cursorLarge);
    body.classList.toggle('highlight-links', prefs.highlightLinks);
    body.classList.toggle('reading-ruler', prefs.readingRuler);
    body.classList.toggle('distraction-free', prefs.distractionFree);
    window.dispatchEvent(new Event('accesoedu_prefs_changed'));
  }, [prefs, storageKey]);

  const update = (key, value) => {
    setCloudError('');
    setPrefsByUser(previous => ({
      ...previous,
      [storageKey]: normalizePrefs({ ...(previous[storageKey] || prefs), [key]: value }),
    }));
  };

  const reset = () => {
    setCloudError('');
    setPrefsByUser(previous => ({ ...previous, [storageKey]: { ...DEFAULTS } }));
  };

  const saveToCloud = async () => {
    if (!user?.id || !isSupabaseEnabled()) {
      setCloudError('');
      return { ok: true, localOnly: true };
    }

    const { error } = await supabase.from('preferencias_accesibilidad').upsert({
      usuario_id: user.id,
      tamano_fuente_pct: prefs.fontSize,
      familia_tipografica: prefs.fontFamily,
      contraste: prefs.contrast,
      interlineado: prefs.lineHeight,
      espaciado_letras: prefs.letterSpacing,
      espaciado_palabras: prefs.wordSpacing,
      espaciado_parrafos: prefs.paragraphSpacing,
      ancho_linea_em: prefs.lineWidth,
      subtitulos: prefs.subtitles,
      subtitulos_tamano_pct: prefs.subtitlesSize,
      reducir_animaciones: prefs.reduceMotion,
      guia_voz: prefs.voiceGuide,
      lector_pantalla: prefs.voiceGuide,
      cursor_grande: prefs.cursorLarge,
      resaltar_enlaces: prefs.highlightLinks,
      regla_lectura: prefs.readingRuler,
      lectura_sin_distracciones: prefs.distractionFree,
      velocidad_audio: prefs.audioSpeed,
      velocidad_voz: prefs.voiceSpeed,
      reproduccion_automatica: prefs.autoplay,
      actualizado_en: new Date().toISOString(),
    }, { onConflict: 'usuario_id' });

    if (error) {
      setCloudError('No se pudieron guardar las preferencias en la nube. Tus cambios siguen en este dispositivo.');
      console.error('Error al guardar preferencias de accesibilidad.', error);
      return { ok: false, error: error.message };
    }

    setCloudError('');
    return { ok: true };
  };

  return (
    <AccessibilityContext.Provider value={{ prefs, update, reset, saveToCloud, cloudError }}>
      {children}
    </AccessibilityContext.Provider>
  );
}

export const useAccessibility = () => useContext(AccessibilityContext);
