/* oxlint-disable react/set-state-in-effect */
import { Atom, BookOpen, Clock3, Code2, ExternalLink, FileText, FlaskConical, Image as ImageIcon, Landmark, Languages, Music2, Palette, Play, Plus, Search, Sigma, Tag, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { AppLayout } from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { useLocation, useNavigate } from 'react-router-dom';
import { useRetainedState } from '../context/PageDraftContext';
import { courseService } from '../features/courses/services/courseService';
import { assignmentService } from '../features/asignaciones/services/assignmentService';
import { enrollmentService } from '../features/matriculas/services/enrollmentService';
import { contentService } from '../features/contenidos/services/contentService';
import { getVisibleCoursesForUser } from '../features/courses/utils/courseVisibility';
import { getCourseTheme } from '../features/courses/utils/courseTheme';
import { useFeatureData } from '../shared/hooks/useFeatureData';
import { youtubeEmbedUrl } from '../shared/lib/youtube';
import { useEffect, useRef, useState } from 'react';
import { announce } from '../components/AppLayout';

async function loadCoursePeople(courseId) {
  const [teachersResult, studentsResult, enrollmentsResult] = await Promise.all([
    assignmentService.listTeachers(),
    assignmentService.listStudents(),
    enrollmentService.listByCourse(courseId),
  ]);
  const failedResult = [teachersResult, studentsResult, enrollmentsResult].find(result => !result.ok);
  if (failedResult) return { ok: false, error: failedResult.error };
  return {
    ok: true,
    data: {
      teachers: teachersResult.data,
      students: studentsResult.data,
      enrollments: enrollmentsResult.data,
    },
  };
}

function getCourseVisual(course) {
  const theme = getCourseTheme(course);
  const icons = {
    math: Sigma,
    science: FlaskConical,
    technology: Code2,
    language: Languages,
    art: Palette,
    space: Atom,
    history: Landmark,
    general: BookOpen,
  };
  return { theme, Icon: icons[theme] || BookOpen };
}

const COURSE_CATEGORIES = [
  'Matemáticas',
  'Comunicación',
  'Ciencias naturales',
  'Ciencias sociales',
  'Tecnología',
  'Idiomas',
  'Arte',
  'Otro',
];

function getSafeResourceUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

export default function MisCursos() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [search, setSearch] = useRetainedState(`cursos:${user?.id}:search`, '');
  const [showCreate, setShowCreate] = useRetainedState(`cursos:${user?.id}:showCreate`, false);
  const [viewingCourseId, setViewingCourseId] = useRetainedState(
    `cursos:${user?.id}:viewingCourseId`,
    '',
  );
  const [courseForm, setCourseForm, clearCourseForm] = useRetainedState(
    `cursos:${user?.id}:createForm`,
    { title: '', category: '', duration: '', description: '' },
  );
  const [creatingCourse, setCreatingCourse] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [courseManageError, setCourseManageError] = useState('');
  const [courseManageMessage, setCourseManageMessage] = useState('');
  const [coursePeopleLoading, setCoursePeopleLoading] = useState(false);
  const [courseTeachers, setCourseTeachers] = useState([]);
  const [courseStudents, setCourseStudents] = useState([]);
  const [courseEnrollments, setCourseEnrollments] = useState([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [selectedTeacherRole, setSelectedTeacherRole] = useState('titular');
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [courseEditForm, setCourseEditForm] = useState(null);
  const [savingCourse, setSavingCourse] = useState(false);
  const [assigningPeople, setAssigningPeople] = useState(false);
  const courseTitleRef = useRef(null);
  const courseDialogRef = useRef(null);
  const courseDetailsTitleRef = useRef(null);
  const courseDetailsDialogRef = useRef(null);
  const { data: courses, loading, error, warning, reload } = useFeatureData(
    () => courseService.list(),
    [user?.id],
    'courses:list',
  );
  const visibleCourses = getVisibleCoursesForUser(courses, user);
  const requestedCourseId = new URLSearchParams(location.search).get('curso');
  const activeViewingCourseId = user?.rol === 'admin' && requestedCourseId
    ? requestedCourseId
    : viewingCourseId;
  const viewingCourse = visibleCourses.find(course => course.id === activeViewingCourseId);
  const hasViewingCourse = Boolean(viewingCourse);
  const currentViewingCourseId = viewingCourse?.id;
  const {
    data: courseMaterials,
    loading: courseMaterialsLoading,
    error: courseMaterialsError,
    warning: courseMaterialsWarning,
  } = useFeatureData(
    () => user?.rol === 'estudiante' && currentViewingCourseId
      ? contentService.listByCourse(currentViewingCourseId)
      : Promise.resolve({ ok: true, data: [] }),
    [user?.id, user?.rol, currentViewingCourseId],
    'student:course-materials',
  );

  useEffect(() => {
    if (user?.rol !== 'admin' || loading || !requestedCourseId || !viewingCourse) return;

    setViewingCourseId(viewingCourse.id);
    const searchParams = new URLSearchParams(location.search);
    searchParams.delete('curso');
    const search = searchParams.toString();
    navigate({
      pathname: location.pathname,
      search: search ? `?${search}` : '',
      hash: location.hash,
    }, { replace: true });
  }, [
    loading,
    location.hash,
    location.pathname,
    location.search,
    navigate,
    requestedCourseId,
    setViewingCourseId,
    user?.rol,
    viewingCourse,
  ]);

  useEffect(() => {
    if (!currentViewingCourseId || user?.rol !== 'admin') return undefined;
    let active = true;
    setCoursePeopleLoading(true);
    setCourseManageError('');
    loadCoursePeople(currentViewingCourseId)
      .then(result => {
        if (!active) return;
        if (!result.ok) {
          setCourseManageError(result.error);
          return;
        }
        setCourseTeachers(result.data.teachers);
        setCourseStudents(result.data.students);
        setCourseEnrollments(result.data.enrollments);
      })
      .catch(loadError => {
        if (active) setCourseManageError(loadError instanceof Error ? loadError.message : 'No se pudo cargar la matrícula del curso.');
      })
      .finally(() => {
        if (active) setCoursePeopleLoading(false);
      });
    return () => { active = false; };
  }, [currentViewingCourseId, user?.rol]);

  const term = search.trim().toLowerCase();
  const filtered = visibleCourses.filter(course =>
    course.titulo?.toLowerCase().includes(term)
    || course.descripcion?.toLowerCase().includes(term)
    || course.categoria?.toLowerCase().includes(term)
  );

  useEffect(() => {
    if (!showCreate && !hasViewingCourse) return undefined;
    const previousFocus = document.activeElement;
    const activeDialogRef = showCreate ? courseDialogRef : courseDetailsDialogRef;
    requestAnimationFrame(() => {
      (showCreate ? courseTitleRef : courseDetailsTitleRef).current?.focus();
    });

    const focusableItems = () => Array.from(
      activeDialogRef.current?.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])'
      ) || []
    );
    const handleKeyDown = event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (showCreate) setShowCreate(false);
        else setViewingCourseId('');
        return;
      }
      if (event.key !== 'Tab') return;

      const items = focusableItems();
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (!showCreate && document.activeElement === courseDetailsTitleRef.current) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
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
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [showCreate, hasViewingCourse, setShowCreate, setViewingCourseId]);

  const updateCourseField = (field, value) => {
    setCourseForm(current => ({ ...current, [field]: value }));
  };

  const openCreateForm = () => {
    setActionError('');
    setCourseForm({ title: '', category: '', duration: '', description: '' });
    setShowCreate(true);
  };

  const handleCreateCourse = async event => {
    event.preventDefault();
    setActionError('');
    setActionMessage('');
    if (!courseForm.title.trim()) {
      setActionError('El título del curso es obligatorio.');
      courseTitleRef.current?.focus();
      return;
    }
    setCreatingCourse(true);
    const result = await courseService.create({
      title: courseForm.title.trim(),
      description: courseForm.description.trim(),
      category: courseForm.category,
      duration: courseForm.duration.trim(),
    });
    setCreatingCourse(false);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    const message = 'Curso creado y guardado como borrador.';
    setActionMessage(message);
    announce(message);
    clearCourseForm();
    setShowCreate(false);
    await reload();
  };

  const refreshCoursePeople = async courseId => {
    const result = await loadCoursePeople(courseId);
    if (!result.ok) {
      setCourseManageError(result.error);
      return false;
    }
    setCourseTeachers(result.data.teachers);
    setCourseStudents(result.data.students);
    setCourseEnrollments(result.data.enrollments);
    return true;
  };

  const handleSaveCourse = async event => {
    event.preventDefault();
    if (!viewingCourse || !courseEditForm) return;
    setCourseManageError('');
    setCourseManageMessage('');
    if (!courseEditForm.title.trim()) {
      setCourseManageError('El nombre del curso es obligatorio.');
      return;
    }
    setSavingCourse(true);
    const result = await courseService.update(viewingCourse.id, courseEditForm);
    setSavingCourse(false);
    if (!result.ok) {
      setCourseManageError(result.error);
      return;
    }
    setCourseEditForm(null);
    setCourseManageMessage('Se guardaron los cambios del curso.');
    await reload();
  };

  const handleAssignTeacher = async event => {
    event.preventDefault();
    if (!viewingCourse || !selectedTeacherId) return;
    setCourseManageError('');
    setCourseManageMessage('');
    setAssigningPeople(true);
    const result = await assignmentService.assignTeacher(
      viewingCourse.id,
      selectedTeacherId,
      selectedTeacherRole,
    );
    setAssigningPeople(false);
    if (!result.ok) {
      setCourseManageError(result.error);
      return;
    }
    setSelectedTeacherId('');
    setCourseManageMessage('Docente asignado al curso.');
    await Promise.all([reload(), refreshCoursePeople(viewingCourse.id)]);
  };

  const handleEnrollStudents = async event => {
    event.preventDefault();
    if (!viewingCourse || selectedStudentIds.length === 0) return;
    setCourseManageError('');
    setCourseManageMessage('');
    setAssigningPeople(true);
    const result = await enrollmentService.enroll(viewingCourse.id, selectedStudentIds);
    setAssigningPeople(false);
    if (!result.ok) {
      setCourseManageError(result.error);
      return;
    }
    const count = Number(result.data) || selectedStudentIds.length;
    setSelectedStudentIds([]);
    setCourseManageMessage(`${count} estudiante(s) matriculado(s) en el curso.`);
    await Promise.all([reload(), refreshCoursePeople(viewingCourse.id)]);
  };

  const handleWithdrawStudent = async studentId => {
    if (!viewingCourse) return;
    setCourseManageError('');
    setCourseManageMessage('');
    setAssigningPeople(true);
    const result = await enrollmentService.withdraw(viewingCourse.id, studentId);
    setAssigningPeople(false);
    if (!result.ok) {
      setCourseManageError(result.error);
      return;
    }
    setCourseManageMessage('Se retiró la matrícula del estudiante.');
    await Promise.all([reload(), refreshCoursePeople(viewingCourse.id)]);
  };

  const handlePublishCourse = async () => {
    if (!viewingCourse) return;
    setCourseManageError('');
    setCourseManageMessage('');
    const result = await courseService.publish(viewingCourse.id);
    if (!result.ok) {
      setCourseManageError(result.error);
      return;
    }
    setCourseManageMessage('Curso publicado. Ya aparecerá a sus estudiantes matriculados.');
    await reload();
  };

  return (
    <AppLayout>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, marginBottom: 28 }}>
        <div>
          <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.6875rem', fontWeight: 800, marginBottom: 4, outline: 'none' }}>
            {user?.rol === 'docente' ? 'Cursos que enseñas' : user?.rol === 'admin' ? 'Cursos' : 'Mis cursos'}
          </h1>
          <p style={{ color: 'var(--text-sec)' }}>
            {loading ? 'Cargando cursos…' : `${filtered.length} curso(s) disponible(s)`}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {user?.rol === 'admin' && (
            <button type="button" className="btn btn-primary" onClick={openCreateForm}>
              <Plus size={16} aria-hidden="true" /> Nuevo curso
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

      {actionMessage && <div className="alert alert-success" role="status" style={{ marginBottom: 20 }}>{actionMessage}</div>}
      <AnimatePresence>
        {showCreate && (
          <motion.div
            className="course-create-backdrop"
            role="presentation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={event => {
              if (event.target === event.currentTarget) setShowCreate(false);
            }}
          >
            <motion.section
              ref={courseDialogRef}
              className="course-create-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="new-course-title"
              aria-describedby="new-course-description"
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
            >
              <header className="course-create-header">
                <div>
                  <p className="course-create-eyebrow">CATÁLOGO ACADÉMICO</p>
                  <h2 id="new-course-title">Crear un curso</h2>
                  <p id="new-course-description">Completa la ficha básica. El curso se guardará como borrador.</p>
                </div>
                <button
                  type="button"
                  className="course-create-close"
                  onClick={() => setShowCreate(false)}
                  aria-label="Cerrar formulario"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </header>

              <form onSubmit={handleCreateCourse} aria-busy={creatingCourse}>
                <div className="course-create-content">
                  {actionError && <div className="alert alert-error" role="alert" style={{ marginBottom: 18 }}>{actionError}</div>}
                  <div className="course-create-grid">
                    <div className="course-create-fields">
                      <div className="form-group">
                        <label className="form-label" htmlFor="course-title">Nombre del curso <span aria-hidden="true">*</span></label>
                        <input
                          ref={courseTitleRef}
                          id="course-title"
                          className="form-input"
                          value={courseForm.title}
                          onChange={event => updateCourseField('title', event.target.value)}
                          placeholder="Ej. Matemática para secundaria"
                          maxLength={200}
                          required
                        />
                      </div>

                      <div className="course-create-meta-grid">
                        <div className="form-group">
                          <label className="form-label" htmlFor="course-category">Categoría</label>
                          <select
                            id="course-category"
                            className="form-input"
                            value={courseForm.category}
                            onChange={event => updateCourseField('category', event.target.value)}
                          >
                            <option value="">Sin categoría</option>
                            {COURSE_CATEGORIES.map(category => <option key={category} value={category}>{category}</option>)}
                          </select>
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor="course-duration">Duración estimada</label>
                          <input
                            id="course-duration"
                            className="form-input"
                            value={courseForm.duration}
                            onChange={event => updateCourseField('duration', event.target.value)}
                            placeholder="Ej. 8 semanas"
                            maxLength={30}
                          />
                        </div>
                      </div>

                      <div className="form-group">
                        <label className="form-label" htmlFor="course-description">Descripción</label>
                        <textarea
                          id="course-description"
                          className="form-input"
                          rows={5}
                          value={courseForm.description}
                          onChange={event => updateCourseField('description', event.target.value)}
                          placeholder="¿Qué aprenderán los estudiantes en este curso?"
                        />
                      </div>
                    </div>

                    <aside className="course-create-preview" aria-label="Vista previa del curso">
                      <p className="course-preview-label">VISTA PREVIA</p>
                      <div className="course-preview-art"><BookOpen size={28} aria-hidden="true" /></div>
                      <span className="chip chip-purple">Borrador</span>
                      <h3>{courseForm.title.trim() || 'Nombre del curso'}</h3>
                      <p className="course-preview-description">{courseForm.description.trim() || 'La descripción aparecerá aquí.'}</p>
                      <div className="course-preview-meta">
                        <span><Tag size={14} aria-hidden="true" /> {courseForm.category || 'Sin categoría'}</span>
                        {courseForm.duration && <span><Clock3 size={14} aria-hidden="true" /> {courseForm.duration}</span>}
                      </div>
                    </aside>
                  </div>
                </div>

                <footer className="course-create-footer">
                  <p><span aria-hidden="true">*</span> Campo obligatorio</p>
                  <div>
                    <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)} disabled={creatingCourse}>
                      Cancelar
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={creatingCourse}>
                      {creatingCourse ? 'Creando…' : 'Crear curso'}
                    </button>
                  </div>
                </footer>
              </form>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {viewingCourse && (
          <motion.div
            className="course-create-backdrop"
            role="presentation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={event => {
              if (event.target === event.currentTarget) setViewingCourseId('');
            }}
          >
            <motion.section
              ref={courseDetailsDialogRef}
              className="course-create-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="course-details-title"
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
            >
              <header className="course-create-header">
                <div>
                  <p className="course-create-eyebrow">FICHA DEL CURSO</p>
                  <h2 id="course-details-title" ref={courseDetailsTitleRef} tabIndex={-1}>
                    {viewingCourse.titulo}
                  </h2>
                  <p>{viewingCourse.descripcion || 'Este curso todavía no tiene una descripción.'}</p>
                </div>
                <button
                  type="button"
                  className="course-create-close"
                  onClick={() => setViewingCourseId('')}
                  aria-label="Cerrar detalle del curso"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </header>

              <div className="course-create-content">
                <div className="course-preview-meta" style={{ margin: '0 0 22px' }}>
                  <span className="chip chip-purple">{viewingCourse.estado || 'borrador'}</span>
                  {viewingCourse.categoria && <span><Tag size={14} aria-hidden="true" /> {viewingCourse.categoria}</span>}
                  {viewingCourse.duracion_texto && <span><Clock3 size={14} aria-hidden="true" /> {viewingCourse.duracion_texto}</span>}
                </div>
                {user?.rol === 'estudiante' && (
                  <section className="student-course-materials" aria-labelledby="student-course-materials-title">
                    <header className="student-course-materials-heading">
                      <div>
                        <p className="course-create-eyebrow">RECURSOS DEL CURSO</p>
                        <h3 id="student-course-materials-title">Materiales de aprendizaje</h3>
                      </div>
                      {!courseMaterialsLoading && !courseMaterialsError && (
                        <span className="chip chip-purple">{courseMaterials.length} recursos</span>
                      )}
                    </header>
                    {courseMaterialsLoading && <p className="student-course-materials-message" role="status">Cargando materiales del curso…</p>}
                    {courseMaterialsError && <p className="alert alert-error" role="alert">{courseMaterialsError}</p>}
                    {courseMaterialsWarning && <p className="alert alert-warn" role="status">{courseMaterialsWarning}</p>}
                    {!courseMaterialsLoading && !courseMaterialsError && courseMaterials.length === 0 && (
                      <div className="student-course-materials-empty">
                        <BookOpen size={22} aria-hidden="true" />
                        <p>El docente todavía no ha publicado materiales para este curso.</p>
                      </div>
                    )}
                    {!courseMaterialsLoading && !courseMaterialsError && courseMaterials.length > 0 && (
                      <div className="student-course-materials-list">
                        {courseMaterials.map(material => {
                          const resourceUrl = getSafeResourceUrl(material.signed_url || material.url);
                          const subtitlesUrl = getSafeResourceUrl(material.subtitulos_signed_url || material.subtitulos_url);
                          const embedUrl = material.tipo === 'youtube' ? youtubeEmbedUrl(material.url) : null;
                          const MaterialIcon = ({
                            texto: FileText,
                            imagen: ImageIcon,
                            audio: Music2,
                            video: Play,
                            youtube: Play,
                          })[material.tipo] || ExternalLink;
                          return (
                            <article key={material.id} className="student-course-material">
                              <div className="student-course-material-icon" aria-hidden="true"><MaterialIcon size={18} /></div>
                              <div className="student-course-material-copy">
                                <span className="chip chip-purple">{material.tipo}</span>
                                <h4>{material.titulo}</h4>
                                {material.tipo === 'texto' && material.descripcion && (
                                  <p className="student-course-material-description">{material.descripcion}</p>
                                )}
                                {material.tipo === 'imagen' && resourceUrl && (
                                  <img
                                    className="student-course-material-image"
                                    src={resourceUrl}
                                    alt={material.texto_alternativo || material.titulo}
                                    loading="lazy"
                                  />
                                )}
                                {material.tipo === 'audio' && resourceUrl && (
                                  <audio className="student-course-material-player" controls preload="none" aria-label={`Audio: ${material.titulo}`}>
                                    <source src={resourceUrl} />
                                  </audio>
                                )}
                                {material.tipo === 'video' && resourceUrl && (
                                  <video className="student-course-material-player" controls preload="metadata" aria-label={`Video: ${material.titulo}`}>
                                    <source src={resourceUrl} />
                                    {subtitlesUrl && <track kind="captions" src={subtitlesUrl} srcLang="es" label="Subtítulos en español" default />}
                                  </video>
                                )}
                                {embedUrl && (
                                  <div className="student-course-video-embed">
                                    <iframe
                                      src={embedUrl}
                                      title={`Video: ${material.titulo}`}
                                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                      allowFullScreen
                                      referrerPolicy="strict-origin-when-cross-origin"
                                    />
                                  </div>
                                )}
                                {material.transcripcion && material.tipo !== 'texto' && (
                                  <details className="student-course-material-transcript">
                                    <summary>Leer transcripción</summary>
                                    <p>{material.transcripcion}</p>
                                  </details>
                                )}
                                {resourceUrl && material.tipo !== 'texto' && material.tipo !== 'imagen' && material.tipo !== 'audio' && material.tipo !== 'video' && material.tipo !== 'youtube' && (
                                  <a className="btn btn-secondary student-course-material-link" href={resourceUrl} target="_blank" rel="noreferrer">
                                    Abrir recurso <ExternalLink size={15} aria-hidden="true" />
                                  </a>
                                )}
                                {resourceUrl && material.tipo === 'imagen' && (
                                  <a className="btn btn-secondary student-course-material-link" href={resourceUrl} target="_blank" rel="noreferrer">
                                    Abrir imagen <ExternalLink size={15} aria-hidden="true" />
                                  </a>
                                )}
                                {resourceUrl && ['audio', 'video'].includes(material.tipo) && (
                                  <a className="btn btn-secondary student-course-material-link" href={resourceUrl} target="_blank" rel="noreferrer">
                                    Abrir archivo <ExternalLink size={15} aria-hidden="true" />
                                  </a>
                                )}
                                {material.tipo === 'youtube' && resourceUrl && (
                                  <a className="btn btn-secondary student-course-material-link" href={resourceUrl} target="_blank" rel="noreferrer">
                                    Ver en YouTube <ExternalLink size={15} aria-hidden="true" />
                                  </a>
                                )}
                                {!resourceUrl && !material.descripcion && !material.transcripcion && (
                                  <p className="student-course-material-description">El recurso no está disponible en este momento.</p>
                                )}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>
                )}
                {user?.rol === 'admin' && (
                  <section aria-label="Gestión académica del curso" style={{ display: 'grid', gap: 18, marginTop: 24 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                      <h3 style={{ fontSize: '1.05rem', fontWeight: 800 }}>Gestión académica</h3>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {!courseEditForm && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => {
                              setCourseManageError('');
                              setCourseManageMessage('');
                              setCourseEditForm({
                                title: viewingCourse.titulo || '',
                                description: viewingCourse.descripcion || '',
                                category: viewingCourse.categoria || '',
                                duration: viewingCourse.duracion_texto || '',
                              });
                            }}
                          >
                            Editar curso
                          </button>
                        )}
                        {viewingCourse.estado !== 'publicado' && (
                          <button
                            type="button"
                            className="btn btn-primary"
                            disabled={!viewingCourse.curso_docentes?.some(teacher => teacher.rol === 'titular')}
                            title={!viewingCourse.curso_docentes?.some(teacher => teacher.rol === 'titular') ? 'Asigna primero un docente titular.' : undefined}
                            onClick={handlePublishCourse}
                          >
                            Publicar curso
                          </button>
                        )}
                      </div>
                    </div>
                    {courseManageError && <div role="alert" className="alert alert-error">{courseManageError}</div>}
                    {courseManageMessage && <div role="status" className="alert alert-success">{courseManageMessage}</div>}
                    {courseEditForm && (
                      <form className="card" onSubmit={handleSaveCourse} style={{ display: 'grid', gap: 12 }}>
                        <div className="form-group">
                          <label className="form-label" htmlFor="edit-course-title">Nombre del curso</label>
                          <input id="edit-course-title" className="form-input" maxLength={200} required value={courseEditForm.title} onChange={event => setCourseEditForm(current => ({ ...current, title: event.target.value }))} />
                        </div>
                        <div className="course-create-meta-grid">
                          <div className="form-group">
                            <label className="form-label" htmlFor="edit-course-category">Categoría</label>
                            <select id="edit-course-category" className="form-input" value={courseEditForm.category} onChange={event => setCourseEditForm(current => ({ ...current, category: event.target.value }))}>
                              <option value="">Sin categoría</option>
                              {courseEditForm.category && !COURSE_CATEGORIES.includes(courseEditForm.category) && (
                                <option value={courseEditForm.category}>{courseEditForm.category}</option>
                              )}
                              {COURSE_CATEGORIES.map(category => <option key={category} value={category}>{category}</option>)}
                            </select>
                          </div>
                          <div className="form-group">
                            <label className="form-label" htmlFor="edit-course-duration">Duración</label>
                            <input id="edit-course-duration" className="form-input" maxLength={30} value={courseEditForm.duration} onChange={event => setCourseEditForm(current => ({ ...current, duration: event.target.value }))} />
                          </div>
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor="edit-course-description">Descripción</label>
                          <textarea id="edit-course-description" className="form-input" rows={3} value={courseEditForm.description} onChange={event => setCourseEditForm(current => ({ ...current, description: event.target.value }))} />
                        </div>
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                          <button type="button" className="btn btn-secondary" onClick={() => setCourseEditForm(null)} disabled={savingCourse}>Cancelar</button>
                          <button type="submit" className="btn btn-primary" disabled={savingCourse}>{savingCourse ? 'Guardando…' : 'Guardar cambios'}</button>
                        </div>
                      </form>
                    )}
                    <section className="card" aria-labelledby="course-teachers-heading">
                      <h4 id="course-teachers-heading" style={{ fontWeight: 800, marginBottom: 12 }}>Docentes asignados</h4>
                      {coursePeopleLoading ? <p role="status">Cargando docentes…</p> : (
                        <>
                          {viewingCourse.curso_docentes?.length ? (
                            <ul style={{ display: 'grid', gap: 8, paddingLeft: 20, marginBottom: 16 }}>
                              {viewingCourse.curso_docentes.map(assignment => {
                                const teacher = courseTeachers.find(item => item.id === assignment.docente_id);
                                return <li key={assignment.docente_id}>{teacher?.nombre || 'Docente'} · {assignment.rol === 'titular' ? 'Titular' : 'Auxiliar'}</li>;
                              })}
                            </ul>
                          ) : <p style={{ color: 'var(--text-sec)', marginBottom: 16 }}>Todavía no hay docentes asignados.</p>}
                          <form onSubmit={handleAssignTeacher} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'end' }}>
                            <label className="form-group" style={{ flex: '1 1 210px', marginBottom: 0 }}>
                              <span className="form-label">Agregar docente</span>
                              <select className="form-input" value={selectedTeacherId} onChange={event => setSelectedTeacherId(event.target.value)} aria-label="Seleccionar docente">
                                <option value="">Selecciona un docente</option>
                                {courseTeachers.map(teacher => <option key={teacher.id} value={teacher.id}>{teacher.nombre}</option>)}
                              </select>
                            </label>
                            <label className="form-group" style={{ flex: '0 1 150px', marginBottom: 0 }}>
                              <span className="form-label">Responsabilidad</span>
                              <select className="form-input" value={selectedTeacherRole} onChange={event => setSelectedTeacherRole(event.target.value)} aria-label="Responsabilidad del docente">
                                <option value="titular">Titular</option>
                                <option value="auxiliar">Auxiliar</option>
                              </select>
                            </label>
                            <button type="submit" className="btn btn-secondary" disabled={!selectedTeacherId || assigningPeople}>Asignar</button>
                          </form>
                        </>
                      )}
                    </section>
                    <section className="card" aria-labelledby="course-students-heading">
                      <h4 id="course-students-heading" style={{ fontWeight: 800, marginBottom: 12 }}>Estudiantes matriculados</h4>
                      {coursePeopleLoading ? <p role="status">Cargando matrículas…</p> : (
                        <>
                          {courseEnrollments.filter(enrollment => enrollment.estado === 'activa').length ? (
                            <ul style={{ display: 'grid', gap: 8, paddingLeft: 20, marginBottom: 16 }}>
                              {courseEnrollments.filter(enrollment => enrollment.estado === 'activa').map(enrollment => (
                                <li key={enrollment.id} style={{ paddingRight: 4 }}>
                                  {enrollment.usuarios?.nombre || 'Estudiante'}
                                  <button type="button" className="btn btn-ghost" style={{ minHeight: 34, marginLeft: 8, color: 'var(--error)' }} disabled={assigningPeople} onClick={() => handleWithdrawStudent(enrollment.estudiante_id)}>
                                    Retirar
                                  </button>
                                </li>
                              ))}
                            </ul>
                          ) : <p style={{ color: 'var(--text-sec)', marginBottom: 16 }}>Todavía no hay estudiantes matriculados.</p>}
                          <form onSubmit={handleEnrollStudents} style={{ display: 'grid', gap: 10 }}>
                            <label className="form-group" style={{ marginBottom: 0 }}>
                              <span className="form-label">Agregar estudiantes</span>
                              <select
                                multiple
                                className="form-input"
                                value={selectedStudentIds}
                                onChange={event => setSelectedStudentIds(Array.from(event.target.selectedOptions, option => option.value))}
                                aria-label="Seleccionar estudiantes para matricular"
                                style={{ minHeight: 120 }}
                              >
                                {courseStudents
                                  .filter(student => !courseEnrollments.some(enrollment => enrollment.estudiante_id === student.id && enrollment.estado === 'activa'))
                                  .map(student => <option key={student.id} value={student.id}>{student.nombre}</option>)}
                              </select>
                            </label>
                            <button type="submit" className="btn btn-secondary" disabled={selectedStudentIds.length === 0 || assigningPeople}>Matricular seleccionados</button>
                          </form>
                        </>
                      )}
                    </section>
                  </section>
                )}
              </div>

              <footer className="course-create-footer">
                <div>
                  <button type="button" className="btn btn-secondary" onClick={() => setViewingCourseId('')}>
                    Cerrar
                  </button>
                </div>
              </footer>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      {loading && <div className="card" role="status" aria-live="polite">Cargando cursos…</div>}
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {warning && <div className="alert alert-warn" role="status">{warning}</div>}

      {!loading && !error && filtered.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon"><BookOpen size={32} color="var(--purple)" /></div>
          <p style={{ fontWeight: 700, fontSize: '1rem' }}>
            {visibleCourses.length === 0 ? 'Aún no hay cursos disponibles' : 'No se encontraron cursos'}
          </p>
          <p style={{ color: 'var(--text-sec)', fontSize: '0.875rem' }}>
            {visibleCourses.length === 0 && user?.rol === 'estudiante'
              ? 'Aún no estás inscrito en ningún curso. Tu institución te asignará cursos.'
              : visibleCourses.length === 0 && user?.rol === 'docente'
                ? 'Aún no tienes cursos asignados a tu cuenta.'
                : visibleCourses.length === 0
                  ? 'Todavía no hay cursos creados para tu institución.'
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
            const { theme, Icon: CourseIcon } = getCourseVisual(course);

            return (
              <motion.article key={course.id} className={`course-card course-card--${theme}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                <div className="course-card-cover">
                  <div className="course-card-cover-art" aria-hidden="true"><CourseIcon size={150} strokeWidth={1} /></div>
                  <div className="course-card-cover-icon"><CourseIcon size={28} aria-hidden="true" /></div>
                  <span>{course.categoria || 'Curso'}</span>
                </div>
                <div style={{ padding: '16px 20px 20px' }}>
                  <h2 style={{ fontWeight: 800, fontSize: '1rem', marginBottom: 4 }}>{course.titulo}</h2>
                  <p style={{ color: 'var(--text-sec)', fontSize: '0.85rem', marginBottom: 14 }}>{course.descripcion || 'Sin descripción.'}</p>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
                    {course.categoria && (
                      <span className="chip chip-purple"><Tag size={11} aria-hidden="true" /> {course.categoria}</span>
                    )}
                    {course.duracion_texto && (
                      <span className="chip chip-neutral"><Clock3 size={11} aria-hidden="true" /> {course.duracion_texto}</span>
                    )}
                  </div>
                  <button
                    className="btn btn-primary"
                    style={{ width: '100%' }}
                    aria-label={`${course.titulo}: ${user?.rol === 'docente' ? 'Gestionar contenidos' : user?.rol === 'estudiante' ? 'Ver curso' : 'Abrir curso'}`}
                    onClick={() => {
                      if (user?.rol === 'docente') navigate(`/docente/contenidos?cursoId=${encodeURIComponent(course.id)}`);
                      else setViewingCourseId(course.id);
                    }}
                  >
                    {user?.rol === 'docente' ? 'Gestionar contenidos' : user?.rol === 'estudiante' ? 'Ver curso' : 'Abrir curso'}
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
