import { Eye, Monitor, Captions, Zap, Mic, Save, CheckCircle, RotateCcw, Volume2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { AppLayout, announce } from '../components/AppLayout';
import { useAccessibility } from '../context/AccessibilityContext';
import { useSpeechNav } from '../context/SpeechNavContext';
import { useEffect, useState } from 'react';

const fadeUp  = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } };
const stagger = { show: { transition: { staggerChildren: 0.1 } } };

const CONTRAST_OPTS = [
  { value: 'normal', label: 'Normal' },
  { value: 'alto',   label: 'Alto' },
  { value: 'oscuro', label: 'Oscuro' },
  { value: 'alto-amarillo', label: 'Amarillo y negro' },
  { value: 'daltonismo', label: 'Distinguir estados' },
];

const FONT_FAMILY_LABELS = {
  interfaz: 'Predeterminada',
  sistema: 'Sistema',
  arial: 'Arial',
  verdana: 'Verdana',
};

const PRESETS = [
  {
    key: 'baja-vision',
    label: 'Baja visión',
    description: 'Aumenta texto, contraste y espaciado; resalta enlaces y activa la regla de lectura.',
    values: { fontSize: 175, contrast: 'alto', lineHeight: 1.8, letterSpacing: 0.04, wordSpacing: 0.08, cursorLarge: true, highlightLinks: true, readingRuler: true },
  },
  {
    key: 'ceguera',
    label: 'Ceguera / lector de pantalla',
    description: 'Reduce animaciones y elementos decorativos, resalta enlaces y evita reproducir audio automáticamente.',
    values: { fontSize: 100, contrast: 'normal', reduceMotion: true, voiceGuide: false, autoplay: false, distractionFree: true, cursorLarge: false, readingRuler: false, highlightLinks: true, subtitles: true },
  },
  {
    key: 'dislexia',
    label: 'Dislexia',
    description: 'Usa una tipografía alternativa, más interlineado y un ancho de lectura reducido.',
    values: { fontSize: 125, fontFamily: 'verdana', lineHeight: 1.9, letterSpacing: 0.06, wordSpacing: 0.12, paragraphSpacing: 2.5, lineWidth: 60 },
  },
  {
    key: 'visual',
    label: 'Visual',
    description: 'Amplía el texto, aumenta el contraste y mejora la distinción de enlaces.',
    values: { fontSize: 150, contrast: 'alto', lineHeight: 1.8, letterSpacing: 0.08, wordSpacing: 0.12, cursorLarge: true, highlightLinks: true },
  },
  {
    key: 'auditiva',
    label: 'Auditiva',
    description: 'Activa subtítulos y aumenta su tamaño para los contenidos que los ofrecen.',
    values: { subtitles: true, subtitlesSize: 125 },
  },
  {
    key: 'motora',
    label: 'Motora',
    description: 'Activa un cursor más grande y resalta enlaces para facilitar la interacción.',
    values: { cursorLarge: true, highlightLinks: true },
  },
  {
    key: 'cognitiva',
    label: 'Cognitiva',
    description: 'Aumenta el espacio de lectura, reduce distracciones y minimiza animaciones.',
    values: { lineHeight: 1.8, lineWidth: 60, distractionFree: true, reduceMotion: true },
  },
];

function Toggle({ id, label, desc, checked, onChange }) {
  return (
    <div className="toggle-row">
      <div className="toggle-info">
        <label htmlFor={id} className="toggle-label">{label}</label>
        {desc && <span className="toggle-desc">{desc}</span>}
      </div>
      <div className="toggle-ctrl">
        <label className="toggle">
          <input id={id} type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} role="switch" aria-checked={checked} />
          <span className="toggle-track" aria-hidden="true" />
        </label>
        <span className={`toggle-state${checked ? ' on' : ''}`} aria-live="polite">
          {checked ? 'Activado' : 'Desactivado'}
        </span>
      </div>
    </div>
  );
}

