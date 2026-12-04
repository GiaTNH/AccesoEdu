/* oxlint-disable react/purity */
import { useMemo, useState } from 'react';
import { Activity, CalendarClock, CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, ClipboardCheck, Trash2 } from 'lucide-react';
import { AppLayout, announce } from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { activityService } from '../features/actividades/services/activityService';
import { calendarService } from '../features/calendario/services/calendarService';
import { courseService } from '../features/courses/services/courseService';
import { getVisibleCoursesForUser } from '../features/courses/utils/courseVisibility';
import { gradeService } from '../features/calificaciones/services/gradeService';
import { useFeatureData } from '../shared/hooks/useFeatureData';

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTH_FORMAT = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric' });

function dayKey(value) {
  const date = value instanceof Date ? value : new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function makeCalendarDays(month) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (firstDay.getDay() + 6) % 7;
  const start = new Date(month.getFullYear(), month.getMonth(), 1 - offset);
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

export default function Calendario() {
  const { user } = useAuth();
  const isAdmin = user?.rol === 'admin';
  const isTeacher = user?.rol === 'docente';
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [courseId, setCourseId] = useState('');
  const [activityType, setActivityType] = useState('tarea');
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDay, setSelectedDay] = useState(() => dayKey(new Date()));
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const loadAgenda = async () => {
    const [activitiesResult, eventsResult, deliveriesResult] = await Promise.all([
      isAdmin ? Promise.resolve({ ok: true, data: [] }) : calendarService.list(),
      calendarService.listEvents(),
      user?.rol === 'estudiante'
        ? gradeService.listDeliveries()
        : Promise.resolve({ ok: true, data: [] }),
    ]);
    const failedResult = [activitiesResult, eventsResult, deliveriesResult].find(result => !result.ok);
    if (failedResult) return { ok: false, error: failedResult.error };

    const deliveriesByActivity = new Map(
      deliveriesResult.data.map(delivery => [delivery.actividad_id, delivery]),
    );
    const activityItems = activitiesResult.data
      .filter(activity => activity.publicado !== false)
      .map(activity => {
        const delivery = deliveriesByActivity.get(activity.id);
        return {
          ...activity,
          fecha: activity.fecha_limite,
          kind: 'actividad',
          status: delivery?.estado === 'calificada'
            ? 'Calificada'
            : delivery
              ? 'Entregada'
              : 'Pendiente',
        };
      });
    const items = [
      ...activityItems,
      ...eventsResult.data.map(event => ({ ...event, fecha: event.fecha_limite, kind: 'evento' })),
    ].sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
    return { ok: true, data: items };
  };
  const { data: agenda, loading, error, warning, reload } = useFeatureData(
    loadAgenda,
    [user?.id, user?.rol],
    'calendar:agenda',
  );
  const { data: courses } = useFeatureData(
    () => isTeacher ? courseService.list() : Promise.resolve({ ok: true, data: [] }),
    [user?.id, isTeacher],
    'calendar:teacher-courses',
  );
  const teacherCourses = isTeacher ? getVisibleCoursesForUser(courses, user) : [];
  const agendaByDay = useMemo(() => agenda.reduce((grouped, item) => {
    const key = dayKey(item.fecha);
    grouped.set(key, [...(grouped.get(key) || []), item]);
    return grouped;
  }, new Map()), [agenda]);
  const days = makeCalendarDays(month);
  const selectedItems = agendaByDay.get(selectedDay) || [];
  const upcomingItems = agenda.filter(item => dayKey(item.fecha) >= dayKey(new Date())).slice(0, 5);
  const monthLabel = MONTH_FORMAT.format(month);

  const changeMonth = delta => {
    const nextMonth = new Date(month.getFullYear(), month.getMonth() + delta, 1);
    setMonth(nextMonth);
    setSelectedDay(dayKey(nextMonth));
  };

  const createEntry = async event => {
    event.preventDefault();
    setActionError('');
    setActionMessage('');
    const entryDate = new Date(date);
    if (!title.trim() || !date || Number.isNaN(entryDate.getTime())) {
      setActionError('Escribe un título y una fecha válida.');
      return;
    }

    setBusy(true);
    const result = isAdmin
      ? await calendarService.createEvent({
          institutionId: user.institucion_id,
          title,
          date: entryDate.toISOString(),
        })
      : await activityService.create({
          courseId: courseId || teacherCourses[0]?.id,
          type: activityType,
          title,
          instructions: '',
          dueAt: entryDate.toISOString(),
          weightPct: 0,
        });
    setBusy(false);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    setTitle('');
    setDate('');
    setActionMessage(isAdmin ? 'Evento institucional agregado al calendario.' : 'Actividad publicada para el curso.');
    announce(isAdmin ? 'Evento agregado al calendario' : 'Actividad publicada');
    await reload();
  };

  const removeEvent = async item => {
    setActionError('');
    setActionMessage('');
    setBusy(true);
    const result = await calendarService.removeEvent(item.id);
    setBusy(false);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    setActionMessage(`Se eliminó el evento “${item.titulo}”.`);
    await reload();
  };

  return (
    <AppLayout>
      <header className="calendar-page-header">
        <div className="calendar-page-heading-icon" aria-hidden="true"><CalendarDays size={25} /></div>
        <div>
          <h1 id="page-heading" tabIndex={-1}>Calendario</h1>
          <p>{isAdmin ? 'Eventos institucionales para toda la comunidad.' : 'Eventos y actividades de tus cursos.'}</p>
        </div>
      </header>

      {warning && <div className="alert alert-warn" role="status">{warning}</div>}
      {(error || actionError) && <div className="alert alert-error" role="alert">{actionError || error}</div>}
      {actionMessage && <div className="alert alert-success" role="status">{actionMessage}</div>}

      {(isAdmin || isTeacher) && (
        <form className="calendar-create-card" onSubmit={createEntry} aria-labelledby="create-event-title">
          <div className="calendar-create-icon" aria-hidden="true">{isAdmin ? <CalendarPlus size={22} /> : <Activity size={22} />}</div>
          <div className="calendar-create-copy">
            <h2 id="create-event-title">{isAdmin ? 'Nuevo evento institucional' : 'Publicar actividad desde el calendario'}</h2>
            <p>{isAdmin ? 'El evento aparecerá a estudiantes y docentes.' : 'La actividad se mostrará a estudiantes del curso seleccionado.'}</p>
          </div>
          <div className="calendar-event-fields">
            {isTeacher && (
              <>
                <label className="form-group">
                  <span className="form-label">Curso</span>
                  <select className="form-input" required value={courseId || teacherCourses[0]?.id || ''} onChange={event => setCourseId(event.target.value)}>
                    {teacherCourses.map(course => <option key={course.id} value={course.id}>{course.titulo}</option>)}
                  </select>
                </label>
                <label className="form-group">
                  <span className="form-label">Tipo</span>
                  <select className="form-input" value={activityType} onChange={event => setActivityType(event.target.value)}>
                    <option value="tarea">Tarea</option>
                    <option value="evaluacion">Evaluación</option>
                  </select>
                </label>
              </>
            )}
            <label className="form-group">
              <span className="form-label">{isAdmin ? 'Nombre del evento' : 'Nombre de la actividad'}</span>
              <input className="form-input" maxLength={200} required value={title} onChange={event => setTitle(event.target.value)} />
            </label>
            <label className="form-group">
              <span className="form-label">Fecha y hora</span>
              <input type="datetime-local" className="form-input" required value={date} onChange={event => setDate(event.target.value)} />
            </label>
            <button type="submit" className="btn btn-primary" disabled={busy || (isTeacher && teacherCourses.length === 0)}>
              <CalendarPlus size={16} aria-hidden="true" /> {busy ? 'Guardando…' : isAdmin ? 'Agregar evento' : 'Publicar actividad'}
            </button>
          </div>
        </form>
      )}

      {loading && <div className="card" role="status" aria-live="polite">Cargando agenda…</div>}
      {!loading && !error && (
        <div className="calendar-layout">
          <section className="calendar-month-card" aria-labelledby="calendar-month-title">
            <div className="calendar-month-toolbar">
              <div>
                <p className="calendar-month-kicker">Agenda académica</p>
                <h2 id="calendar-month-title">{monthLabel}</h2>
              </div>
              <div className="calendar-month-controls">
                <button type="button" className="btn btn-icon" aria-label="Mes anterior" onClick={() => changeMonth(-1)}><ChevronLeft size={18} aria-hidden="true" /></button>
                <button type="button" className="btn btn-secondary calendar-today-button" onClick={() => {
                  const today = new Date();
                  setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
                  setSelectedDay(dayKey(today));
                }}>Hoy</button>
                <button type="button" className="btn btn-icon" aria-label="Mes siguiente" onClick={() => changeMonth(1)}><ChevronRight size={18} aria-hidden="true" /></button>
              </div>
            </div>
            <div className="calendar-grid" role="group" aria-label={`Calendario de ${monthLabel}`}>
              {WEEKDAYS.map(day => <div className="calendar-weekday" key={day}>{day}</div>)}
              {days.map(dateItem => {
                const key = dayKey(dateItem);
                const items = agendaByDay.get(key) || [];
                const isCurrentMonth = dateItem.getMonth() === month.getMonth();
                const isToday = key === dayKey(new Date());
                return (
                  <button
                    type="button"
                    key={key}
                    data-day={key}
                    tabIndex={selectedDay === key ? 0 : -1}
                    className={`calendar-day${isCurrentMonth ? '' : ' is-outside'}${isToday ? ' is-today' : ''}${selectedDay === key ? ' is-selected' : ''}${items.length ? ' has-items' : ''}`}
                    aria-label={`${new Intl.DateTimeFormat('es-PE', { dateStyle: 'full' }).format(dateItem)}${items.length ? `, ${items.length} actividades o eventos` : ''}`}
                    aria-pressed={selectedDay === key}
                    onClick={() => {
                      setSelectedDay(key);
                      if (!isCurrentMonth) setMonth(new Date(dateItem.getFullYear(), dateItem.getMonth(), 1));
                    }}
                    onKeyDown={event => {
                      const movement = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
                      if (!movement) return;
                      event.preventDefault();
                      const nextDate = new Date(dateItem);
                      nextDate.setDate(nextDate.getDate() + movement);
                      const nextKey = dayKey(nextDate);
                      setSelectedDay(nextKey);
                      setMonth(new Date(nextDate.getFullYear(), nextDate.getMonth(), 1));
                      window.requestAnimationFrame(() => document.querySelector(`[data-day="${nextKey}"]`)?.focus());
                    }}
                  >
                    <span>{dateItem.getDate()}</span>
                    {items.length > 0 && <span className="calendar-day-dots" aria-hidden="true"><i /><i className={items.some(item => item.kind === 'evento') ? 'is-event' : ''} /></span>}
                  </button>
                );
              })}
            </div>
            <div className="calendar-legend">
              <span><i className="calendar-legend-activity" /> Actividad</span>
              <span><i className="calendar-legend-event" /> Evento institucional</span>
            </div>
          </section>

          <aside className="calendar-side-panel" aria-label="Resumen de agenda">
            <section className="calendar-selected-panel" aria-labelledby="selected-day-title">
              <p className="calendar-month-kicker">Día seleccionado</p>
              <h2 id="selected-day-title">{new Intl.DateTimeFormat('es-PE', { dateStyle: 'full' }).format(new Date(`${selectedDay}T12:00:00`))}</h2>
              {selectedItems.length ? (
                <ul className="calendar-side-list">
                  {selectedItems.map(item => (
                    <li key={`${item.kind}:${item.id}`} className={`calendar-side-item calendar-side-item--${item.kind}`}>
                      <span className="calendar-side-item-icon" aria-hidden="true">{item.kind === 'actividad' ? <ClipboardCheck size={17} /> : <CalendarClock size={17} />}</span>
                      <div>
                        <span className="chip chip-neutral">{item.kind === 'actividad' ? item.tipo === 'evaluacion' ? 'Evaluación' : 'Tarea' : 'Evento'}</span>
                        <h3>{item.titulo}</h3>
                        <p>{item.cursos?.titulo || 'Toda la institución'}</p>
                        {user?.rol === 'estudiante' && item.kind === 'actividad' && <span className={`chip ${item.status === 'Pendiente' ? 'chip-warn' : 'chip-success'}`}>{item.status}</span>}
                        {isAdmin && item.kind === 'evento' && <button type="button" className="btn btn-ghost calendar-remove-event" disabled={busy} onClick={() => removeEvent(item)}><Trash2 size={14} aria-hidden="true" /> Eliminar</button>}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <p className="calendar-empty-day">No hay actividades ni eventos en este día.</p>}
            </section>

            <section className="calendar-upcoming-panel" aria-labelledby="upcoming-title">
              <div className="calendar-side-heading">
                <CalendarClock size={18} aria-hidden="true" />
                <h2 id="upcoming-title">Próximamente</h2>
              </div>
              {upcomingItems.length ? (
                <ul className="calendar-upcoming-list">
                  {upcomingItems.map(item => (
                    <li key={`upcoming:${item.kind}:${item.id}`}>
                      <time dateTime={item.fecha}>{new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' }).format(new Date(item.fecha))}</time>
                      <span><strong>{item.titulo}</strong><small>{item.cursos?.titulo || (item.kind === 'evento' ? 'Toda la institución' : '')}</small>
                        {user?.rol === 'estudiante' && item.kind === 'actividad' && <small>{item.status}</small>}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <p className="calendar-empty-day">No hay próximos eventos.</p>}
            </section>
          </aside>
        </div>
      )}
    </AppLayout>
  );
}
