import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlignLeft, CheckCircle, ChevronLeft, ChevronRight, Circle, Clock, FileText, List } from 'lucide-react';
import { AppLayout, announce } from '../components/AppLayout';
import { AudioPlayer } from '../components/AudioPlayer';
import { VideoPlayer } from '../components/VideoPlayer';
import { useAccessibility } from '../context/AccessibilityContext';
import { useProgress } from '../context/ProgressContext';
import { courseService } from '../features/courses/services/courseService';
import { useFeatureData } from '../shared/hooks/useFeatureData';

export default function Leccion() {
  const { cursoId } = useParams();
  const navigate = useNavigate();
  const { prefs } = useAccessibility();
  const { markLesson, getProgress } = useProgress();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showTranscript, setShowTranscript] = useState(false);
  const headingRef = useRef(null);
  const { data: course, loading, error } = useFeatureData(
    async () => {
      const result = await courseService.get(cursoId);
      return result.ok ? { ok: true, data: result.data ? [result.data] : [] } : result;
    },
    [cursoId],
  );

  const courseData = course[0];
  const lessons = (courseData?.modulos || [])
    .sort((a, b) => (a.orden || 0) - (b.orden || 0))
    .flatMap(module => (module.lecciones || []).sort((a, b) => (a.orden || 0) - (b.orden || 0)));
  const current = lessons[currentIndex];
  const completed = getProgress(cursoId).completadas;

  useEffect(() => {
    headingRef.current?.focus();
  }, [currentIndex]);

  const goTo = index => {
    if (index < 0 || index >= lessons.length) return;
    setCurrentIndex(index);
    setShowTranscript(false);
  };

  const handleNext = () => {
    if (!current) return;
    markLesson(cursoId, currentIndex, lessons.length);
    announce(`Lección "${current.titulo}" marcada como completada`);
    if (currentIndex < lessons.length - 1) goTo(currentIndex + 1);
    else navigate(`/cuestionario/${cursoId}`);
  };

  return (
    <AppLayout>
      {loading && <div className="card" role="status" aria-live="polite">Cargando lección…</div>}
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!loading && !error && !courseData && (
        <div className="empty-state">
          <p style={{ fontWeight: 700 }}>No tienes acceso a esta lección</p>
          <p style={{ color: 'var(--text-sec)' }}>El curso no está publicado o no tienes una matrícula activa.</p>
        </div>
      )}
      {!loading && courseData && current && (
        <div className="lesson-layout">
          <div>
            <nav aria-label="Ruta de navegación" style={{ display: 'flex', gap: 6, marginBottom: 20, alignItems: 'center' }}>
              <button className="btn-ghost btn" onClick={() => navigate('/cursos')}><ChevronLeft size={14} aria-hidden="true" /> Cursos</button>
              <span aria-hidden="true">/</span>
              <span>{courseData.titulo}</span>
            </nav>

            <article className="card" style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 18 }}>
                <div>
                  <h1 id="page-heading" ref={headingRef} tabIndex={-1} style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: 8 }}>{current.titulo}</h1>
                  {completed.includes(currentIndex) && <span className="chip chip-success"><CheckCircle size={11} aria-hidden="true" /> Completada</span>}
                </div>
                {current.duracion_texto && <span className="chip chip-purple"><Clock size={11} aria-hidden="true" /> {current.duracion_texto}</span>}
              </div>

              {current.contenido_texto && (
                <div style={{ lineHeight: 1.85, marginBottom: 16 }}>{current.contenido_texto}</div>
              )}
              {current.tipo === 'audio' && current.archivo_url && (
                <AudioPlayer text={current.contenido_texto || current.transcripcion || ''} title={current.titulo} />
              )}
              {current.tipo === 'video' && current.archivo_url && (
                <VideoPlayer src={current.archivo_url} vttSrc={current.subtitulos_url} title={current.titulo} autoSubtitles={prefs.subtitles} />
              )}
              {current.archivo_url && current.tipo === 'documento' && (
                <a className="btn btn-secondary" href={current.archivo_url} target="_blank" rel="noreferrer">
                  <FileText size={16} aria-hidden="true" /> Abrir archivo
                </a>
              )}

              {current.transcripcion && (
                <div style={{ marginTop: 20, borderTop: '1px solid var(--border)', paddingTop: 16 }}>
                  <button className="btn btn-secondary" onClick={() => setShowTranscript(value => !value)} aria-expanded={showTranscript} aria-controls="transcripcion">
                    <AlignLeft size={15} aria-hidden="true" /> {showTranscript ? 'Ocultar' : 'Ver'} transcripción
                  </button>
                  {showTranscript && <div id="transcripcion" style={{ marginTop: 14, background: 'var(--bg)', borderRadius: 12, padding: 16, lineHeight: 1.8 }}>{current.transcripcion}</div>}
                </div>
              )}
            </article>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <button className="btn btn-secondary" onClick={() => goTo(currentIndex - 1)} disabled={currentIndex === 0}><ChevronLeft size={16} aria-hidden="true" /> Anterior</button>
              <button className="btn btn-primary" onClick={handleNext}>
                {currentIndex < lessons.length - 1 ? 'Siguiente' : 'Ir al cuestionario'} <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          <aside aria-label="Lista de lecciones del curso">
            <div className="card" style={{ padding: '20px 16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}><List size={16} aria-hidden="true" /><h2 style={{ fontWeight: 700 }}>Lecciones</h2></div>
              <ol style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 4 }}>
                {lessons.map((lesson, index) => (
                  <li key={lesson.id}>
                    <button onClick={() => goTo(index)} aria-current={index === currentIndex ? 'true' : undefined} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: 10, border: 'none', borderRadius: 10, background: index === currentIndex ? 'var(--lilac)' : 'transparent', textAlign: 'left' }}>
                      {completed.includes(index) ? <CheckCircle size={16} color="var(--success)" aria-hidden="true" /> : <Circle size={16} aria-hidden="true" />}
                      <span>{lesson.titulo}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        </div>
      )}
    </AppLayout>
  );
}