function LivePreview({ prefs }) {
  return (
    <div
      aria-label="Vista previa en vivo de tus preferencias"
      style={{
        background: 'var(--surface)',
        border: '2px solid var(--border)',
        borderRadius: 14, padding: 20,
        color: 'var(--text)',
        transition: 'all 0.3s',
      }}
    >
      <p style={{ fontWeight: 700, marginBottom: 8, fontSize: `${prefs.fontSize / 100}rem` }}>Vista previa en vivo</p>
      <p style={{ fontSize: `${(prefs.fontSize / 100) * 0.875}rem`, opacity: 0.8, marginBottom: 12, lineHeight: prefs.lineHeight, letterSpacing: `${prefs.letterSpacing}em`, wordSpacing: `${prefs.wordSpacing}em`, maxWidth: `${prefs.lineWidth}ch` }}>
        Así se verá el texto con tus preferencias actuales.
      </p>
      <div style={{ background: 'var(--lilac)', borderRadius: 10, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
        <CheckCircle size={16} color="var(--purple)" aria-hidden="true" />
        <span className="accessibility-preview-status" style={{ fontSize: `${(prefs.fontSize / 100) * 0.85}rem`, fontWeight: 600, color: 'var(--purple)' }}>
          Tamaño: {prefs.fontSize}% · Contraste: {prefs.contrast}
        </span>
      </div>
      {prefs.subtitles && (
        <div className="accessibility-subtitle-preview" style={{ marginTop: 12, background: '#1D1530', color: '#fff', borderRadius: 8, padding: '8px 12px', fontSize: `${(prefs.fontSize / 100) * 0.85}rem`, textAlign: 'center' }}>
          [Subtítulos activados] Ejemplo de subtítulo en pantalla
        </div>
      )}
    </div>
  );
}

export default function Accesibilidad() {
  const { prefs, update, reset, saveToCloud, cloudError } = useAccessibility();
  const { speak, getVoices, supported, setEnabled } = useSpeechNav();
  const [voices, setVoices] = useState([]);
  const [saved, setSaved] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState('');
  const [saveMessage, setSaveMessage] = useState('');
  const [presetMessage, setPresetMessage] = useState('');

  useEffect(() => {
    if (!supported) return undefined;
    const refreshVoices = () => setVoices(getVoices());
    refreshVoices();
    window.speechSynthesis?.addEventListener?.('voiceschanged', refreshVoices);
    return () => window.speechSynthesis?.removeEventListener?.('voiceschanged', refreshVoices);
  }, [supported, getVoices]);

  const updatePreference = (key, value) => {
    update(key, value);
    if (key === 'voiceGuide') setEnabled(Boolean(value));
    setSaved(false);
    setSaveMessage('');
  };

  const handleSave = async () => {
    const result = await saveToCloud();
    if (!result.ok) {
      setSaved(false);
      return;
    }
    setSaved(true);
    setSaveMessage(result.localOnly
      ? 'Preferencias guardadas en este dispositivo.'
      : 'Preferencias guardadas en tu cuenta.');
    announce(result.localOnly
      ? 'Preferencias guardadas en este dispositivo'
      : 'Preferencias de accesibilidad guardadas correctamente');
    window.setTimeout(() => setSaved(false), 3000);
  };

  const applyPreset = values => {
    Object.entries(values).forEach(([key, value]) => updatePreference(key, value));
  };

  const testVoiceGuide = () => {
    if (!prefs.voiceGuide) {
      setVoiceMessage('Activa la guía por voz para probarla.');
      return;
    }
    if (!('speechSynthesis' in window)) {
      setVoiceMessage('Tu navegador no admite síntesis de voz.');
      return;
    }
    const started = speak('La guía por voz lee indicaciones cuando tú lo solicitas. No reemplaza un lector de pantalla.');
    setVoiceMessage(started ? 'Reproduciendo una indicación de prueba.' : 'No se pudo iniciar la guía por voz.');
  };

  return (
    <AppLayout>
      <div style={{ maxWidth: 860, margin: '0 auto' }}>
        <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} style={{ marginBottom: 24 }}>
          <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.6875rem', fontWeight: 800, marginBottom: 6, outline: 'none' }}>
            Perfil de accesibilidad
          </h1>
          <p style={{ color: 'var(--text-sec)', fontSize: '0.9375rem' }}>
            Personaliza tu experiencia. Los cambios se aplican en toda la plataforma de inmediato.
          </p>
        </motion.div>

        <section className="card" aria-labelledby="voice-choice-title" style={{ marginBottom: 20 }}>
          <h2 id="voice-choice-title" style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 6 }}>
            ¿Cómo prefieres escuchar el sistema?
          </h2>
          <p style={{ color: 'var(--text-sec)', fontSize: '0.875rem', marginBottom: 14 }}>
            Si ya usas NVDA, JAWS, VoiceOver o TalkBack, mantén el asistente apagado para no oír dos voces.
          </p>
          <div className="accessibility-presets" role="group" aria-label="Preferencia de voz">
            <button type="button" className="btn btn-secondary" onClick={() => applyPreset({ voiceGuide: false, reduceMotion: true, distractionFree: true })}>
              Uso mi propio lector de pantalla
            </button>
            <button type="button" className="btn btn-primary" onClick={() => applyPreset({ voiceGuide: true, reduceMotion: true, distractionFree: true })}>
              Usar la voz de AccesoEdu
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => applyPreset({ voiceGuide: false })}>
              No necesito voz
            </button>
          </div>
        </section>

        <section className="card" aria-labelledby="presets-title" style={{ marginBottom: 20 }}>
          <h2 id="presets-title" style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 6 }}>Ajustes rápidos</h2>
          <p style={{ color: 'var(--text-sec)', fontSize: '0.875rem', marginBottom: 14 }}>
            Elige un punto de partida y ajusta cada opción cuando quieras. No guardamos información sobre diagnósticos.
          </p>
          <div className="accessibility-presets" role="group" aria-label="Ajustes rápidos por necesidad">
            {PRESETS.map(preset => (
              <button key={preset.key} className="btn btn-secondary accessibility-preset" aria-label={`${preset.label}: ${preset.description || 'Aplica un conjunto inicial de preferencias de accesibilidad.'}`} onClick={() => {
                applyPreset(preset.values);
                setPresetMessage(`${preset.label}: ${preset.description || 'Se aplicaron sus ajustes iniciales.'} Recuerda guardar para sincronizar con tu cuenta.`);
              }}>
                <span>{preset.label}</span>
                <small>{preset.description || 'Aplica un conjunto inicial de preferencias de accesibilidad.'}</small>
              </button>
            ))}
          </div>
          {presetMessage && <p className="accessibility-preset-status" role="status">{presetMessage}</p>}
        </section>

        <motion.div className="accessibility-page-grid" variants={stagger} initial="hidden" animate="show" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 20, alignItems: 'start' }}>
          {/* Columna izquierda */}
          <motion.div variants={fadeUp} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <section className="card" aria-labelledby="vision-title">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--lilac)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Eye size={18} color="var(--purple)" aria-hidden="true" />
                </div>
                <h2 id="vision-title" style={{ fontWeight: 700, fontSize: '1rem' }}>Visión</h2>
              </div>

              <div style={{ marginBottom: 24 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                  <label htmlFor="font-slider" style={{ fontWeight: 600, fontSize: '0.9375rem' }}>Tamaño de letra</label>
                  <span style={{ fontWeight: 800, color: 'var(--purple)' }} aria-live="polite">{prefs.fontSize}%</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-sec)' }}>100%</span>
                  <input
                    id="font-slider" type="range" className="slider"
                    min={100} max={200} step={25}
                    value={prefs.fontSize}
                    onChange={e => updatePreference('fontSize', Number(e.target.value))}
                    aria-valuemin={100} aria-valuemax={200}
                    aria-valuenow={prefs.fontSize}
                    aria-valuetext={`${prefs.fontSize}%`}
                  />
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-sec)' }}>200%</span>
                </div>
                <div className="accessibility-font-sizes" style={{ display: 'flex', gap: 6 }}>
                  {[100, 125, 150, 175, 200].map(v => (
                    <button
                      key={v}
                      onClick={() => updatePreference('fontSize', v)}
                      className={prefs.fontSize === v ? 'btn btn-primary' : 'btn btn-secondary'}
                      style={{ flex: '1 1 48px', padding: '6px 4px', fontSize: '0.72rem', whiteSpace: 'normal' }}
                      aria-pressed={prefs.fontSize === v}
                    >
                      {v}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="font-family">Familia tipográfica</label>
                <select
                  id="font-family"
                  className="form-input"
                  value={prefs.fontFamily}
                  onChange={e => updatePreference('fontFamily', e.target.value)}
                >
                  <option value="interfaz">Predeterminada</option>
                  <option value="sistema">Sistema</option>
                  <option value="arial">Arial</option>
                  <option value="verdana">Verdana</option>
                </select>
                <span className="toggle-desc">Usa fuentes del dispositivo cuando estén disponibles.</span>
              </div>

              <div className="accessibility-range-list">
                <div className="form-group">
                  <label htmlFor="line-height">Interlineado: {prefs.lineHeight.toFixed(1)}</label>
                  <input id="line-height" type="range" min="1.2" max="2.5" step="0.1" value={prefs.lineHeight} onChange={e => updatePreference('lineHeight', Number(e.target.value))} aria-valuetext={`${prefs.lineHeight.toFixed(1)} veces`} />
                </div>
                <div className="form-group">
                  <label htmlFor="letter-spacing">Espaciado entre letras: {prefs.letterSpacing.toFixed(2)} em</label>
                  <input id="letter-spacing" type="range" min="0" max="0.12" step="0.02" value={prefs.letterSpacing} onChange={e => updatePreference('letterSpacing', Number(e.target.value))} />
                </div>
                <div className="form-group">
                  <label htmlFor="word-spacing">Espaciado entre palabras: {prefs.wordSpacing.toFixed(2)} em</label>
                  <input id="word-spacing" type="range" min="0" max="0.16" step="0.02" value={prefs.wordSpacing} onChange={e => updatePreference('wordSpacing', Number(e.target.value))} />
                </div>
                <div className="form-group">
                  <label htmlFor="paragraph-spacing">Espaciado entre párrafos: {prefs.paragraphSpacing.toFixed(1)} em</label>
                  <input id="paragraph-spacing" type="range" min="0" max="3" step="0.25" value={prefs.paragraphSpacing} onChange={e => updatePreference('paragraphSpacing', Number(e.target.value))} />
                </div>
                <div className="form-group">
                  <label htmlFor="line-width">Ancho máximo de lectura: {prefs.lineWidth} caracteres</label>
                  <input id="line-width" type="range" min="45" max="100" step="5" value={prefs.lineWidth} onChange={e => updatePreference('lineWidth', Number(e.target.value))} />
                </div>
              </div>

              <div>
                <p style={{ fontWeight: 600, fontSize: '0.9375rem', marginBottom: 10 }}>Contraste</p>
                <div className="contrast-options" role="group" aria-label="Opciones de contraste">
                  {CONTRAST_OPTS.map(({ value, label }) => (
                    <button
                      key={value}
                      onClick={() => updatePreference('contrast', value)}
                      className={prefs.contrast === value ? 'btn btn-primary' : 'btn btn-secondary'}
                      style={{ flex: '1 1 110px', padding: '10px 8px', fontSize: '0.875rem', whiteSpace: 'normal' }}
                      aria-pressed={prefs.contrast === value}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className="card" aria-labelledby="options-title">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: '#E0F4F4', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Monitor size={18} color="var(--teal)" aria-hidden="true" />
                </div>
                <h2 id="options-title" style={{ fontWeight: 700, fontSize: '1rem' }}>Opciones de visualización</h2>
              </div>
              <Toggle id="subtitles"     label="Subtítulos predeterminados" desc="Activa los subtítulos cuando el contenido los ofrece" checked={prefs.subtitles} onChange={v => updatePreference('subtitles', v)} />
              <Toggle id="reduce-motion" label="Reducir animaciones"       desc="Minimiza movimientos y transiciones"             checked={prefs.reduceMotion} onChange={v => updatePreference('reduceMotion', v)} />
              <Toggle id="voice-guide" label="Asistente de voz de AccesoEdu" desc="Complemento opcional que no reemplaza NVDA, JAWS, VoiceOver ni TalkBack." checked={prefs.voiceGuide} onChange={v => { updatePreference('voiceGuide', v); setVoiceMessage(''); }} />
              <Toggle id="large-cursor" label="Cursor grande" desc="Aumenta el tamaño del cursor en la plataforma" checked={prefs.cursorLarge} onChange={v => updatePreference('cursorLarge', v)} />
              <Toggle id="highlight-links" label="Resaltar enlaces" desc="Subraya enlaces y aumenta su contraste" checked={prefs.highlightLinks} onChange={v => updatePreference('highlightLinks', v)} />
              <Toggle id="reading-ruler" label="Regla de lectura" desc="Añade una franja suave en la zona central de la pantalla como guía" checked={prefs.readingRuler} onChange={v => updatePreference('readingRuler', v)} />
              <Toggle id="distraction-free" label="Modo sin distracciones" desc="Reduce elementos decorativos y limita el ancho de lectura" checked={prefs.distractionFree} onChange={v => updatePreference('distractionFree', v)} />
              <div className="form-group" style={{ marginTop: 16 }}>
                <label htmlFor="subtitle-size">Tamaño de subtítulos: {prefs.subtitlesSize}%</label>
                <input id="subtitle-size" type="range" min="75" max="200" step="25" value={prefs.subtitlesSize} onChange={e => updatePreference('subtitlesSize', Number(e.target.value))} />
              </div>
              <div className="form-group">
                <label htmlFor="voice-speed">Velocidad de voz</label>
                <select id="voice-speed" className="form-input" value={prefs.voiceSpeed} onChange={e => updatePreference('voiceSpeed', Number(e.target.value))}>
                  {[0.75, 1, 1.25, 1.5].map(rate => <option key={rate} value={rate}>{rate}×</option>)}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="voice-name">Voz disponible</label>
                <select id="voice-name" className="form-input" value={prefs.voiceName || ''} onChange={e => updatePreference('voiceName', e.target.value)}>
                  <option value="">Elegir automáticamente (español)</option>
                  {voices.map(voice => <option key={voice.name} value={voice.name}>{voice.name} · {voice.lang}{voice.localService ? ' · local' : ''}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="voice-volume">Volumen: {Math.round((prefs.voiceVolume ?? 1) * 100)}%</label>
                <input id="voice-volume" type="range" min="0.2" max="1" step="0.1" value={prefs.voiceVolume ?? 1} onChange={e => updatePreference('voiceVolume', Number(e.target.value))} />
              </div>
              <Toggle id="voice-local" label="Preferir voces locales" desc="Evita voces en línea cuando el navegador ofrece alternativas locales." checked={prefs.voiceLocalOnly ?? false} onChange={v => updatePreference('voiceLocalOnly', v)} />
              {!supported && <p role="status">Este navegador no admite la síntesis de voz; la interfaz sigue disponible con teclado.</p>}
              {supported && voices.length === 0 && <p role="status">No hay voces disponibles. Instala una voz en español en el sistema y vuelve a esta página.</p>}
              <p className="toggle-desc">Privacidad: algunas voces de navegador pueden enviar el texto a un servicio en línea. No se leerán contraseñas ni datos sensibles.</p>
              <div className="form-group">
                <label htmlFor="audio-speed">Velocidad de audio</label>
                <select id="audio-speed" className="form-input" value={prefs.audioSpeed} onChange={e => updatePreference('audioSpeed', Number(e.target.value))}>
                  {[0.75, 1, 1.25, 1.5, 2].map(rate => <option key={rate} value={rate}>{rate}×</option>)}
                </select>
              </div>
              <button type="button" className="btn btn-secondary" onClick={testVoiceGuide} disabled={!prefs.voiceGuide}>
                <Volume2 size={16} aria-hidden="true" /> Probar guía por voz
              </button>
              {voiceMessage && <p role="status" aria-live="polite" style={{ marginTop: 8, fontSize: '0.8rem', color: 'var(--text-sec)' }}>{voiceMessage}</p>}
            </section>
          </motion.div>

          {/* Columna derecha */}
          <motion.div variants={fadeUp} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <section className="card" aria-labelledby="preview-title">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--warn-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Eye size={18} color="var(--warn)" aria-hidden="true" />
                </div>
                <h2 id="preview-title" style={{ fontWeight: 700, fontSize: '1rem' }}>Vista previa en vivo</h2>
              </div>
              <LivePreview prefs={prefs} />
            </section>

            <section className="card" aria-labelledby="summary-title">
              <h2 id="summary-title" style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 14 }}>Preferencias activas</h2>
              <ul className="accessibility-summary-list" style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  { icon: Eye,      label: 'Tamaño de fuente',    val: `${prefs.fontSize}%`,                                                   active: prefs.fontSize !== 100 },
                  { icon: Eye,      label: 'Tipografía',           val: FONT_FAMILY_LABELS[prefs.fontFamily], active: prefs.fontFamily !== 'interfaz' },
                  { icon: Monitor,  label: 'Contraste',           val: prefs.contrast.charAt(0).toUpperCase() + prefs.contrast.slice(1),        active: prefs.contrast !== 'normal' },
                  { icon: Captions, label: 'Subtítulos',          val: prefs.subtitles    ? 'Activado' : 'Desactivado', active: prefs.subtitles },
                  { icon: Zap,      label: 'Reducir animaciones', val: prefs.reduceMotion ? 'Activado' : 'Desactivado', active: prefs.reduceMotion },
                  { icon: Mic,      label: 'Guía por voz',        val: prefs.voiceGuide ? 'Activada' : 'Desactivada', active: prefs.voiceGuide },
                  { icon: Eye,      label: 'Cursor grande',       val: prefs.cursorLarge ? 'Activado' : 'Desactivado', active: prefs.cursorLarge },
                  { icon: Eye,      label: 'Resaltar enlaces',     val: prefs.highlightLinks ? 'Activado' : 'Desactivado', active: prefs.highlightLinks },
                ].map(({ icon: Icon, label, val, active }) => (
                  <li key={label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Icon size={15} color="var(--text-sec)" aria-hidden="true" />
                      <span style={{ fontSize: '0.875rem', color: 'var(--text-sec)' }}>{label}</span>
                    </div>
                    <span className={`chip ${active ? 'chip-purple' : 'chip-neutral'}`}>{val}</span>
                  </li>
                ))}
              </ul>
            </section>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button className="btn btn-primary" onClick={handleSave} style={{ width: '100%', padding: '14px' }}>
                {saved
                  ? <><CheckCircle size={18} aria-hidden="true" /> ¡Preferencias guardadas!</>
                  : <><Save size={18} aria-hidden="true" /> Guardar preferencias</>
                }
              </button>
              <button type="button" className="btn btn-secondary" onClick={async () => {
                const defaults = reset();
                setSaved(false);
                setSaveMessage('');
                setPresetMessage('');
                const result = await saveToCloud(defaults);
                const status = result.ok
                  ? `Valores predeterminados restablecidos${result.localOnly ? ' en este dispositivo.' : ' en tu cuenta.'}`
                  : 'Valores predeterminados aplicados en este dispositivo; no se sincronizaron.';
                setSaved(true);
                setSaveMessage(status);
                announce(status);
                window.setTimeout(() => setSaved(false), 3000);
              }}>
                <RotateCcw size={16} aria-hidden="true" /> Restablecer todo a valores predeterminados
              </button>
            </div>
            {cloudError && <p role="alert" className="alert alert-error">{cloudError}</p>}
            {saved && (
              <motion.p
                role="status" aria-live="polite"
                initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                style={{ textAlign: 'center', fontSize: '0.8rem', color: 'var(--success)', fontWeight: 600 }}
              >
                ✓ {saveMessage}
              </motion.p>
            )}
          </motion.div>
        </motion.div>
      </div>
    </AppLayout>
  );
}
