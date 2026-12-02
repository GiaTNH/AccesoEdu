import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ChevronLeft, ChevronRight, CheckCircle, Circle, Clock,
  FileText, Headphones, Video, AlignLeft, List
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { AppLayout, announce } from '../components/AppLayout';
import { VideoPlayer } from '../components/VideoPlayer';
import { AudioPlayer } from '../components/AudioPlayer';
import { useAccessibility } from '../context/AccessibilityContext';
import { useProgress } from '../context/ProgressContext';

const COURSE_DATA = {
  1: {
    title: 'Matemáticas Básicas',
    lecciones: [
      { id: 1, titulo: 'Introducción al álgebra', tipo: 'texto', duracion: '8 min',
        texto: 'El álgebra es una rama de las matemáticas que estudia las estructuras, relaciones y cantidades. Utiliza letras y símbolos para representar números y cantidades en fórmulas y ecuaciones. El álgebra elemental es la forma más básica del álgebra, enseñada a estudiantes que se supone no tienen conocimiento de matemáticas más allá de los números básicos.' },
      { id: 2, titulo: 'Ecuaciones lineales', tipo: 'video', duracion: '12 min',
        videoSrc: 'https://www.w3schools.com/html/mov_bbb.mp4',
        vttSrc: '/media/leccion1.vtt',
        texto: 'Una ecuación lineal es una ecuación algebraica en la que cada término es una constante o el producto de una constante por una variable. La forma general es ax + b = 0.' },
      { id: 3, titulo: 'Sistemas de ecuaciones', tipo: 'audio', duracion: '10 min',
        texto: 'Un sistema de ecuaciones es un conjunto de dos o más ecuaciones con las mismas variables. Para resolverlo, buscamos los valores que satisfacen todas las ecuaciones simultáneamente. Los métodos principales son: sustitución, igualación y reducción o eliminación de Gauss.' },
      { id: 4, titulo: 'Geometría plana', tipo: 'texto', duracion: '15 min',
        texto: 'La geometría plana estudia las figuras en dos dimensiones: puntos, líneas, ángulos, triángulos, cuadriláteros y círculos. Las propiedades de estas figuras se demuestran mediante axiomas y teoremas. El teorema de Pitágoras establece que en un triángulo rectángulo, el cuadrado de la hipotenusa es igual a la suma de los cuadrados de los catetos.' },
      { id: 5, titulo: 'Trigonometría básica', tipo: 'video', duracion: '18 min',
        videoSrc: 'https://www.w3schools.com/html/mov_bbb.mp4',
        vttSrc: '/media/leccion2.vtt',
        texto: 'La trigonometría estudia las relaciones entre los ángulos y los lados de los triángulos. Las funciones trigonométricas principales son: seno, coseno y tangente.' },
    ],
  },
  2: {
    title: 'Historia Universal',
    lecciones: [
      { id: 1, titulo: 'Prehistoria y primeras civilizaciones', tipo: 'texto', duracion: '10 min',
        texto: 'La prehistoria abarca desde la aparición del ser humano hasta la invención de la escritura. Las primeras civilizaciones surgieron en Mesopotamia, Egipto, el Indo y China, aprovechando los ríos para la agricultura.' },
      { id: 2, titulo: 'Grecia y Roma', tipo: 'video', duracion: '14 min',
        videoSrc: 'https://www.w3schools.com/html/mov_bbb.mp4',
        vttSrc: '/media/leccion1.vtt',
        texto: 'Grecia antigua fue la cuna de la democracia, la filosofía y las ciencias. Roma construyó uno de los imperios más grandes de la historia, dejando un legado en el derecho, la arquitectura y el idioma.' },
      { id: 3, titulo: 'La Revolución Francesa', tipo: 'texto', duracion: '12 min',
        texto: 'La Revolución Francesa (1789-1799) fue un período de transformación política y social radical en Francia. Sus ideales de libertad, igualdad y fraternidad influyeron en todo el mundo occidental.' },
    ],
  },
  3: {
    title: 'Introducción a la Programación',
    lecciones: [
      { id: 1, titulo: 'Variables y tipos de datos', tipo: 'video', duracion: '9 min',
        videoSrc: 'https://www.w3schools.com/html/mov_bbb.mp4',
        vttSrc: '/media/leccion2.vtt',
        texto: 'En Python, una variable se crea asignando un valor. Los tipos básicos son: int, float, str y bool. Python es de tipado dinámico.' },
      { id: 2, titulo: 'Condicionales y bucles', tipo: 'texto', duracion: '11 min',
        texto: 'Las estructuras de control permiten alterar el flujo de ejecución. Los condicionales if/elif/else ejecutan código según condiciones. Los bucles for y while repiten bloques de código.' },
      { id: 3, titulo: 'Funciones avanzadas', tipo: 'audio', duracion: '16 min',
        texto: 'Las funciones en Python se definen con def. Pueden recibir parámetros, tener valores por defecto y retornar múltiples valores. Las funciones lambda son funciones anónimas de una sola expresión. Los decoradores modifican el comportamiento de funciones existentes.' },
    ],
  },
};

