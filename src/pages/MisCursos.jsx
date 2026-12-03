import { BookOpen, CheckCircle, Search } from 'lucide-react';
import { motion } from 'framer-motion';
import { AppLayout } from '../components/AppLayout';
import { ProgressRing } from '../components/ProgressRing';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../context/ProgressContext';
import { useNavigate } from 'react-router-dom';
import { useRetainedState } from '../context/PageDraftContext';
import { courseService } from '../features/courses/services/courseService';
import { useFeatureData } from '../shared/hooks/useFeatureData';
import { useState } from 'react';
import { announce } from '../components/AppLayout';

export default function MisCursos() {
  const { user } = useAuth();
  const { getProgress } = useProgress();
  const navigate = useNavigate();
  const [search, setSearch] = useRetainedState(`cursos:${user?.id}:search`, '');
  const [showCreate, setShowCreate] = useState(false);
  const [courseTitle, setCourseTitle] = useState('');
  const [courseDescription, setCourseDescription] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const { data: courses, loading, error, reload } = useFeatureData(
    () => courseService.list(),
    [user?.id],
  );

  const visibleCourses = user?.rol === 'estudiante'
    ? courses.filter(course => course.inscripciones?.some(
        item => item.estudiante_id === user.id && item.estado === 'activa'
          && course.estado === 'publicado',
      ))
    : courses;
  const term = search.trim().toLowerCase();
  const filtered = visibleCourses.filter(course =>
    course.titulo?.toLowerCase().includes(term)
    || course.descripcion?.toLowerCase().includes(term)
  );

  const handleCreateCourse = async event => {
    event.preventDefault();
    setActionError('');
    setActionMessage('');
    if (!courseTitle.trim()) {
      setActionError('El título del curso es obligatorio.');
      return;
    }
    const result = await courseService.create({
      title: courseTitle.trim(),
      description: courseDescription.trim(),
    });
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    const message = 'Curso creado en borrador.';
    setActionMessage(message);
    announce(message);
    setCourseTitle('');
    setCourseDescription('');
    setShowCreate(false);
    await reload();
  };

  return (
    <AppLayout>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, marginBottom: 28 }}>
        <div>
          <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.6875rem', fontWeight: 800, marginBottom: 4, outline: 'none' }}>
            {user?.rol === 'docente' ? 'Cursos que enseñas' : user?.rol === 'admin' ? 'Oferta académica' : 'Mis cursos'}
          </h1>
          <p style={{ color: 'var(--text-sec)' }}>
            {loading ? 'Cargando cursos…' : `${filtered.length} curso(s) disponible(s)`}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {user?.rol === 'admin' && (
            <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
              Nuevo curso
            </button>
          )}
          <div style={{ position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-sec)', pointerEvents: 'none' }} />
          <input
            type="search"
            placeholder="Buscar curso…"
            value={search}
            onChange={event => setSearch(event.target.value)}
            className="form-input"
            style={{ paddingLeft: 38, width: 220 }}
            aria-label="Buscar cursos"
          />
          </div>
        </div>
      </div>

      {showCreate && (
        <section className="card" role="dialog" aria-modal="true" aria-labelledby="new-course-title" style={{ maxWidth: 620, marginBottom: 24 }}>
          <h2 id="new-course-title" style={{ fontWeight: 800, marginBottom: 14 }}>Nuevo curso</h2>
          {actionError && <div className="alert alert-error" role="alert">{actionError}</div>}
          {actionMessage && <div className="alert alert-success" role="status">{actionMessage}</div>}
          <form onSubmit={handleCreateCourse}>
            <div className="form-group">
              <label className="form-label" htmlFor="course-title">Título del curso</label>
              <input id="course-title" className="form-input" value={courseTitle} onChange={event => setCourseTitle(event.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="course-description">Descripción</label>
              <textarea id="course-description" className="form-input" rows={4} value={courseDescription} onChange={event => setCourseDescription(event.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancelar</button>
              <button type="submit" className="btn btn-primary">Crear curso</button>
            </div>
          </form>
        </section>
      )}

      {loading && <div className="card" role="status" aria-live="polite">Cargando cursos…</div>}
      {error && <div className="alert alert-error" role="alert">{error}</div>}

      {!loading && !error && filtered.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon"><BookOpen size={32} color="var(--purple)" /></div>
          <p style={{ fontWeight: 700, fontSize: '1rem' }}>
            {visibleCourses.length === 0 ? 'Aún no hay cursos disponibles' : 'No se encontraron cursos'}
          </p>
          <p style={{ color: 'var(--text-sec)', fontSize: '0.875rem' }}>
            {visibleCourses.length === 0 && user?.rol === 'estudiante'
              ? 'Aún no estás inscrito en ningún curso. Tu institución te asignará cursos.'
              : 'Intenta con otro término de búsqueda.'}
          </p>
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <motion.div
          initial="hidden"
          animate="show"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 20 }}
        >
          {filtered.map(course => {
            const progress = getProgress(course.id).progreso;
            const completed = getProgress(course.id).completadas.length;
            const lessonCount = course.modulos?.reduce(
              (sum, module) => sum + (module.lecciones?.length || 0),
              0,
            ) || 0;
            const nextLesson = course.modulos
              ?.flatMap(module => module.lecciones || [])
              .sort((a, b) => (a.orden || 0) - (b.orden || 0))[0];

            return (
              <motion.article key={course.id} className="course-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                <div style={{ background: 'var(--lilac)', padding: '20px 20px 16px', display: 'flex', justifyContent: 'space-between' }}>
                  <div className="stat-icon" style={{ background: '#fff' }}><BookOpen size={24} color="var(--purple)" aria-hidden="true" /></div>
                  {user?.rol === 'estudiante' && <ProgressRing value={progress} size={56} stroke={5} />}
                </div>
                <div style={{ padding: '16px 20px 20px' }}>
                  <h2 style={{ fontWeight: 800, fontSize: '1rem', marginBottom: 4 }}>{course.titulo}</h2>
                  <p style={{ color: 'var(--text-sec)', fontSize: '0.85rem', marginBottom: 14 }}>{course.descripcion || 'Sin descripción.'}</p>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.75rem', color: 'var(--text-sec)' }}>
                      <BookOpen size={13} aria-hidden="true" /> {lessonCount} lecciones
                    </span>
                    {user?.rol === 'estudiante' && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.75rem', color: 'var(--text-sec)' }}>
                        <CheckCircle size={13} aria-hidden="true" /> {completed} completadas
                      </span>
                    )}
                  </div>
                  {nextLesson && (
                    <div style={{ background: 'var(--bg)', borderRadius: 10, padding: '9px 12px', marginBottom: 14, fontSize: '0.8rem' }}>
                      <span style={{ color: 'var(--text-sec)' }}>Siguiente: </span>
                      <strong>{nextLesson.titulo}</strong>
                    </div>
                  )}
                  <button
                    className="btn btn-primary"
                    style={{ width: '100%' }}
                    onClick={() => navigate(user?.rol === 'estudiante' ? `/leccion/${course.id}` : user?.rol === 'docente' ? '/docente/contenidos' : '/admin')}
                  >
                    {user?.rol === 'estudiante' ? 'Continuar curso' : 'Abrir curso'}
                  </button>
                </div>
              </motion.article>
            );
          })}
        </motion.div>
      )}
    </AppLayout>
  );
}
