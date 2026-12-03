import { CalendarClock } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { calendarService } from '../features/calendario/services/calendarService';
import { useFeatureData } from '../shared/hooks/useFeatureData';

function formatDate(value) {
  if (!value) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'full', timeStyle: 'short' }).format(new Date(value));
}

export default function Calendario() {
  const { user } = useAuth();
  const { data: activities, loading, error } = useFeatureData(
    () => calendarService.list(),
    [user?.id],
  );

  return (
    <AppLayout>
      <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.6875rem', fontWeight: 800, marginBottom: 6 }}>Calendario</h1>
      <p style={{ color: 'var(--text-sec)', marginBottom: 24 }}>Próximas fechas disponibles en formato de lista.</p>
      {loading && <div className="card" role="status" aria-live="polite">Cargando agenda…</div>}
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {!loading && !error && activities.length === 0 && (
        <div className="empty-state"><CalendarClock size={32} aria-hidden="true" /><p style={{ fontWeight: 700 }}>No hay fechas próximas</p><p style={{ color: 'var(--text-sec)' }}>Las entregas aparecerán cuando los docentes publiquen actividades.</p></div>
      )}
      {!loading && !error && activities.length > 0 && (
        <ol style={{ listStyle: 'none', display: 'grid', gap: 12 }}>
          {activities.map(activity => (
            <li key={activity.id} className="card">
              <time dateTime={activity.fecha_limite} style={{ color: 'var(--purple)', fontWeight: 800 }}>{formatDate(activity.fecha_limite)}</time>
              <h2 style={{ marginTop: 6, fontWeight: 800 }}>{activity.titulo}</h2>
              <p style={{ color: 'var(--text-sec)' }}>{activity.cursos?.titulo || 'Curso'}</p>
            </li>
          ))}
        </ol>
      )}
    </AppLayout>
  );
}
