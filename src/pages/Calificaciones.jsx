import { useState } from 'react';
import { Award, CheckCircle, Pencil, Search, Volume2 } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { useRetainedState } from '../context/PageDraftContext';
import { courseService } from '../features/courses/services/courseService';
import { assignmentService } from '../features/asignaciones/services/assignmentService';
import { gradeService } from '../features/calificaciones/services/gradeService';
import { getSubmissionExternalUrl } from '../features/actividades/services/submissionFiles';
import { useFeatureData } from '../shared/hooks/useFeatureData';

function getDeliveryFileUrl(delivery) {
  return delivery.archivo_signed_url || getSubmissionExternalUrl(delivery.archivo_url);
}

function getGradeTone(score, minimum, maximum) {
  if (score === null || score === undefined || !Number.isFinite(Number(score)) || maximum <= minimum) {
    return 'grade-score-badge--pending';
  }
  const progress = (Number(score) - minimum) / (maximum - minimum);
  if (progress < 0.55) return 'grade-score-badge--low';
  if (progress < 0.75) return 'grade-score-badge--medium';
  return 'grade-score-badge--high';
}

export default function Calificaciones() {
  const { user } = useAuth();
  const isAdmin = user?.rol === 'admin';
  const [studentSearch, setStudentSearch] = useRetainedState(`calificaciones:${user?.id}:studentSearch`, '');
  const [expandedStudents, setExpandedStudents] = useRetainedState(
    `calificaciones:${user?.id}:expandedStudents`,
    {},
  );
  const [gradeForms, setGradeForms] = useState({});
  const [editingGradeId, setEditingGradeId] = useState('');
  const [savingGradeId, setSavingGradeId] = useState('');
  const [gradeActionError, setGradeActionError] = useState('');
  const [gradeActionMessage, setGradeActionMessage] = useState('');
  const { data: courses, loading: coursesLoading, error: coursesError, warning: coursesWarning } = useFeatureData(
    () => isAdmin ? Promise.resolve({ ok: true, data: [] }) : courseService.list(),
    [user?.id, isAdmin],
    'grades:courses',
  );
  const { data: deliveries, loading, error, warning: deliveriesWarning, reload: reloadDeliveries } = useFeatureData(
    () => gradeService.listDeliveries(),
    [user?.id],
    'grades:deliveries',
  );
  const { data: quizAttempts, loading: quizzesLoading, error: quizzesError, warning: quizzesWarning } = useFeatureData(
    () => gradeService.listQuizAttempts(),
    [user?.id],
    'grades:quiz-attempts',
  );
  const { data: students, loading: studentsLoading, error: studentsError, warning: studentsWarning } = useFeatureData(
    () => isAdmin ? assignmentService.listStudents() : Promise.resolve({ ok: true, data: [] }),
    [user?.id, isAdmin],
    'grades:students',
  );
  const {
    data: gradeScale,
    loading: scaleLoading,
    error: scaleError,
  } = useFeatureData(
    () => ['docente', 'estudiante'].includes(user?.rol)
      ? gradeService.getScale()
      : Promise.resolve({ ok: true, data: { nota_min: 0, nota_max: 20 } }),
    [user?.id, user?.rol],
    'grades:scale',
  );
  const scaleMinimum = Number(gradeScale?.nota_min ?? 0);
  const scaleMaximum = Number(gradeScale?.nota_max ?? 20);

  const ownDeliveries = deliveries.filter(delivery =>
    delivery.estudiante_id === user?.id
  );
  const normalizedSearch = studentSearch.trim().toLocaleLowerCase();
  const filteredStudents = students.filter(student =>
    student.nombre?.toLocaleLowerCase().includes(normalizedSearch)
  );
  const pageLoading = isAdmin
    ? loading || quizzesLoading || studentsLoading
    : loading || quizzesLoading || coursesLoading || (['docente', 'estudiante'].includes(user?.rol) && scaleLoading);
  const pageError = isAdmin
    ? error || quizzesError || studentsError
    : error || quizzesError || coursesError || (['docente', 'estudiante'].includes(user?.rol) ? scaleError : '');
  const pageWarning = [coursesWarning, deliveriesWarning, quizzesWarning, studentsWarning].filter(Boolean).join(' ');

  const handleGrade = async (event, delivery) => {
    event.preventDefault();
    const form = gradeForms[delivery.id] || {
      note: delivery.nota ?? '',
      comment: delivery.comentario || '',
    };
    const note = Number(form.note);
    if (!Number.isFinite(note) || note < scaleMinimum || note > scaleMaximum) {
      setGradeActionError(`La nota debe estar entre ${scaleMinimum} y ${scaleMaximum}.`);
      setGradeActionMessage('');
      return;
    }

    setGradeActionError('');
    setGradeActionMessage('');
    setSavingGradeId(delivery.id);
    const result = await gradeService.grade(delivery.id, note, form.comment);
    setSavingGradeId('');
    if (!result.ok) {
      setGradeActionError(result.error);
      return;
    }
    setEditingGradeId('');
    setGradeForms(current => {
      const updated = { ...current };
      delete updated[delivery.id];
      return updated;
    });
    setGradeActionMessage(`Se guardó la nota de ${delivery.usuarios?.nombre || 'la entrega'}.`);
    await reloadDeliveries();
  };

  return (
    <AppLayout>
      <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.6875rem', fontWeight: 800, marginBottom: 6 }}>Calificaciones</h1>
      <p style={{ color: 'var(--text-sec)', marginBottom: 24 }}>
        {isAdmin
          ? 'Consulta estudiantes y revisa sus calificaciones. Esta vista es solo de lectura.'
          : user?.rol === 'docente'
            ? 'Entregas y notas de tus cursos asignados.'
            : 'Notas, retroalimentación y promedio por curso.'}
      </p>
      {pageWarning && <div className="alert alert-warn" role="status">{pageWarning}</div>}
      {gradeActionError && <div className="alert alert-error" role="alert">{gradeActionError}</div>}
      {gradeActionMessage && <div className="alert alert-success" role="status">{gradeActionMessage}</div>}
      {isAdmin && (
        <div style={{ position: 'relative', maxWidth: 420, marginBottom: 20 }}>
          <Search size={16} aria-hidden="true" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-sec)', pointerEvents: 'none' }} />
          <input
            type="search"
            className="form-input"
            value={studentSearch}
            onChange={event => setStudentSearch(event.target.value)}
            placeholder="Buscar estudiante…"
            aria-label="Buscar estudiante"
            style={{ paddingLeft: 38 }}
          />
        </div>
      )}
      {pageLoading && <div className="card" role="status" aria-live="polite">Cargando calificaciones…</div>}
      {pageError && <div className="alert alert-error" role="alert">{pageError}</div>}
      {!pageLoading && !pageError && isAdmin && (
        filteredStudents.length === 0 ? (
          <div className="empty-state">
            <p style={{ fontWeight: 700 }}>{students.length === 0 ? 'No hay estudiantes activos' : 'No se encontraron estudiantes'}</p>
            <p style={{ color: 'var(--text-sec)' }}>Prueba con otro nombre.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {filteredStudents.map(student => {
              const studentDeliveries = deliveries.filter(delivery => delivery.estudiante_id === student.id);
              const studentQuizAttempts = quizAttempts.filter(attempt => attempt.estudiante_id === student.id);
              const gradedCount = studentDeliveries.filter(delivery => delivery.nota !== null).length;
              return (
                <details
                  key={student.id}
                  className="card student-grade-accordion"
                  open={Boolean(expandedStudents[student.id])}
                  onToggle={event => {
                    const isOpen = event.currentTarget.open;
                    setExpandedStudents(current => (
                      current[student.id] === isOpen
                        ? current
                        : { ...current, [student.id]: isOpen }
                    ));
                  }}
                >
                  <summary className="student-grade-summary">
                    <span className="student-grade-name">{student.nombre}</span>
                    <span className="student-grade-counts">
                      <span>{gradedCount} calificadas</span>
                      <span>{studentDeliveries.length} entregas</span>
                      <span>{studentQuizAttempts.length} evaluaciones</span>
                    </span>
                  </summary>
                  <div className="student-grade-details">
                    {studentDeliveries.length === 0 && studentQuizAttempts.length === 0 ? (
                      <p style={{ color: 'var(--text-sec)' }}>Este estudiante aún no tiene entregas.</p>
                    ) : null}
                    {studentDeliveries.length > 0 && (
                      <div className="grade-table-scroll">
                        <table className="data-table grade-table admin-grade-table">
                          <caption>Actividades y notas de {student.nombre}</caption>
                          <thead>
                            <tr>
                              <th scope="col">Curso</th>
                              <th scope="col">Actividad</th>
                              <th scope="col">Estado</th>
                              <th scope="col">Nota</th>
                              <th scope="col">Retroalimentación</th>
                            </tr>
                          </thead>
                          <tbody>
                            {studentDeliveries.map(delivery => (
                              <tr key={delivery.id}>
                                <td>{delivery.actividades?.cursos?.titulo || 'Curso'}</td>
                                <th scope="row">{delivery.actividades?.titulo || 'Actividad'}</th>
                                <td>{delivery.estado}</td>
                                <td>{delivery.nota === null || delivery.nota === undefined ? 'Pendiente' : `${delivery.nota}`}</td>
                                <td className="grade-table-feedback">
                                  {delivery.comentario}
                                  {delivery.estado === 'calificada' && (
                                    <span className="grade-table-meta">
                                      Calificado por {delivery.calificador?.nombre || 'Docente no registrado'}
                                      {delivery.calificada_en ? ` · ${new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(new Date(delivery.calificada_en))}` : ''}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    {studentQuizAttempts.length > 0 && (
                      <section className="grade-table-scroll" aria-label={`Evaluaciones de ${student.nombre}`}>
                        <table className="data-table grade-table admin-grade-table">
                          <caption>Cuestionarios de {student.nombre}</caption>
                          <thead>
                            <tr><th scope="col">Curso</th><th scope="col">Cuestionario</th><th scope="col">Resultado</th><th scope="col">Fecha</th></tr>
                          </thead>
                          <tbody>
                            {studentQuizAttempts.map(attempt => (
                              <tr key={attempt.id}>
                                <td>{attempt.cuestionarios?.cursos?.titulo || 'Curso'}</td>
                                <th scope="row">{attempt.cuestionarios?.titulo || 'Cuestionario'}</th>
                                <td>{attempt.puntaje_pct}% · {attempt.aprobado ? 'Aprobado' : 'No aprobado'}</td>
                                <td>{attempt.realizado_en ? new Date(attempt.realizado_en).toLocaleDateString('es-PE') : '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </section>
                    )}
                  </div>
                </details>
              );
            })}
          </div>
        )
      )}
      {!pageLoading && !pageError && !isAdmin && (
        user?.rol === 'docente' ? (
          deliveries.length === 0 && quizAttempts.length === 0 ? (
            <div className="empty-state"><p style={{ fontWeight: 700 }}>No hay entregas por calificar</p><p style={{ color: 'var(--text-sec)' }}>Las nuevas entregas aparecerán aquí.</p></div>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {deliveries.map(delivery => {
                const fileUrl = getDeliveryFileUrl(delivery);
                return (
                <article key={delivery.id} className="card">
                  <h2 style={{ fontWeight: 800, marginBottom: 6 }}>{delivery.actividades?.titulo || 'Actividad'}</h2>
                  <p style={{ color: 'var(--text-sec)' }}>{delivery.usuarios?.nombre || 'Estudiante'} · Estado: {delivery.estado}</p>
                  {delivery.nota !== null && delivery.estado !== 'calificada' && <p style={{ marginTop: 8, fontWeight: 800 }}>Nota: {delivery.nota}</p>}
                  {delivery.respuestas?.texto && <p style={{ marginTop: 10, whiteSpace: 'pre-wrap' }}>{delivery.respuestas.texto}</p>}
                  {delivery.respuestas?.url && <p style={{ marginTop: 8 }}><a href={delivery.respuestas.url} target="_blank" rel="noreferrer">Abrir enlace de entrega</a></p>}
                  {fileUrl && <p style={{ marginTop: 8 }}><a href={fileUrl} target="_blank" rel="noreferrer">Abrir archivo entregado</a></p>}
                  {delivery.estado === 'calificada' && editingGradeId !== delivery.id ? (
                    <div className="grade-status-card" role="status" aria-label="Estado de calificación">
                      <span className="grade-status-icon"><CheckCircle size={22} aria-hidden="true" /></span>
                      <div className="grade-status-content">
                        <strong>Actividad calificada</strong>
                        <span className={`grade-score-badge ${getGradeTone(delivery.nota, scaleMinimum, scaleMaximum)}`}>
                          Nota: {delivery.nota} / {scaleMaximum}
                        </span>
                        {delivery.comentario && <p>{delivery.comentario}</p>}
                        {delivery.calificada_en && <span className="grade-status-date">Calificada el {new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(new Date(delivery.calificada_en))}</span>}
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        aria-label={`Editar calificación de ${delivery.usuarios?.nombre || 'estudiante'} para ${delivery.actividades?.titulo || 'actividad'}`}
                        onClick={() => setEditingGradeId(delivery.id)}
                      >
                        <Pencil size={15} aria-hidden="true" /> Editar nota
                      </button>
                    </div>
                  ) : (
                    <form className="grade-form" onSubmit={event => handleGrade(event, delivery)}>
                      <label className="form-group">
                        <span className="form-label">Nota ({scaleMinimum}–{scaleMaximum})</span>
                        <input
                          type="number"
                          className="form-input"
                          min={scaleMinimum}
                          max={scaleMaximum}
                          step="0.01"
                          required
                          value={gradeForms[delivery.id]?.note ?? delivery.nota ?? ''}
                          onChange={event => setGradeForms(current => ({
                            ...current,
                            [delivery.id]: {
                              note: event.target.value,
                              comment: current[delivery.id]?.comment ?? delivery.comentario ?? '',
                            },
                          }))}
                        />
                      </label>
                      <label className="form-group">
                        <span className="form-label">Retroalimentación</span>
                        <textarea
                          className="form-input"
                          rows={2}
                          value={gradeForms[delivery.id]?.comment ?? delivery.comentario ?? ''}
                          onChange={event => setGradeForms(current => ({
                            ...current,
                            [delivery.id]: {
                              note: current[delivery.id]?.note ?? delivery.nota ?? '',
                              comment: event.target.value,
                            },
                          }))}
                        />
                      </label>
                      <div className="grade-form-actions">
                        <button className="btn btn-primary" type="submit" disabled={savingGradeId === delivery.id}>
                          {savingGradeId === delivery.id ? 'Guardando…' : delivery.estado === 'calificada' ? 'Guardar cambios' : 'Calificar entrega'}
                        </button>
                        {delivery.estado === 'calificada' && (
                          <button
                            className="btn btn-secondary"
                            type="button"
                            disabled={savingGradeId === delivery.id}
                            onClick={() => {
                              setGradeForms(current => ({
                                ...current,
                                [delivery.id]: {
                                  note: delivery.nota ?? '',
                                  comment: delivery.comentario || '',
                                },
                              }));
                              setEditingGradeId('');
                            }}
                          >
                            Cancelar
                          </button>
                        )}
                      </div>
                    </form>
                  )}
                </article>
                );
              })}
              {quizAttempts.length > 0 && (
                <section className="card" aria-labelledby="teacher-quiz-results">
                  <h2 id="teacher-quiz-results" style={{ fontWeight: 800, marginBottom: 12 }}>Resultados de cuestionarios</h2>
                  {quizAttempts.map(attempt => (
                    <article key={attempt.id} style={{ borderTop: '1px solid var(--border)', paddingTop: 10, marginTop: 10 }}>
                      <h3 style={{ fontWeight: 700 }}>{attempt.cuestionarios?.titulo || 'Cuestionario'}</h3>
                      <p style={{ color: 'var(--text-sec)' }}>{attempt.usuarios?.nombre || 'Estudiante'} · {attempt.cuestionarios?.cursos?.titulo || 'Curso'}</p>
                      <p style={{ marginTop: 4, fontWeight: 700 }}>{attempt.puntaje_pct}% · {attempt.aprobado ? 'Aprobado' : 'No aprobado'}</p>
                    </article>
                  ))}
                </section>
              )}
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
              const courseQuizAttempts = quizAttempts.filter(attempt =>
                attempt.estudiante_id === user?.id && attempt.cuestionarios?.curso_id === course.id
              );
              return (
                <section key={course.id} className="card" aria-labelledby={`course-${course.id}`}>
                  <h2 id={`course-${course.id}`} style={{ fontWeight: 800, marginBottom: 10 }}>{course.titulo}</h2>
                  {courseDeliveries.length === 0 && courseQuizAttempts.length === 0 ? (
                    <p style={{ color: 'var(--text-sec)' }}>Aún no hay calificaciones ni evaluaciones registradas.</p>
                  ) : (
                    <div className="grade-table-scroll">
                      <div className="grade-score-legend" aria-label="Leyenda de colores de las notas">
                        <span><span className="grade-score-badge grade-score-badge--low">Bajo</span> menos del 55% de la escala</span>
                        <span><span className="grade-score-badge grade-score-badge--medium">Medio</span> del 55% al 74%</span>
                        <span><span className="grade-score-badge grade-score-badge--high">Alto</span> 75% o más</span>
                      </div>
                      <table className="data-table grade-table">
                        <caption>Calificaciones registradas en {course.titulo}</caption>
                        <thead>
                          <tr>
                            <th scope="col">Actividad</th>
                            <th scope="col">Tipo</th>
                            <th scope="col">Estado</th>
                            <th scope="col">Nota</th>
                            <th scope="col">Retroalimentación</th>
                            <th scope="col">Archivo</th>
                          </tr>
                        </thead>
                        <tbody>
                          {courseDeliveries.map(delivery => {
                            const fileUrl = getDeliveryFileUrl(delivery);
                            return (
                              <tr key={delivery.id}>
                                <th scope="row">{delivery.actividades?.titulo || 'Actividad'}</th>
                                <td>Actividad</td>
                                <td>{delivery.nota === null || delivery.nota === undefined ? 'Pendiente' : 'Calificada'}</td>
                                <td>
                                  <span className={`grade-score-badge ${getGradeTone(delivery.nota, scaleMinimum, scaleMaximum)}`}>
                                    {delivery.nota === null || delivery.nota === undefined ? 'Pendiente' : `${delivery.nota} / ${scaleMaximum}`}
                                  </span>
                                </td>
                                <td className="grade-table-feedback">
                                  {delivery.comentario && <p>{delivery.comentario}</p>}
                                  {delivery.comentario_audio_url && (
                                    <>
                                      <audio controls preload="none" aria-label="Comentario de audio del docente">
                                        <source src={delivery.comentario_audio_url} />
                                        <track kind="captions" />
                                      </audio>
                                      <span className="sr-only"><Volume2 aria-hidden="true" /> Comentario disponible en audio</span>
                                    </>
                                  )}
                                  {!delivery.comentario && !delivery.comentario_audio_url && '—'}
                                </td>
                                <td>{fileUrl ? <a href={fileUrl} target="_blank" rel="noreferrer">Abrir entrega</a> : '—'}</td>
                              </tr>
                            );
                          })}
                          {courseQuizAttempts.map(attempt => (
                            <tr key={attempt.id}>
                              <th scope="row">{attempt.cuestionarios?.titulo || 'Cuestionario'}</th>
                              <td>Cuestionario</td>
                              <td>{attempt.aprobado ? 'Aprobado' : 'No aprobado'}</td>
                              <td>
                                <span className={`grade-score-badge ${getGradeTone(attempt.puntaje_pct, 0, 100)}`}>
                                  {attempt.puntaje_pct}%
                                </span>
                              </td>
                              <td className="grade-table-feedback">—</td>
                              <td>—</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )
      )}
    </AppLayout>
  );
}
