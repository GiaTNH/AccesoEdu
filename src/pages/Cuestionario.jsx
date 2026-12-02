import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Clock, Pause, Play, Save, ChevronRight, Keyboard } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { AppLayout, announce } from '../components/AppLayout';
import { ProgressRing } from '../components/ProgressRing';
import { useNotif } from '../context/NotifContext';

const BANCO = {
  1: [
    { id: 1, enunciado: '¿Cuál es el valor de x en la ecuación 2x + 6 = 14?',
      opciones: [{ l: 'A', t: 'x = 3' }, { l: 'B', t: 'x = 4' }, { l: 'C', t: 'x = 5' }, { l: 'D', t: 'x = 10' }], correcta: 'B' },
    { id: 2, enunciado: '¿Qué forma general tiene una ecuación lineal?',
      opciones: [{ l: 'A', t: 'ax² + bx + c = 0' }, { l: 'B', t: 'ax³ + b = 0' }, { l: 'C', t: 'ax + b = 0' }, { l: 'D', t: 'a/x + b = 0' }], correcta: 'C' },
    { id: 3, enunciado: 'Si 3x − 9 = 0, entonces x es igual a:',
      opciones: [{ l: 'A', t: 'x = 1' }, { l: 'B', t: 'x = 9' }, { l: 'C', t: 'x = 3' }, { l: 'D', t: 'x = 6' }], correcta: 'C' },
    { id: 4, enunciado: '¿Cuál de las siguientes es una ecuación lineal?',
      opciones: [{ l: 'A', t: 'x² = 4' }, { l: 'B', t: '2x + 1 = 7' }, { l: 'C', t: 'x³ − 1 = 0' }, { l: 'D', t: '√x = 3' }], correcta: 'B' },
    { id: 5, enunciado: 'El resultado de resolver 5x = 25 es:',
      opciones: [{ l: 'A', t: 'x = 20' }, { l: 'B', t: 'x = 125' }, { l: 'C', t: 'x = 5' }, { l: 'D', t: 'x = 30' }], correcta: 'C' },
  ],
  2: [
    { id: 1, enunciado: '¿En qué año comenzó la Revolución Francesa?',
      opciones: [{ l: 'A', t: '1776' }, { l: 'B', t: '1789' }, { l: 'C', t: '1804' }, { l: 'D', t: '1815' }], correcta: 'B' },
    { id: 2, enunciado: '¿Cuál fue el lema de la Revolución Francesa?',
      opciones: [{ l: 'A', t: 'Paz, pan y tierra' }, { l: 'B', t: 'Libertad, igualdad, fraternidad' }, { l: 'C', t: 'Dios, patria y rey' }, { l: 'D', t: 'Unidad, trabajo, progreso' }], correcta: 'B' },
    { id: 3, enunciado: '¿Dónde surgió la primera civilización conocida?',
      opciones: [{ l: 'A', t: 'Egipto' }, { l: 'B', t: 'China' }, { l: 'C', t: 'Mesopotamia' }, { l: 'D', t: 'India' }], correcta: 'C' },
  ],
  3: [
    { id: 1, enunciado: '¿Cómo se define una variable en Python?',
      opciones: [{ l: 'A', t: 'var x = 5' }, { l: 'B', t: 'int x = 5' }, { l: 'C', t: 'x = 5' }, { l: 'D', t: 'define x = 5' }], correcta: 'C' },
    { id: 2, enunciado: '¿Cuál es el tipo de dato de "Hola mundo" en Python?',
      opciones: [{ l: 'A', t: 'int' }, { l: 'B', t: 'float' }, { l: 'C', t: 'bool' }, { l: 'D', t: 'str' }], correcta: 'D' },
    { id: 3, enunciado: '¿Qué función muestra el tipo de una variable?',
      opciones: [{ l: 'A', t: 'typeof()' }, { l: 'B', t: 'type()' }, { l: 'C', t: 'gettype()' }, { l: 'D', t: 'vartype()' }], correcta: 'B' },
    { id: 4, enunciado: '¿Cuál es la palabra clave para definir una función en Python?',
      opciones: [{ l: 'A', t: 'function' }, { l: 'B', t: 'func' }, { l: 'C', t: 'def' }, { l: 'D', t: 'fn' }], correcta: 'C' },
  ],
};

