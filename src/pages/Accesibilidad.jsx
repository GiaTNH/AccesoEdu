import { Eye, Monitor, Captions, Zap, Mic, Save, CheckCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import { AppLayout, announce } from '../components/AppLayout';
import { useAccessibility } from '../context/AccessibilityContext';
import { useState } from 'react';

const fadeUp  = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } };
const stagger = { show: { transition: { staggerChildren: 0.1 } } };

const CONTRAST_OPTS = [
  { value: 'normal', label: 'Normal' },
  { value: 'alto',   label: 'Alto' },
  { value: 'oscuro', label: 'Oscuro' },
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
  const hc = prefs.contrast !== 'normal';
  const dark = prefs.contrast === 'oscuro';
  return (
    <div
      aria-label="Vista previa en vivo de tus preferencias"
      style={{
        background: dark ? '#0f0f14' : hc ? '#111' : '#fff',
        border: `2px solid ${hc ? 'var(--purple)' : 'var(--border)'}`,
        borderRadius: 14, padding: 20,
        color: hc ? '#fff' : 'var(--text)',
        transition: 'all 0.3s',
      }}
    >
      <p style={{ fontWeight: 700, marginBottom: 8, fontSize: `${prefs.fontSize / 100}rem` }}>Vista previa en vivo</p>
      <p style={{ fontSize: `${(prefs.fontSize / 100) * 0.875}rem`, opacity: 0.8, marginBottom: 12 }}>
        Así se verá el texto con tus preferencias actuales.
      </p>
      <div style={{ background: hc ? 'rgba(255,255,255,0.1)' : 'var(--lilac)', borderRadius: 10, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
        <CheckCircle size={16} color={hc ? '#c4b5fd' : 'var(--purple)'} aria-hidden="true" />
        <span style={{ fontSize: `${(prefs.fontSize / 100) * 0.85}rem`, fontWeight: 600, color: hc ? '#c4b5fd' : 'var(--purple)' }}>
          Tamaño: {prefs.fontSize}% · Contraste: {prefs.contrast}
        </span>
      </div>
      {prefs.subtitles && (
        <div style={{ marginTop: 12, background: '#1D1530', color: '#fff', borderRadius: 8, padding: '8px 12px', fontSize: `${(prefs.fontSize / 100) * 0.85}rem`, textAlign: 'center' }}>
          [Subtítulos activados] Ejemplo de subtítulo en pantalla
        </div>
      )}
    </div>
  );
}

export default function Accesibilidad() {
  const { prefs, update, saveToCloud } = useAccessibility();
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    await saveToCloud();
    setSaved(true);
    announce('Preferencias de accesibilidad guardadas correctamente');
    setTimeout(() => setSaved(false), 3000);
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

        <motion.div variants={stagger} initial="hidden" animate="show" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, alignItems: 'start' }}>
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
                    onChange={e => update('fontSize', Number(e.target.value))}
                    aria-valuemin={100} aria-valuemax={200}
                    aria-valuenow={prefs.fontSize}
                    aria-valuetext={`${prefs.fontSize}%`}
                  />
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-sec)' }}>200%</span>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {[100, 125, 150, 175, 200].map(v => (
                    <button
                      key={v}
                      onClick={() => update('fontSize', v)}
                      className={prefs.fontSize === v ? 'btn btn-primary' : 'btn btn-secondary'}
                      style={{ flex: 1, padding: '6px 4px', fontSize: '0.72rem' }}
                      aria-pressed={prefs.fontSize === v}
                    >
                      {v}%
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p style={{ fontWeight: 600, fontSize: '0.9375rem', marginBottom: 10 }}>Contraste</p>
                <div style={{ display: 'flex', gap: 8 }} role="group" aria-label="Opciones de contraste">
                  {CONTRAST_OPTS.map(({ value, label }) => (
                    <button
                      key={value}
                      onClick={() => update('contrast', value)}
                      className={prefs.contrast === value ? 'btn btn-primary' : 'btn btn-secondary'}
                      style={{ flex: 1, padding: '10px 8px', fontSize: '0.875rem' }}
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
              <Toggle id="subtitles"     label="Subtítulos automáticos"   desc="Activa subtítulos en todos los videos"           checked={prefs.subtitles}    onChange={v => update('subtitles', v)} />
              <Toggle id="reduce-motion" label="Reducir animaciones"       desc="Minimiza movimientos y transiciones"             checked={prefs.reduceMotion} onChange={v => update('reduceMotion', v)} />
              <Toggle id="screen-reader" label="Lector de pantalla"        desc="Optimiza el contenido para lectores de pantalla" checked={prefs.screenReader} onChange={v => update('screenReader', v)} />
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
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {[
                  { icon: Eye,      label: 'Tamaño de fuente',    val: `${prefs.fontSize}%`,                                                   active: prefs.fontSize !== 100 },
                  { icon: Monitor,  label: 'Contraste',           val: prefs.contrast.charAt(0).toUpperCase() + prefs.contrast.slice(1),        active: prefs.contrast !== 'normal' },
                  { icon: Captions, label: 'Subtítulos',          val: prefs.subtitles    ? 'Activado' : 'Desactivado', active: prefs.subtitles },
                  { icon: Zap,      label: 'Reducir animaciones', val: prefs.reduceMotion ? 'Activado' : 'Desactivado', active: prefs.reduceMotion },
                  { icon: Mic,      label: 'Lector de pantalla',  val: prefs.screenReader ? 'Activado' : 'Desactivado', active: prefs.screenReader },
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

            <button className="btn btn-primary" onClick={handleSave} style={{ width: '100%', padding: '14px' }}>
              {saved
                ? <><CheckCircle size={18} aria-hidden="true" /> ¡Preferencias guardadas!</>
                : <><Save size={18} aria-hidden="true" /> Guardar preferencias</>
              }
            </button>
            {saved && (
              <motion.p
                role="status" aria-live="polite"
                initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                style={{ textAlign: 'center', fontSize: '0.8rem', color: 'var(--success)', fontWeight: 600 }}
              >
                ✓ Guardado en este dispositivo
              </motion.p>
            )}
          </motion.div>
        </motion.div>
      </div>
    </AppLayout>
  );
}
