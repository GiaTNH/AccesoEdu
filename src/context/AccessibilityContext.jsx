/* oxlint-disable react/only-export-components */
import { createContext, useContext, useState, useEffect, useLayoutEffect } from 'react';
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
  voiceName: '',
  voicePitch: 1,
  voiceVolume: 1,
  voiceLocalOnly: false,
  voiceMode: 'navigation',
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
    voiceName: data.voz_nombre ?? DEFAULTS.voiceName,
    voicePitch: Number(data.voz_tono ?? DEFAULTS.voicePitch),
    voiceVolume: Number(data.voz_volumen ?? DEFAULTS.voiceVolume),
    voiceMode: data.voz_modo ?? DEFAULTS.voiceMode,
    voiceLocalOnly: data.voz_local ?? DEFAULTS.voiceLocalOnly,
    autoplay: data.reproduccion_automatica ?? DEFAULTS.autoplay,
  });
}

export function AccessibilityProvider({ children }) {
  const { user } = useAuth();
  const [prefsByUser, setPrefsByUser] = useState({});
  const [cloudError, setCloudError] = useState('');
  const [loadState, setLoadState] = useState({ userId: null, attempt: -1, error: '' });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const storageKey = getStorageKey(user?.id);
  const prefs = prefsByUser[storageKey] || readLocalPrefs(storageKey);
  const loading = Boolean(user?.id && isSupabaseEnabled()
    && (loadState.userId !== user.id || loadState.attempt !== loadAttempt));
  const loadError = user?.id === loadState.userId && loadAttempt === loadState.attempt
    ? loadState.error
    : '';

  useEffect(() => {
    let active = true;
    const userId = user?.id;
    const key = getStorageKey(userId);

    if (!userId || !isSupabaseEnabled()) {
      return () => { active = false; };
    }

    let errorMessage = '';

    void supabase
      .from('preferencias_accesibilidad')
      .select('*')
      .eq('usuario_id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          errorMessage = 'No se pudieron cargar tus preferencias de accesibilidad. Comprueba tu conexión e inténtalo de nuevo.';
          console.error('Error al cargar preferencias de accesibilidad.', error);
          return;
        }
        if (!data) {
          errorMessage = 'No se encontraron tus preferencias de accesibilidad en la nube. Contacta a Dirección para que revise tu cuenta.';
          return;
        }
        const cloudPrefs = fromDatabase(data);
        preferenceCache.set(key, cloudPrefs);
        setPrefsByUser(previous => ({ ...previous, [key]: cloudPrefs }));
      })
      .catch(error => {
        if (!active) return;
        errorMessage = 'No se pudieron cargar tus preferencias de accesibilidad. Comprueba tu conexión e inténtalo de nuevo.';
        console.error('Error al cargar preferencias de accesibilidad.', error);
      })
      .finally(() => {
        if (active) setLoadState({ userId, attempt: loadAttempt, error: errorMessage });
      });

    return () => { active = false; };
  }, [user?.id, loadAttempt]);

  useLayoutEffect(() => {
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
    body.classList.remove('role-estudiante', 'role-docente', 'role-admin');
    if (user?.rol) body.classList.add(`role-${user.rol}`);
    window.dispatchEvent(new Event('accesoedu_prefs_changed'));
  }, [prefs, storageKey, user?.rol]);

  const update = (key, value) => {
    setCloudError('');
    setPrefsByUser(previous => ({
      ...previous,
      [storageKey]: normalizePrefs({ ...(previous[storageKey] || prefs), [key]: value }),
    }));
  };

  const reset = () => {
    setCloudError('');
    const defaultPrefs = { ...DEFAULTS };
    setPrefsByUser(previous => ({ ...previous, [storageKey]: defaultPrefs }));
    return defaultPrefs;
  };

  const retryLoad = () => {
    setLoadAttempt(attempt => attempt + 1);
  };

  const saveToCloud = async (nextPrefs = prefs) => {
    if (!user?.id || !isSupabaseEnabled()) {
      setCloudError('');
      return { ok: true, localOnly: true };
    }

    const { error } = await supabase.from('preferencias_accesibilidad').upsert({
      usuario_id: user.id,
      tamano_fuente_pct: nextPrefs.fontSize,
      familia_tipografica: nextPrefs.fontFamily,
      contraste: nextPrefs.contrast,
      interlineado: nextPrefs.lineHeight,
      espaciado_letras: nextPrefs.letterSpacing,
      espaciado_palabras: nextPrefs.wordSpacing,
      espaciado_parrafos: nextPrefs.paragraphSpacing,
      ancho_linea_em: nextPrefs.lineWidth,
      subtitulos: nextPrefs.subtitles,
      subtitulos_tamano_pct: nextPrefs.subtitlesSize,
      reducir_animaciones: nextPrefs.reduceMotion,
      guia_voz: nextPrefs.voiceGuide,
      lector_pantalla: nextPrefs.voiceGuide,
      cursor_grande: nextPrefs.cursorLarge,
      resaltar_enlaces: nextPrefs.highlightLinks,
      regla_lectura: nextPrefs.readingRuler,
      lectura_sin_distracciones: nextPrefs.distractionFree,
      velocidad_audio: nextPrefs.audioSpeed,
      velocidad_voz: nextPrefs.voiceSpeed,
      voz_nombre: nextPrefs.voiceName,
      voz_tono: nextPrefs.voicePitch,
      voz_volumen: nextPrefs.voiceVolume,
      voz_modo: nextPrefs.voiceMode,
      voz_local: nextPrefs.voiceLocalOnly,
      reproduccion_automatica: nextPrefs.autoplay,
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
    <AccessibilityContext.Provider value={{ prefs, update, reset, saveToCloud, cloudError, loading, loadError, retryLoad }}>
      {children}
    </AccessibilityContext.Provider>
  );
}

export const useAccessibility = () => useContext(AccessibilityContext);
