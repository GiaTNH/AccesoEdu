import { useEffect, useRef, useState } from 'react';
import { CalendarClock, CheckCircle, ClipboardCheck, Download, Paperclip, Pencil, Plus, Send, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AppLayout, announce } from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { activityService } from '../features/actividades/services/activityService';
import { getOptionLetter } from '../features/actividades/utils/questionOptions';
import { courseService } from '../features/courses/services/courseService';
import { getVisibleCoursesForUser } from '../features/courses/utils/courseVisibility';
import { gradeService } from '../features/calificaciones/services/gradeService';
import { getSubmissionExternalUrl, SUBMISSION_FILE_ACCEPT } from '../features/actividades/services/submissionFiles';
import { ACTIVITY_ATTACHMENT_ACCEPT } from '../features/actividades/services/activityAttachments';
import { useFeatureData } from '../shared/hooks/useFeatureData';

function formatDate(value) {
  if (!value) return 'Sin fecha límite';
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'full', timeStyle: 'short' }).format(new Date(value));
}

function toLocalDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default function Tareas() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isTeacher = user?.rol === 'docente';
  const [form, setForm] = useState({
    courseId: '',
    title: '',
    instructions: '',
    dueAt: '',
    type: 'tarea',
    weightPct: '0',
    file: null,
  });
  const [editingActivityId, setEditingActivityId] = useState('');
  const [editForm, setEditForm] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState(false);
  const [submittingActivity, setSubmittingActivity] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [actionWarning, setActionWarning] = useState('');
  const [showReviewedActivities, setShowReviewedActivities] = useState(false);
  const [submissionFileInputVersion, setSubmissionFileInputVersion] = useState(0);
  const [createFileInputVersion, setCreateFileInputVersion] = useState(0);
  const reviewedTriggerRef = useRef(null);
  const reviewedDialogRef = useRef(null);
  const [quizDraft, setQuizDraft] = useState({
    title: '',
    timeLimitMinutes: 30,
    minimumScore: 50,
    questions: [{ text: '', type: 'opcion_unica', options: ['', ''], correctIndex: 0 }],
  });

  const {
    data: courses,
    loading: coursesLoading,
    error: coursesError,
    warning: coursesWarning,
  } = useFeatureData(
    () => courseService.list(),
    [user?.id],
    'courses:list',
  );
  const visibleCourses = getVisibleCoursesForUser(courses, user);
  const selectedCourseId = visibleCourses.some(course => course.id === form.courseId)
    ? form.courseId
    : visibleCourses[0]?.id || '';
  const courseIds = visibleCourses.map(course => course.id);
  const {
    data: activities,
    loading: activitiesLoading,
    error: activitiesError,
    warning: activitiesWarning,
    reload: reloadActivities,
  } = useFeatureData(
    () => activityService.listByCourses(courseIds),
    [user?.id, courseIds],
    'activities:list',
  );
  const {
    data: quizzes,
    loading: quizzesLoading,
    error: quizzesError,
    warning: quizzesWarning,
  } = useFeatureData(
    () => isTeacher ? Promise.resolve({ ok: true, data: [] }) : activityService.listQuizzesByCourses(courseIds),
    [user?.id, isTeacher, courseIds],
    'quizzes:list',
  );
  const {
    data: deliveries,
    loading: deliveriesLoading,
    error: deliveriesError,
    warning: deliveriesWarning,
    reload: reloadDeliveries,
  } = useFeatureData(
    () => gradeService.listDeliveries(),
    [user?.id],
    'activities:deliveries',
  );

  const loading = coursesLoading || activitiesLoading || quizzesLoading || deliveriesLoading;
  const pageError = coursesError || activitiesError || quizzesError || deliveriesError;
  const pageWarning = [coursesWarning, activitiesWarning, quizzesWarning, deliveriesWarning].filter(Boolean).join(' ');
  const deliveryByActivity = new Map(deliveries.map(delivery => [delivery.actividad_id, delivery]));
  const reviewedByCourse = visibleCourses.map(course => ({
    course,
    activities: activities.filter(activity => activity.curso_id === course.id
      && deliveries.some(delivery => delivery.actividad_id === activity.id && delivery.estado === 'calificada')),
  })).filter(group => group.activities.length > 0);

  useEffect(() => {
    if (!showReviewedActivities) return undefined;
    const dialog = reviewedDialogRef.current;
    const trigger = reviewedTriggerRef.current;
    const closeButton = dialog?.querySelector('[data-dialog-close]');
    closeButton?.focus();
    const handleKeyDown = event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setShowReviewedActivities(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = Array.from(dialog?.querySelectorAll(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ) || []);
      if (!focusable.length) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (trigger?.isConnected) trigger.focus();
    };
  }, [showReviewedActivities]);

  const createActivity = async event => {
    event.preventDefault();
    setActionError('');
    setActionMessage('');
    if (!selectedCourseId || !form.title.trim() || !form.dueAt) {
      setActionError('Selecciona el curso y completa el título y la fecha límite.');
      return;
    }
    const dueDate = new Date(form.dueAt);
    if (Number.isNaN(dueDate.getTime())) {
      setActionError('La fecha límite no es válida.');
      return;
    }

    setBusy(true);
    const result = await activityService.create({
      courseId: selectedCourseId,
      institutionId: user?.institucion_id,
      type: form.type,
      title: form.title,
      instructions: form.instructions,
      dueAt: dueDate.toISOString(),
      weightPct: form.weightPct,
      file: form.file,
    });
    setBusy(false);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    setActionMessage(`${form.type === 'evaluacion' ? 'Evaluación' : 'Tarea'} publicada en ${visibleCourses.find(course => course.id === selectedCourseId)?.titulo || 'el curso'}.`);
    setForm(current => ({ ...current, title: '', instructions: '', dueAt: '', weightPct: '0', file: null }));
    setCreateFileInputVersion(version => version + 1);
    announce('Actividad publicada');
    await reloadActivities();
  };

  const startEditingActivity = activity => {
    setActionError('');
    setActionMessage('');
    setEditingActivityId(activity.id);
    setEditForm({
      type: activity.tipo,
      title: activity.titulo,
      instructions: activity.instrucciones || '',
      dueAt: toLocalDateTime(activity.fecha_limite),
      weightPct: String(activity.peso_pct ?? 0),
      file: null,
      removeAttachment: false,
    });
  };

  const updateActivity = async (event, activity) => {
    event.preventDefault();
    if (!editForm) return;
    setActionError('');
    setActionMessage('');
    setActionWarning('');
    setBusy(true);
    const result = await activityService.update(activity.id, {
      ...editForm,
      courseId: activity.curso_id,
      institutionId: user?.institucion_id,
      previousAttachment: activity.archivo_url,
    });
    setBusy(false);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    setEditingActivityId('');
    setEditForm(null);
    setActionMessage(`Se actualizó “${activity.titulo}”.`);
    setActionWarning(result.warning || '');
    announce('Actividad actualizada');
    await reloadActivities();
  };

  const createQuiz = async event => {
    event.preventDefault();
    setActionError('');
    setActionMessage('');
    setBusy(true);
    const result = await activityService.createQuiz({
      courseId: selectedCourseId,
      title: quizDraft.title,
      timeLimitMinutes: Number(quizDraft.timeLimitMinutes),
      minimumScore: Number(quizDraft.minimumScore),
      questions: quizDraft.questions,
    });
    setBusy(false);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    setQuizDraft({
      title: '',
      timeLimitMinutes: 30,
      minimumScore: 50,
      questions: [{ text: '', type: 'opcion_unica', options: ['', ''], correctIndex: 0 }],
    });
    setActionMessage('Cuestionario creado correctamente.');
    announce('Cuestionario creado');
    await reloadActivities();
  };

  const submitActivity = async activity => {
    const draft = drafts[activity.id] || {};
    if (!draft.text?.trim() && !draft.url?.trim() && !draft.file) {
      setActionError('Escribe una respuesta, agrega un enlace o adjunta un archivo.');
      return;
    }
    if (draft.url?.trim()) {
      try {
        const url = new URL(draft.url.trim());
        if (!['http:', 'https:'].includes(url.protocol)) throw new Error('scheme');
      } catch {
        setActionError('El enlace de la entrega debe comenzar con http:// o https://.');
        return;
      }
    }

    setActionError('');
    setActionMessage('');
    setActionWarning('');
    setSubmittingActivity(activity.id);
    const delivery = deliveryByActivity.get(activity.id);
    let result;
    try {
      result = await activityService.submit(activity.id, {
        texto: draft.text?.trim() || '',
        url: draft.url?.trim() || '',
      }, {
        file: draft.file,
        institutionId: user?.institucion_id,
        courseId: activity.curso_id,
        userId: user?.id,
        previousFilePath: delivery?.archivo_url || null,
      });
    } catch (submitError) {
      setSubmittingActivity('');
      setActionError(submitError instanceof Error ? submitError.message : 'No se pudo enviar la actividad.');
      return;
    }
    setSubmittingActivity('');
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    setActionMessage(`Se envió la entrega de “${activity.titulo}”.`);
    setActionWarning(result.warning || '');
    setDrafts(current => ({
      ...current,
      [activity.id]: { ...(current[activity.id] || draft), file: null },
    }));
    setSubmissionFileInputVersion(version => version + 1);
    announce('Tarea enviada');
    await reloadDeliveries();
  };

  return (
    <AppLayout>
      <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.6875rem', fontWeight: 800, marginBottom: 6 }}>
        {isTeacher ? 'Tareas y evaluaciones' : 'Mis tareas y evaluaciones'}
      </h1>
      <p style={{ color: 'var(--text-sec)', marginBottom: 24 }}>
        {isTeacher ? 'Publica actividades para tus cursos y revisa las entregas.' : 'Consulta fechas límite y entrega tus respuestas desde aquí.'}
      </p>

      {pageWarning && <div className="alert alert-warn" role="status">{pageWarning}</div>}
      {(pageError || actionError) && <div className="alert alert-error" role="alert">{actionError || pageError}</div>}
      {actionMessage && <div className="alert alert-success" role="status">{actionMessage}</div>}
      {actionWarning && <div className="alert alert-warn" role="status">{actionWarning}</div>}
      {loading && <div className="card" role="status" aria-live="polite">Cargando actividades…</div>}

      {!loading && !pageError && visibleCourses.length === 0 && (
        <div className="empty-state">
          <ClipboardCheck size={32} aria-hidden="true" />
          <p style={{ fontWeight: 700 }}>{isTeacher ? 'No tienes cursos asignados' : 'Todavía no tienes cursos inscritos'}</p>
          <p style={{ color: 'var(--text-sec)' }}>
            {isTeacher
              ? 'Dirección debe asignarte a un curso para que puedas crear actividades.'
              : 'Cuando Dirección te matricule en un curso, las tareas y evaluaciones aparecerán aquí.'}
          </p>
        </div>
      )}

      {!loading && !pageError && isTeacher && visibleCourses.length > 0 && (
        <form className="card activity-create-form activity-create-form--activity" onSubmit={createActivity} aria-labelledby="create-activity-title">
          <header className="activity-create-header">
            <span className="activity-create-icon activity-create-icon--activity"><CalendarClock size={23} aria-hidden="true" /></span>
            <div>
              <h2 id="create-activity-title">Publicar actividad</h2>
              <p>La actividad aparecerá a estudiantes matriculados y se agregará al calendario del curso.</p>
            </div>
          </header>
          <div className="activity-form-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="activity-course">Curso</label>
              <select id="activity-course" className="form-input" value={selectedCourseId} onChange={event => setForm(current => ({ ...current, courseId: event.target.value }))}>
                {visibleCourses.map(course => <option key={course.id} value={course.id}>{course.titulo}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="activity-type">Tipo</label>
              <select id="activity-type" className="form-input" value={form.type} onChange={event => setForm(current => ({ ...current, type: event.target.value }))}>
                <option value="tarea">Tarea</option>
                <option value="evaluacion">Evaluación</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="activity-title">Título</label>
              <input id="activity-title" className="form-input" maxLength={200} required value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="activity-due-at">Fecha límite</label>
              <input id="activity-due-at" type="datetime-local" className="form-input" required value={form.dueAt} onChange={event => setForm(current => ({ ...current, dueAt: event.target.value }))} />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="activity-instructions">Instrucciones</label>
            <textarea id="activity-instructions" className="form-input" rows={4} value={form.instructions} onChange={event => setForm(current => ({ ...current, instructions: event.target.value }))} placeholder="Explica qué debe hacer el estudiante y qué debe incluir su entrega." />
          </div>
          <label className="form-group">
            <span className="form-label">Archivo adjunto (opcional)</span>
            <input
              key={createFileInputVersion}
              type="file"
              className="form-input"
              accept={ACTIVITY_ATTACHMENT_ACCEPT}
              onChange={event => setForm(current => ({ ...current, file: event.target.files?.[0] || null }))}
            />
            <span className="toggle-desc">PDF, documentos de Office o imágenes; máximo 10 MB.</span>
          </label>
          <div className="activity-create-footer">
            <p>Si usas calificación ponderada, distribuye los pesos de las actividades para que sumen 100%.</p>
            <label className="form-group">
              <span className="form-label">Peso (%)</span>
              <input aria-label="Peso de la actividad en porcentaje" type="number" className="form-input" min="0" max="100" step="0.01" value={form.weightPct} onChange={event => setForm(current => ({ ...current, weightPct: event.target.value }))} />
            </label>
            <button type="submit" className="btn btn-primary" disabled={busy || !selectedCourseId}>
              <Send size={16} aria-hidden="true" /> {busy ? 'Publicando…' : 'Publicar actividad'}
            </button>
          </div>
        </form>
      )}

      {!loading && !pageError && isTeacher && visibleCourses.length > 0 && (
        <form className="card activity-create-form activity-create-form--quiz" onSubmit={createQuiz} aria-labelledby="create-quiz-title">
          <header className="activity-create-header">
            <span className="activity-create-icon activity-create-icon--quiz"><ClipboardCheck size={23} aria-hidden="true" /></span>
            <div>
              <h2 id="create-quiz-title">Cuestionario</h2>
              <p>Crea preguntas con calificación automática y retroalimentación.</p>
            </div>
          </header>
          <div className="activity-form-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="quiz-title">Título del cuestionario</label>
              <input id="quiz-title" className="form-input" required value={quizDraft.title} onChange={event => setQuizDraft(current => ({ ...current, title: event.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="quiz-time">Tiempo límite (minutos)</label>
              <input id="quiz-time" type="number" className="form-input" min="1" value={quizDraft.timeLimitMinutes} onChange={event => setQuizDraft(current => ({ ...current, timeLimitMinutes: event.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="quiz-minimum">Nota mínima (%)</label>
              <input id="quiz-minimum" type="number" className="form-input" min="0" max="100" value={quizDraft.minimumScore} onChange={event => setQuizDraft(current => ({ ...current, minimumScore: event.target.value }))} />
            </div>
          </div>
          {quizDraft.questions.map((question, questionIndex) => (
            <fieldset className="card quiz-question-card" key={questionIndex}>
              <legend>Pregunta {questionIndex + 1}</legend>
              <div className="form-group">
                <label className="form-label" htmlFor={`quiz-question-${questionIndex}`}>Enunciado</label>
                <input id={`quiz-question-${questionIndex}`} className="form-input" required value={question.text} onChange={event => setQuizDraft(current => ({
                  ...current,
                  questions: current.questions.map((item, index) => index === questionIndex ? { ...item, text: event.target.value } : item),
                }))} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor={`quiz-type-${questionIndex}`}>Tipo</label>
                <select id={`quiz-type-${questionIndex}`} className="form-input" value={question.type} onChange={event => setQuizDraft(current => ({
                  ...current,
                  questions: current.questions.map((item, index) => index === questionIndex
                    ? { ...item, type: event.target.value, options: event.target.value === 'verdadero_falso' ? ['Verdadero', 'Falso'] : item.options }
                    : item),
                }))}>
                  <option value="opcion_unica">Opción única</option>
                  <option value="multiple">Selección múltiple</option>
                  <option value="verdadero_falso">Verdadero o falso</option>
                  <option value="texto">Texto</option>
                </select>
              </div>
              {question.type !== 'texto' && (
                <div className="quiz-options-grid">
                  {question.options.map((option, optionIndex) => {
                    const optionLetter = getOptionLetter(optionIndex);
                    return (
                      <div className="form-group quiz-option-field" key={optionIndex}>
                        <label className="form-label" htmlFor={`quiz-option-${questionIndex}-${optionIndex}`}>Opción {optionLetter}</label>
                        <input id={`quiz-option-${questionIndex}-${optionIndex}`} className="form-input" required value={option} onChange={event => setQuizDraft(current => ({
                          ...current,
                          questions: current.questions.map((item, index) => index === questionIndex
                            ? { ...item, options: item.options.map((value, indexOption) => indexOption === optionIndex ? event.target.value : value) }
                            : item),
                        }))} />
                        {question.type === 'multiple' ? (
                          <label className="quiz-correct-answer">
                            <input type="checkbox" checked={(question.correctLetters || []).includes(optionLetter)} onChange={event => setQuizDraft(current => ({
                              ...current,
                              questions: current.questions.map((item, index) => {
                                if (index !== questionIndex) return item;
                                const selected = new Set(item.correctLetters || []);
                                if (event.target.checked) selected.add(optionLetter); else selected.delete(optionLetter);
                                return { ...item, correctLetters: [...selected] };
                              }),
                            }))} /> Respuesta correcta
                          </label>
                        ) : (
                          <label className="quiz-correct-answer">
                            <input type="radio" name={`correct-${questionIndex}`} checked={question.correctIndex === optionIndex} onChange={() => setQuizDraft(current => ({
                              ...current,
                              questions: current.questions.map((item, index) => index === questionIndex ? { ...item, correctIndex: optionIndex } : item),
                            }))} /> Respuesta correcta
                          </label>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {question.type !== 'texto' && question.type !== 'verdadero_falso' && (
                <button
                  type="button"
                  className="btn btn-secondary quiz-add-option"
                  aria-label={`Agregar alternativa a la pregunta ${questionIndex + 1}`}
                  onClick={() => setQuizDraft(current => ({
                    ...current,
                    questions: current.questions.map((item, index) => index === questionIndex
                      ? { ...item, options: [...item.options, ''] }
                      : item),
                  }))}
                >
                  <Plus size={16} aria-hidden="true" /> Agregar alternativa
                </button>
              )}
            </fieldset>
          ))}
          <div className="activity-create-footer">
            <button type="button" className="btn btn-secondary" onClick={() => setQuizDraft(current => ({
              ...current,
              questions: [...current.questions, { text: '', type: 'opcion_unica', options: ['', ''], correctIndex: 0 }],
            }))}>Agregar pregunta</button>
            <button type="submit" className="btn btn-primary" disabled={busy || !selectedCourseId || !quizDraft.title.trim()}>
              <Send size={16} aria-hidden="true" /> Crear cuestionario
            </button>
          </div>
        </form>
      )}

      {!loading && !pageError && isTeacher && visibleCourses.length > 0 && (
        <section className="reviewed-activities-section" aria-label="Historial de actividades revisadas">
          <div>
            <h2>Historial de revisión</h2>
            <p>Consulta las actividades que ya tienen entregas calificadas, organizadas por curso.</p>
          </div>
          <button
            ref={reviewedTriggerRef}
            type="button"
            className="btn btn-secondary"
            aria-haspopup="dialog"
            aria-expanded={showReviewedActivities}
            onClick={() => setShowReviewedActivities(true)}
          >
            <ClipboardCheck size={17} aria-hidden="true" />
            Actividades revisadas
            <span className="reviewed-activities-count">{reviewedByCourse.reduce((count, group) => count + group.activities.length, 0)}</span>
          </button>
        </section>
      )}

      {showReviewedActivities && (
        <div
          className="reviewed-activities-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setShowReviewedActivities(false);
          }}
        >
          <section
            ref={reviewedDialogRef}
            className="reviewed-activities-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reviewed-activities-title"
            aria-describedby="reviewed-activities-description"
          >
            <header className="reviewed-activities-header">
              <div>
                <span className="chip chip-teal"><ClipboardCheck size={14} aria-hidden="true" /> Archivo académico</span>
                <h2 id="reviewed-activities-title">Actividades revisadas</h2>
                <p id="reviewed-activities-description">Actividades con entregas calificadas, agrupadas por curso.</p>
              </div>
              <button
                type="button"
                className="btn btn-icon"
                data-dialog-close
                aria-label="Cerrar actividades revisadas"
                onClick={() => setShowReviewedActivities(false)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </header>
            <div className="reviewed-activities-content">
              {reviewedByCourse.length === 0 ? (
                <p className="reviewed-activities-empty">Todavía no hay actividades con entregas calificadas.</p>
              ) : reviewedByCourse.map(({ course, activities: courseActivities }) => (
                <section key={course.id} className="reviewed-course-group" aria-labelledby={`reviewed-course-${course.id}`}>
                  <h3 id={`reviewed-course-${course.id}`}>{course.titulo}</h3>
                  <div className="reviewed-activity-grid">
                    {courseActivities.map(activity => {
                      const gradedDeliveries = deliveries.filter(delivery =>
                        delivery.actividad_id === activity.id && delivery.estado === 'calificada'
                      );
                      const allDeliveries = deliveries.filter(delivery => delivery.actividad_id === activity.id);
                      return (
                        <article key={activity.id} className="reviewed-activity-card">
                          <div className="reviewed-activity-card-heading">
                            <span className="chip chip-purple">{activity.tipo === 'evaluacion' ? 'Evaluación' : 'Tarea'}</span>
                            <span className="chip chip-success">Revisada</span>
                          </div>
                          <h4>{activity.titulo}</h4>
                          <p>{gradedDeliveries.length} de {allDeliveries.length} entregas calificadas</p>
                          {activity.fecha_limite && <time dateTime={activity.fecha_limite}>Fecha límite: {formatDate(activity.fecha_limite)}</time>}
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          </section>
        </div>
      )}

      {!loading && !pageError && !isTeacher && quizzes.length > 0 && (
        <section className="student-quiz-section" aria-labelledby="student-quiz-heading">
          <header className="student-quiz-heading">
            <div>
              <span className="chip chip-teal"><ClipboardCheck size={14} aria-hidden="true" /> Evaluaciones</span>
              <h2 id="student-quiz-heading">Cuestionarios disponibles</h2>
              <p>Resuelve los cuestionarios publicados para tus cursos.</p>
            </div>
          </header>
          <div className="student-quiz-grid">
            {quizzes.map(quiz => {
              const course = visibleCourses.find(item => item.id === quiz.curso_id);
              return (
                <article className="student-quiz-card" key={quiz.id}>
                  <div className="student-quiz-card-icon"><ClipboardCheck size={21} aria-hidden="true" /></div>
                  <div className="student-quiz-card-content">
                    <h3>{quiz.titulo}</h3>
                    <p>{course?.titulo || 'Curso'}</p>
                    {quiz.tiempo_limite_minutos && <span>{quiz.tiempo_limite_minutos} minutos</span>}
                  </div>
                  <Link className="btn btn-primary" to={`/cuestionario/${quiz.curso_id}/${quiz.id}`}>
                    Resolver cuestionario
                  </Link>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {!loading && !pageError && visibleCourses.length > 0 && (
        activities.length === 0 ? (
          isTeacher || quizzes.length === 0 ? (
            <div className="empty-state" style={{ marginTop: 24 }}>
              <CalendarClock size={32} aria-hidden="true" />
              <p style={{ fontWeight: 700 }}>No hay actividades publicadas</p>
              <p style={{ color: 'var(--text-sec)' }}>{isTeacher ? 'Publica una tarea o evaluación para que aparezca aquí.' : 'El docente todavía no ha publicado tareas o evaluaciones.'}</p>
            </div>
          ) : null
        ) : (
          <section aria-label="Actividades de mis cursos" style={{ display: 'grid', gap: 14, marginTop: 24 }}>
            {activities.map(activity => {
              const delivery = deliveryByActivity.get(activity.id);
              const hasSubmitted = delivery?.estado === 'enviada' || delivery?.estado === 'calificada';
              const response = delivery?.respuestas || {};
              const draft = drafts[activity.id] || {
                text: response.texto || '',
                url: response.url || '',
              };
              return (
                <article className="card activity-card" key={activity.id}>
                  <div className="activity-card-heading">
                    <div>
                      <span className="chip chip-purple">{activity.tipo === 'evaluacion' ? 'Evaluación' : 'Tarea'}</span>
                      <h2 style={{ fontWeight: 800, marginTop: 8 }}>{activity.titulo}</h2>
                      <p style={{ color: 'var(--text-sec)', fontSize: '0.85rem' }}>{activity.cursos?.titulo || visibleCourses.find(course => course.id === activity.curso_id)?.titulo}</p>
                    </div>
                    {hasSubmitted && <span className={`chip ${delivery.estado === 'calificada' ? 'chip-success' : 'chip-warn'}`}>{delivery.estado === 'calificada' ? 'Calificada' : 'Entregada'}</span>}
                  </div>
                  {activity.instrucciones && <p style={{ marginTop: 12, whiteSpace: 'pre-wrap' }}>{activity.instrucciones}</p>}
                  <p className="activity-deadline"><CalendarClock size={16} aria-hidden="true" /> Fecha límite: {formatDate(activity.fecha_limite)}</p>
                  {activity.archivo_url && (
                    <p className="activity-attachment">
                      {activity.archivo_signed_url
                        ? <a href={activity.archivo_signed_url} target="_blank" rel="noreferrer"><Download size={15} aria-hidden="true" /> Descargar archivo adjunto</a>
                        : 'El archivo adjunto no está disponible en este momento.'}
                    </p>
                  )}
                  {delivery?.archivo_url && (
                    <p className="activity-attachment">
                      {delivery.archivo_signed_url || getSubmissionExternalUrl(delivery.archivo_url)
                        ? <a href={delivery.archivo_signed_url || getSubmissionExternalUrl(delivery.archivo_url)} target="_blank" rel="noreferrer">Abrir archivo entregado</a>
                        : 'El archivo entregado no está disponible en este momento.'}
                    </p>
                  )}
                  {isTeacher ? (
                    editingActivityId === activity.id && editForm ? (
                      <form className="activity-edit-form" onSubmit={event => { void updateActivity(event, activity); }} aria-label={`Editar ${activity.titulo}`}>
                        <div className="activity-form-grid">
                          <label className="form-group">
                            <span className="form-label">Tipo</span>
                            <select className="form-input" value={editForm.type} onChange={event => setEditForm(current => ({ ...current, type: event.target.value }))}>
                              <option value="tarea">Tarea</option>
                              <option value="evaluacion">Evaluación</option>
                            </select>
                          </label>
                          <label className="form-group">
                            <span className="form-label">Título</span>
                            <input className="form-input" maxLength={200} required value={editForm.title} onChange={event => setEditForm(current => ({ ...current, title: event.target.value }))} />
                          </label>
                          <label className="form-group">
                            <span className="form-label">Fecha límite</span>
                            <input type="datetime-local" className="form-input" required value={editForm.dueAt} onChange={event => setEditForm(current => ({ ...current, dueAt: event.target.value }))} />
                          </label>
                          <label className="form-group">
                            <span className="form-label">Peso (%)</span>
                            <input type="number" className="form-input" min="0" max="100" step="0.01" value={editForm.weightPct} onChange={event => setEditForm(current => ({ ...current, weightPct: event.target.value }))} />
                          </label>
                        </div>
                        <label className="form-group">
                          <span className="form-label">Instrucciones</span>
                          <textarea className="form-input" rows={4} value={editForm.instructions} onChange={event => setEditForm(current => ({ ...current, instructions: event.target.value }))} />
                        </label>
                        {activity.archivo_url && (
                          <div className="activity-current-attachment">
                            <span>Archivo actual:</span>
                            {activity.archivo_signed_url
                              ? <a href={activity.archivo_signed_url} target="_blank" rel="noreferrer"><Paperclip size={14} aria-hidden="true" /> {activity.titulo} · adjunto</a>
                              : <span>No disponible para descarga</span>}
                            <label>
                              <input type="checkbox" checked={editForm.removeAttachment} onChange={event => setEditForm(current => ({ ...current, removeAttachment: event.target.checked }))} />
                              Quitar archivo actual
                            </label>
                          </div>
                        )}
                        <label className="form-group">
                          <span className="form-label">{activity.archivo_url ? 'Reemplazar archivo adjunto (opcional)' : 'Agregar archivo adjunto (opcional)'}</span>
                          <input
                            type="file"
                            className="form-input"
                            accept={ACTIVITY_ATTACHMENT_ACCEPT}
                            onChange={event => setEditForm(current => ({ ...current, file: event.target.files?.[0] || null, removeAttachment: false }))}
                          />
                          <span className="toggle-desc">PDF, documentos de Office o imágenes; máximo 10 MB.</span>
                        </label>
                        <div className="activity-edit-actions">
                          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => { setEditingActivityId(''); setEditForm(null); }}>
                            <X size={16} aria-hidden="true" /> Cancelar
                          </button>
                          <button type="submit" className="btn btn-primary" disabled={busy}>
                            <Send size={16} aria-hidden="true" /> {busy ? 'Guardando…' : 'Guardar cambios'}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="activity-teacher-actions">
                        <button type="button" className="btn btn-secondary" onClick={() => startEditingActivity(activity)}>
                          <Pencil size={16} aria-hidden="true" /> Editar actividad
                        </button>
                        <button type="button" className="btn btn-secondary" onClick={() => navigate('/calificaciones')}>Ver entregas y calificar</button>
                      </div>
                    )
                  ) : hasSubmitted ? (
                    <div className={`activity-submission-status${delivery.estado === 'calificada' ? ' is-graded' : ''}`} role="status" aria-label="Estado de la entrega">
                      <span className="activity-submission-status-icon"><CheckCircle size={23} aria-hidden="true" /></span>
                      <div className="activity-submission-status-copy">
                        <strong>{delivery.estado === 'calificada' ? 'Entrega calificada' : 'Actividad enviada'}</strong>
                        <p>{delivery.estado === 'calificada' ? 'Tu docente ya revisó esta actividad.' : 'Tu entrega fue recibida correctamente. Ya no necesitas enviarla de nuevo.'}</p>
                        {delivery.enviada_en && <span>Enviada el {formatDate(delivery.enviada_en)}</span>}
                        {delivery?.nota !== null && delivery?.nota !== undefined && <span><strong>Calificación:</strong> {delivery.nota}</span>}
                        {delivery?.comentario && <span><strong>Comentario:</strong> {delivery.comentario}</span>}
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={event => { event.preventDefault(); void submitActivity(activity); }} className="activity-submission-form">
                      <label className="form-group">
                        <span className="form-label">Tu respuesta</span>
                        <textarea className="form-input" rows={4} value={draft.text} disabled={delivery?.estado === 'calificada' || submittingActivity === activity.id} onChange={event => setDrafts(current => ({ ...current, [activity.id]: { ...draft, text: event.target.value } }))} placeholder="Escribe tu respuesta aquí." />
                      </label>
                      <label className="form-group">
                        <span className="form-label">Enlace de tu trabajo (opcional)</span>
                        <input type="url" className="form-input" value={draft.url} disabled={delivery?.estado === 'calificada' || submittingActivity === activity.id} onChange={event => setDrafts(current => ({ ...current, [activity.id]: { ...draft, url: event.target.value } }))} placeholder="https://…" />
                      </label>
                      <label className="form-group">
                        <span className="form-label">Archivo de tu trabajo (PDF, JPG, PNG o WebP; máximo 10 MB)</span>
                        <input
                          key={`${activity.id}-${submissionFileInputVersion}`}
                          type="file"
                          className="form-input"
                          accept={SUBMISSION_FILE_ACCEPT}
                          disabled={delivery?.estado === 'calificada' || submittingActivity === activity.id}
                          onChange={event => setDrafts(current => ({
                            ...current,
                            [activity.id]: { ...draft, file: event.target.files?.[0] || null },
                          }))}
                        />
                      </label>
                      <button type="submit" className="btn btn-primary" disabled={delivery?.estado === 'calificada' || submittingActivity === activity.id}>
                        <Send size={16} aria-hidden="true" /> {submittingActivity === activity.id ? 'Enviando…' : delivery ? 'Actualizar entrega' : 'Entregar actividad'}
                      </button>
                    </form>
                  )}
                </article>
              );
            })}
          </section>
        )
      )}
    </AppLayout>
  );
}
