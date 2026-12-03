import { Award, Volume2 } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { courseService } from '../features/courses/services/courseService';
import { gradeService } from '../features/calificaciones/services/gradeService';
import { useFeatureData } from '../shared/hooks/useFeatureData';

export default function Calificaciones() {
  const { user } = useAuth();
  const { data: courses, loading: coursesLoading, error: coursesError } = useFeatureData(
    () => courseService.list(),
    [user?.id],
  );
  const { data: deliveries, loading, error } = useFeatureData(
    () => gradeService.listDeliveries(),
    [user?.id],
  );

  const ownDeliveries = deliveries.filter(delivery =>
    delivery.estudiante_id === user?.id
  );

  return (
    <AppLayout>
      <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.6875rem', fontWeight: 800, marginBottom: 6 }}>Calificaciones</h1>
      <p style={{ color: 'var(--text-sec)', marginBottom: 24 }}>
        {user?.rol === 'docente' ? 'Entregas y notas de tus cursos asignados.' : 'Notas, retroalimentación y promedio por curso.'}
      </p>
      {(loading || coursesLoading) && <div className="card" role="status" aria-live="polite">Cargando calificaciones…</div>}
      {(error || coursesError) && <div className="alert alert-error" role="alert">{error || coursesError}</div>}
      {!loading && !coursesLoading && !error && !coursesError && (
        user?.rol === 'docente' ? (
          deliveries.length === 0 ? (
            <div className="empty-state"><p style={{ fontWeight: 700 }}>No hay entregas por calificar</p><p style={{ color: 'var(--text-sec)' }}>Las nuevas entregas aparecerán aquí.</p></div>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {deliveries.map(delivery => (
                <article key={delivery.id} className="card">
                  <h2 style={{ fontWeight: 800, marginBottom: 6 }}>{delivery.actividades?.titulo || 'Actividad'}</h2>
                  <p style={{ color: 'var(--text-sec)' }}>{delivery.usuarios?.nombre || 'Estudiante'} · Estado: {delivery.estado}</p>
                  {delivery.nota !== null && <p style={{ marginTop: 8, fontWeight: 800 }}>Nota: {delivery.nota}</p>}
                </article>
              ))}
            </div>
          )
        ) : courses.length === 0 ? (
          <div className="empty-state"><Award size={32} aria-hidden="true" /><p style={{ fontWeight: 700 }}>Aún no tienes calificaciones</p><p style={{ color: 'var(--text-sec)' }}>Las notas aparecerán cuando estés matriculado y las entregas sean calificadas.</p></div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {courses.map(course => {
              const isEnrolled = course.inscripciones?.some(item => item.estudiante_id === user?.id && item.estado === 'activa');
              if (!isEnrolled) return null;
              const courseDeliveries = ownDeliveries.filter(delivery => delivery.actividades?.curso_id === course.id);
              return (
                <section key={course.id} className="card" aria-labelledby={`course-${course.id}`}>
                  <h2 id={`course-${course.id}`} style={{ fontWeight: 800, marginBottom: 10 }}>{course.titulo}</h2>
                  {courseDeliveries.length === 0 ? (
                    <p style={{ color: 'var(--text-sec)' }}>Aún no hay entregas calificadas.</p>
                  ) : courseDeliveries.map(delivery => (
                    <div key={delivery.id} style={{ borderTop: '1px solid var(--border)', paddingTop: 10, marginTop: 10 }}>
                      <p style={{ fontWeight: 700 }}>{delivery.actividades?.titulo}</p>
                      <p>Nota: {delivery.nota ?? 'Pendiente'}</p>
                      {delivery.comentario && <p style={{ marginTop: 6 }}>{delivery.comentario}</p>}
                      {delivery.comentario_audio_url && (
                        <audio controls preload="none" aria-label="Comentario de audio del docente" style={{ marginTop: 8, maxWidth: '100%' }}>
                          <source src={delivery.comentario_audio_url} />
                          <track kind="captions" />
                        </audio>
                      )}
                      {delivery.comentario_audio_url && <span className="sr-only"><Volume2 aria-hidden="true" /> Comentario disponible en audio</span>}
                    </div>
                  ))}
                </section>
              );
            })}
          </div>
        )
      )}
    </AppLayout>
  );
}