const TIPO_ICON = { texto: FileText, audio: Headphones, video: Video };
const TIPO_LABEL = { texto: 'Texto', audio: 'Audio', video: 'Video' };

export default function Leccion() {
  const { cursoId } = useParams();
  const navigate = useNavigate();
  const { prefs } = useAccessibility();
  const { markLesson, getProgress } = useProgress();

  const course = COURSE_DATA[cursoId] || COURSE_DATA[1];
  const [currentIdx, setCurrentIdx] = useState(0);
  const [activeTab, setActiveTab] = useState('');
  const [showTranscript, setShowTranscript] = useState(false);
  const headingRef = useRef(null);
  const tabRefs = useRef({});

  const current = course.lecciones[currentIdx];
  const { completadas } = getProgress(cursoId);

  // Inicializar tab según tipo de lección
  useEffect(() => {
    setActiveTab(current.tipo);
    setShowTranscript(false);
  }, [currentIdx, current.tipo]);

  const goTo = useCallback((idx) => {
    if (idx < 0 || idx >= course.lecciones.length) return;
    setCurrentIdx(idx);
    setTimeout(() => headingRef.current?.focus(), 50);
  }, [course.lecciones.length]);

  const handleNext = () => {
    markLesson(cursoId, currentIdx, course.lecciones.length);
    announce(`Lección "${current.titulo}" marcada como completada`);
    if (currentIdx < course.lecciones.length - 1) goTo(currentIdx + 1);
    else navigate(`/cuestionario/${cursoId}`);
  };

  // Atajos Alt+← / Alt+→
  useEffect(() => {
    const h = (e) => {
      if (e.altKey && e.key === 'ArrowLeft') goTo(currentIdx - 1);
      if (e.altKey && e.key === 'ArrowRight') goTo(currentIdx + 1);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [currentIdx, goTo]);

  const TABS = [
    { key: 'texto', icon: FileText, label: 'Texto' },
    ...(current.tipo === 'audio' || current.tipo === 'video' ? [{ key: 'audio', icon: Headphones, label: 'Audio (voz)' }] : []),
    ...(current.tipo === 'video' ? [{ key: 'video', icon: Video, label: 'Video con subtítulos' }] : []),
  ];

  const handleTabKeyDown = (e, index) => {
    let nextIndex;
    switch (e.key) {
      case 'ArrowRight':
        nextIndex = index === TABS.length - 1 ? 0 : index + 1;
        break;
      case 'ArrowLeft':
        nextIndex = index === 0 ? TABS.length - 1 : index - 1;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = TABS.length - 1;
        break;
      default:
        return;
    }
    e.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.key);
    tabRefs.current[nextTab.key]?.focus();
  };

  return (
    <AppLayout>
      {/* Breadcrumb */}
      <nav aria-label="Ruta de navegación" style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 20, fontSize: '0.875rem', color: 'var(--text-sec)', flexWrap: 'wrap' }}>
        <button className="btn-ghost btn" style={{ padding: '4px 8px', fontSize: '0.875rem' }} onClick={() => navigate('/dashboard')}>
          <ChevronLeft size={14} aria-hidden="true" /> Panel
        </button>
        <span aria-hidden="true">/</span>
        <span style={{ fontWeight: 600, color: 'var(--text)' }}>{course.title}</span>
        <span aria-hidden="true">/</span>
        <span>{current.titulo}</span>
      </nav>

      <div className="lesson-layout">

        {/* ── Contenido principal ── */}
        <div>
          <div className="card" style={{ marginBottom: 16 }}>
            {/* Cabecera */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 18, gap: 12, flexWrap: 'wrap' }}>
              <div>
                <h1
                  id="page-heading"
                  ref={headingRef}
                  tabIndex={-1}
                  style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: 8, outline: 'none' }}
                >
                  {current.titulo}
                </h1>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <span className="chip chip-purple">
                    <Clock size={11} aria-hidden="true" /> {current.duracion}
                  </span>
                  {completadas.includes(currentIdx) && (
                    <span className="chip chip-success">
                      <CheckCircle size={11} aria-hidden="true" /> Completada
                    </span>
                  )}
                </div>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-sec)', textAlign: 'right', flexShrink: 0 }}>
                <span style={{ fontWeight: 800, color: 'var(--purple)' }}>{completadas.length}</span> / {course.lecciones.length} completadas
              </div>
            </div>

            {/* Pestañas */}
            <div className="tab-list" role="tablist" aria-label="Formato de la lección">
              {TABS.map(({ key, icon: Icon, label }) => (
                <button
                  key={key}
                  role="tab"
                  ref={el => { tabRefs.current[key] = el; }}
                  id={`tab-${key}`}
                  aria-selected={activeTab === key}
                  aria-controls={`panel-${key}`}
                  tabIndex={activeTab === key ? 0 : -1}
                  className="tab-btn"
                  onClick={() => setActiveTab(key)}
                  onKeyDown={e => handleTabKeyDown(e, TABS.findIndex(tab => tab.key === key))}
                >
                  <Icon size={15} aria-hidden="true" /> {label}
                </button>
              ))}
            </div>

            {/* Panel Texto */}
            <AnimatePresence mode="wait">
            <div role="tabpanel" id="panel-texto" aria-labelledby="tab-texto" hidden={activeTab !== 'texto'}>
              {activeTab === 'texto' && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} style={{ lineHeight: 1.85, fontSize: '0.9375rem', color: 'var(--text)' }}>
                  <div style={{ background: 'var(--lilac)', borderRadius: 12, padding: '16px 20px', marginBottom: 16 }}>
                    <p style={{ fontWeight: 700, marginBottom: 6, color: 'var(--purple)' }}>📖 {current.titulo}</p>
                    <p>{current.texto}</p>
                  </div>
                </motion.div>
              )}
            </div>

            {/* Panel Audio (Web Speech) */}
            <div role="tabpanel" id="panel-audio" aria-labelledby="tab-audio" hidden={activeTab !== 'audio'}>
              {activeTab === 'audio' && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
                  <AudioPlayer text={current.texto} title={current.titulo} />
                </motion.div>
              )}
            </div>

            {/* Panel Video */}
            <div role="tabpanel" id="panel-video" aria-labelledby="tab-video" hidden={activeTab !== 'video'}>
              {activeTab === 'video' && current.videoSrc && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
                  <VideoPlayer
                    src={current.videoSrc}
                    vttSrc={current.vttSrc}
                    title={current.titulo}
                    autoSubtitles={prefs.subtitles}
                  />
                </motion.div>
              )}
            </div>
            </AnimatePresence>

            {/* Transcripción */}
            <div style={{ marginTop: 20, borderTop: '1px solid var(--border)', paddingTop: 16 }}>
              <button
                className="btn btn-secondary"
                style={{ fontSize: '0.875rem', padding: '8px 16px' }}
                onClick={() => setShowTranscript(v => !v)}
                aria-expanded={showTranscript}
                aria-controls="transcripcion"
              >
                <AlignLeft size={15} aria-hidden="true" />
                {showTranscript ? 'Ocultar' : 'Ver'} transcripción
              </button>
              {showTranscript && (
                <div
                  id="transcripcion"
                  style={{ marginTop: 14, background: 'var(--bg)', borderRadius: 12, padding: 16, fontSize: '0.875rem', lineHeight: 1.8, color: 'var(--text-sec)', borderLeft: '3px solid var(--purple)' }}
                >
                  <p style={{ fontWeight: 700, color: 'var(--text)', marginBottom: 10 }}>Transcripción completa</p>
                  <p>{current.texto}</p>
                </div>
              )}
            </div>
          </div>

          {/* Navegación */}
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
            <button
              className="btn btn-secondary"
              onClick={() => goTo(currentIdx - 1)}
              disabled={currentIdx === 0}
              aria-label="Lección anterior — Alt+Flecha izquierda"
            >
              <ChevronLeft size={16} aria-hidden="true" /> Anterior
            </button>
            <button
              className="btn btn-primary"
              onClick={handleNext}
              aria-label={currentIdx < course.lecciones.length - 1 ? 'Marcar como completada y continuar — Alt+Flecha derecha' : 'Ir al cuestionario'}
            >
              {currentIdx < course.lecciones.length - 1 ? 'Siguiente' : 'Ir al cuestionario'}
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
          <p style={{ textAlign: 'center', fontSize: '0.72rem', color: 'var(--text-sec)', marginTop: 8 }}>
            Atajos: <kbd style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 4, padding: '1px 5px' }}>Alt+←</kbd> anterior ·{' '}
            <kbd style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 4, padding: '1px 5px' }}>Alt+→</kbd> siguiente ·{' '}
            <kbd style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 4, padding: '1px 5px' }}>Espacio</kbd> play/pausa ·{' '}
            <kbd style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 4, padding: '1px 5px' }}>C</kbd> subtítulos
          </p>
        </div>

        {/* ── Lista de lecciones ── */}
        <aside aria-label="Lista de lecciones del curso">
          <div className="card" style={{ padding: '20px 16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
              <List size={16} color="var(--purple)" aria-hidden="true" />
              <h2 style={{ fontWeight: 700, fontSize: '0.9375rem' }}>Lecciones</h2>
            </div>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 2 }}>
              {course.lecciones.map((l, idx) => {
                const Icon = TIPO_ICON[l.tipo];
                const isActive = idx === currentIdx;
                const done = completadas.includes(idx);
                return (
                  <li key={l.id}>
                    <button
                      onClick={() => goTo(idx)}
                      aria-current={isActive ? 'true' : undefined}
                      style={{
                        width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                        padding: '10px 12px', borderRadius: 12, border: 'none',
                        background: isActive ? 'var(--lilac)' : 'transparent',
                        cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit',
                        transition: 'background 0.15s',
                      }}
                    >
                      <div style={{ flexShrink: 0 }}>
                        {done
                          ? <CheckCircle size={16} color="var(--success)" aria-label="Completada" />
                          : <Circle size={16} color={isActive ? 'var(--purple)' : 'var(--border)'} aria-label="Pendiente" />
                        }
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontSize: '0.8125rem', fontWeight: isActive ? 700 : 600, color: isActive ? 'var(--purple)' : 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {l.titulo}
                        </p>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                          <Icon size={11} color="var(--text-sec)" aria-hidden="true" />
                          <span style={{ fontSize: '0.7rem', color: 'var(--text-sec)' }}>{TIPO_LABEL[l.tipo]} · {l.duracion}</span>
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>
      </div>
    </AppLayout>
  );
}
