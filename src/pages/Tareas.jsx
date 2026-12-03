import { CalendarClock, CheckCircle } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { courseService } from '../features/courses/services/courseService';
import { useFeatureData } from '../shared/hooks/useFeatureData';

export default function Tareas() {
  const { user } = useAuth();
  const { data: courses, loading: coursesLoading, error: coursesError } = useFeatureData(
    () => courseService.list(),
    [user?.id],
  );

  return (
    <AppLayout>
      <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.6875rem', fontWeight: 800, marginBottom: 6 }}>
        {user?.rol === 'docente' ? 'Tareas y evaluaciones' : 'Mis tareas'}
      </h1>
      <p style={{ color: 'var(--text-sec)', marginBottom: 24 }}>
        {user?.rol === 'docente' ? 'Gestiona actividades de los cursos asignados.' : 'Consulta las entregas pendientes de tus cursos.'}
      </p>
      {coursesLoading && <div className="card" role="status" aria-live="polite">Cargando tareas…</div>}
      {coursesError && <div className="alert alert-error" role="alert">{coursesError}</div>}
      {!coursesLoading && !coursesError && courses.length === 0 && (
        <div className="empty-state">
          <CheckCircle size={32} aria-hidden="true" />
          <p style={{ fontWeight: 700 }}>No hay tareas disponibles</p>
          <p style={{ color: 'var(--text-sec)' }}>No hay cursos con actividades para tu cuenta.</p>
        </div>
      )}
      {!coursesLoading && !coursesError && courses.length > 0 && (
        <div style={{ display: 'grid', gap: 12 }}>
          {courses.map(course => (
            <section key={course.id} className="card" aria-labelledby={`task-${course.id}`}>
              <h2 id={`task-${course.id}`} style={{ fontWeight: 800, marginBottom: 8 }}>{course.titulo}</h2>
              <p style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--text-sec)' }}>
                <CalendarClock size={16} aria-hidden="true" /> Las fechas límite se muestran en el calendario.
              </p>
            </section>
          ))}
        </div>
      )}
    </AppLayout>
  );
}