const TIEMPO_BASE = 20 * 60;
const EXTRA_PCT = 25;

function fmt(s) {
  const m = Math.floor(s / 60).toString().padStart(2, '0');
  const sec = (s % 60).toString().padStart(2, '0');
  return `${m}:${sec}`;
}

export default function Cuestionario() {
  const { cursoId } = useParams();
  const navigate = useNavigate();
  const { add: addNotif } = useNotif();
  const preguntas = BANCO[cursoId] || BANCO[1];
  const tiempoTotal = Math.round(TIEMPO_BASE * (1 + EXTRA_PCT / 100));

  const [timeLeft, setTimeLeft] = useState(tiempoTotal);
  const [paused, setPaused] = useState(false);
  const [step, setStep] = useState(0);
  const [respuestas, setRespuestas] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [showKeys, setShowKeys] = useState(false);
  const optionRefs = useRef([]);
  const headingRef = useRef(null);
  const resultHeadingRef = useRef(null);

  // Anunciar tiempo cada minuto
  const lastAnnounced = useRef(tiempoTotal);
  useEffect(() => {
    if (paused || submitted || timeLeft <= 0) return;
    const t = setInterval(() => {
      setTimeLeft(v => {
        const next = v - 1;
        if (next <= 0) { setSubmitted(true); announce('Tiempo agotado. Cuestionario enviado automáticamente.'); }
        if (next % 60 === 0 && next !== lastAnnounced.current) {
          lastAnnounced.current = next;
          announce(`Quedan ${Math.floor(next / 60)} minutos`);
        }
        if (next === 120) announce('Atención: quedan 2 minutos');
        if (next === 60) announce('Atención: queda 1 minuto');
        return next;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [paused, submitted]);

  const pregunta = preguntas[step];
  const selected = respuestas[pregunta?.id];
  const score = preguntas.filter(p => respuestas[p.id] === p.correcta).length;
  const pct = Math.round((score / preguntas.length) * 100);

  useEffect(() => {
    if (!submitted) return;
    addNotif(`Cuestionario completado: obtuviste ${pct}% (${score}/${preguntas.length})`);
    resultHeadingRef.current?.focus();
  }, [submitted, addNotif, pct, score, preguntas.length]);

  const handleSelect = useCallback((letra, idx) => {
    setRespuestas(r => ({ ...r, [pregunta.id]: letra }));
    announce(`Opción ${letra} seleccionada`);
    optionRefs.current[idx]?.focus();
  }, [pregunta]);

  const handleOptionKeyDown = (e, idx) => {
    const lastIndex = pregunta.opciones.length - 1;
    let nextIndex;
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        nextIndex = idx === lastIndex ? 0 : idx + 1;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        nextIndex = idx === 0 ? lastIndex : idx - 1;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = lastIndex;
        break;
      default:
        return;
    }
    e.preventDefault();
    handleSelect(pregunta.opciones[nextIndex].l, nextIndex);
  };

  const handleNext = useCallback(() => {
    if (!selected) return;
    announce('Respuesta guardada');
    if (step < preguntas.length - 1) {
      setStep(s => s + 1);
      setTimeout(() => headingRef.current?.focus(), 50);
    } else {
      setSubmitted(true);
    }
  }, [selected, step, preguntas.length]);

  // Atajos A-D y Enter
  useEffect(() => {
    const h = (e) => {
      if (submitted || paused) return;
      const target = e.target instanceof Element ? e.target : null;
      const inOptions = target?.closest('[role="radiogroup"]');
      if (target?.closest('button,input,textarea,select,[contenteditable="true"]') && !inOptions) return;
      const map = { a: 0, b: 1, c: 2, d: 3 };
      const idx = map[e.key.toLowerCase()];
      if (idx !== undefined && pregunta?.opciones[idx]) {
        handleSelect(pregunta.opciones[idx].l, idx);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [submitted, paused, pregunta, selected, handleSelect, handleNext]);

  if (submitted) {
    const passed = pct >= 60;
    return (
      <AppLayout>
        <div style={{ maxWidth: 560, margin: '40px auto' }}>
          <div className="card" style={{ textAlign: 'center', padding: '40px 32px' }}>
            <div style={{ width: 100, height: 100, margin: '0 auto 20px' }}>
              <ProgressRing value={pct} size={100} stroke={8} color={passed ? 'var(--success)' : 'var(--error)'} bg={passed ? 'var(--success-bg)' : 'var(--error-bg)'} />
            </div>
            <h1
              id="page-heading"
              tabIndex={-1}
              style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: 8 }}
              ref={resultHeadingRef}
            >
              {passed ? '¡Cuestionario aprobado!' : 'Sigue practicando'}
            </h1>
            <p style={{ color: 'var(--text-sec)', marginBottom: 8 }}>
              Obtuviste <strong>{score} de {preguntas.length}</strong> respuestas correctas
            </p>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-sec)', marginBottom: 28 }}>
              {passed ? 'Has superado el umbral mínimo del 60%.' : 'Necesitas al menos 60% para aprobar.'}
            </p>

            {/* Revisión de respuestas */}
            <div style={{ textAlign: 'left', marginBottom: 28 }}>
              {preguntas.map((p, i) => {
                const userAns = respuestas[p.id];
                const ok = userAns === p.correcta;
                return (
                  <div key={p.id} style={{ padding: '10px 14px', borderRadius: 10, marginBottom: 8, background: ok ? 'var(--success-bg)' : 'var(--error-bg)', border: `1px solid ${ok ? '#b2dfc4' : '#f5c6c4'}` }}>
                    <p style={{ fontSize: '0.8125rem', fontWeight: 700, color: ok ? 'var(--success)' : 'var(--error)', marginBottom: 4 }}>
                      {ok ? '✓' : '✗'} Pregunta {i + 1}
                    </p>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text)', marginBottom: 2 }}>{p.enunciado}</p>
                    {!ok && <p style={{ fontSize: '0.75rem', color: 'var(--text-sec)' }}>Tu respuesta: {userAns || 'Sin responder'} · Correcta: {p.correcta}</p>}
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button className="btn btn-secondary" onClick={() => { setSubmitted(false); setStep(0); setRespuestas({}); setTimeLeft(tiempoTotal); }}>
                Reintentar
              </button>
              <button className="btn btn-primary" onClick={() => navigate('/dashboard')}>
                Volver al panel
              </button>
            </div>
          </div>
        </div>
      </AppLayout>
    );
  }

  const timerColor = timeLeft < 120 ? 'var(--error)' : timeLeft < 300 ? 'var(--warn)' : 'var(--success)';

  return (
    <AppLayout>
      <div style={{ maxWidth: 700, margin: '0 auto' }}>
        {/* Cabecera */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 id="page-heading" ref={headingRef} tabIndex={-1} style={{ fontSize: '1.25rem', fontWeight: 800, outline: 'none' }}>
              Cuestionario
            </h1>
            <p style={{ color: 'var(--text-sec)', fontSize: '0.8rem', marginTop: 2 }}>
              Tiempo adicional incluido ({EXTRA_PCT}% extra · accesibilidad)
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#fff', border: `2px solid ${timerColor}`, borderRadius: 12, padding: '8px 16px' }}
              role="timer"
              aria-label={`Tiempo restante: ${fmt(timeLeft)}`}
            >
              <Clock size={16} color={timerColor} aria-hidden="true" />
              <span style={{ fontWeight: 800, fontSize: '1.1rem', color: timerColor, fontVariantNumeric: 'tabular-nums' }}>
                {fmt(timeLeft)}
              </span>
            </div>
            <button
              className="btn btn-secondary"
              style={{ padding: '8px 14px' }}
              onClick={() => { setPaused(v => !v); announce(paused ? 'Cuestionario reanudado' : 'Cuestionario pausado'); }}
              aria-label={paused ? 'Reanudar cuestionario' : 'Pausar cuestionario'}
            >
              {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
              {paused ? 'Reanudar' : 'Pausar'}
            </button>
          </div>
        </div>

        {/* Barra de pasos */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 8 }} role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={preguntas.length} aria-label={`Pregunta ${step + 1} de ${preguntas.length}`}>
          {preguntas.map((_, i) => (
            <div key={i} aria-hidden="true" style={{ flex: 1, height: 6, borderRadius: 3, background: i < step ? 'var(--purple)' : i === step ? 'var(--purple-light)' : 'var(--border)', transition: 'background 0.3s' }} />
          ))}
        </div>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-sec)', marginBottom: 20 }}>
          Pregunta <strong>{step + 1}</strong> de <strong>{preguntas.length}</strong>
        </p>

        {/* Tarjeta de pregunta */}
        <AnimatePresence mode="wait">
        <motion.div
          key={step}
          className="card"
          style={{ marginBottom: 16 }}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.22 }}
        >
          {paused ? (
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <Pause size={40} color="var(--text-sec)" style={{ margin: '0 auto 16px', display: 'block' }} aria-hidden="true" />
              <p style={{ fontWeight: 700, fontSize: '1.1rem', marginBottom: 8 }}>Cuestionario pausado</p>
              <p style={{ color: 'var(--text-sec)' }}>Haz clic en "Reanudar" para continuar.</p>
            </div>
          ) : (
            <>
              <h2 style={{ fontSize: '1.0625rem', fontWeight: 700, marginBottom: 24, lineHeight: 1.55 }}>
                {pregunta.enunciado}
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} role="radiogroup" aria-label="Opciones de respuesta">
                {pregunta.opciones.map((op, idx) => {
                  const isSel = selected === op.l;
                  return (
                    <motion.button
                      key={op.l}
                      ref={el => optionRefs.current[idx] = el}
                      role="radio"
                      aria-checked={isSel}
                      tabIndex={isSel || (!selected && idx === 0) ? 0 : -1}
                      onClick={() => handleSelect(op.l, idx)}
                      onKeyDown={e => handleOptionKeyDown(e, idx)}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.98 }}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 14,
                        padding: '14px 18px', borderRadius: 14,
                        border: `2px solid ${isSel ? 'var(--purple)' : 'var(--border)'}`,
                        background: isSel ? 'var(--lilac)' : '#fff',
                        cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit',
                        transition: 'border-color 0.15s, background 0.15s',
                      }}
                    >
                      <div style={{
                        width: 36, height: 36, borderRadius: 10, flexShrink: 0,
                        background: isSel ? 'var(--purple)' : 'var(--bg)',
                        border: `2px solid ${isSel ? 'var(--purple)' : 'var(--border)'}`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontWeight: 800, fontSize: '0.9rem',
                        color: isSel ? '#fff' : 'var(--text-sec)',
                        transition: 'all 0.15s',
                      }}>
                        {op.l}
                      </div>
                      <span style={{ fontWeight: 600, fontSize: '0.9375rem', color: isSel ? 'var(--purple)' : 'var(--text)', flex: 1 }}>
                        {op.t}
                      </span>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-sec)', flexShrink: 0 }}>Tecla {op.l}</span>
                    </motion.button>
                  );
                })}
              </div>
            </>
          )}
        </motion.div>
        </AnimatePresence>

        {/* Atajos */}
        <div style={{ marginBottom: 16 }}>
          <button className="btn-ghost btn" style={{ fontSize: '0.8rem', gap: 6 }} onClick={() => setShowKeys(v => !v)} aria-expanded={showKeys}>
            <Keyboard size={14} aria-hidden="true" /> Atajos de teclado
          </button>
          {showKeys && (
            <div style={{ marginTop: 8, background: '#fff', border: '1px solid var(--border)', borderRadius: 12, padding: '12px 16px', fontSize: '0.8rem', color: 'var(--text-sec)', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {['A', 'B', 'C', 'D'].map(k => (
                <span key={k}><kbd style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 4, padding: '1px 6px', fontWeight: 700 }}>{k}</kbd> Opción {k}</span>
              ))}
            </div>
          )}
        </div>

        {/* Acciones */}
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
          <button className="btn btn-secondary" onClick={() => navigate('/dashboard')} aria-label="Guardar y salir">
            <Save size={16} aria-hidden="true" /> Guardar y salir
          </button>
          <button
            className="btn btn-primary"
            onClick={handleNext}
            disabled={!selected || paused}
            aria-label={step < preguntas.length - 1 ? 'Guardar y continuar' : 'Enviar cuestionario'}
          >
            {step < preguntas.length - 1 ? 'Guardar y continuar' : 'Enviar cuestionario'}
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Live region para anuncios */}
        <div aria-live="polite" aria-atomic="true" className="sr-only" id="quiz-status">
          {selected ? `Opción ${selected} seleccionada` : ''}
        </div>
      </div>
    </AppLayout>
  );
}
