import { useEffect } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import {
  ArrowRight, Atom, Award, BookOpen, CalendarClock, CheckCircle, Clock3,
  Code2, FlaskConical, GraduationCap, Landmark, Languages, Palette, Send, Sigma, Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppLayout } from '../components/AppLayout';
import { AccessibilityWelcome } from '../components/AccessibilityWelcome';
import { ProgressRing } from '../components/ProgressRing';
import { useAuth } from '../context/AuthContext';
import { useAccessibility } from '../context/AccessibilityContext';
import { useProgress } from '../context/ProgressContext';
import { activityService } from '../features/actividades/services/activityService';
import { courseService } from '../features/courses/services/courseService';
import { getVisibleCoursesForUser } from '../features/courses/utils/courseVisibility';
import { getCourseTheme } from '../features/courses/utils/courseTheme';
import { gradeService } from '../features/calificaciones/services/gradeService';
import { useFeatureData } from '../shared/hooks/useFeatureData';

const STAGGER = { show: { transition: { staggerChildren: 0.08 } } };
const ENTER = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } };
const COURSE_ICONS = {
  math: Sigma,
  science: FlaskConical,
  technology: Code2,
  language: Languages,
  art: Palette,
  space: Atom,
  history: Landmark,
  general: BookOpen,
};

function greeting(date = new Date()) {
  const hour = date.getHours();
  return hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
}

function StatCard({ icon: Icon, label, value, to, index, reduceMotion, tone = 'default' }) {
  const numericValue = Number.parseFloat(String(value));
  const count = useMotionValue(reduceMotion || !Number.isFinite(numericValue) ? numericValue : 0);
  const display = useTransform(count, current => (
    Number.isInteger(numericValue) ? Math.round(current) : current.toFixed(0)
  ));

  useEffect(() => {
    if (reduceMotion || !Number.isFinite(numericValue)) return undefined;
    const controls = animate(count, numericValue, { duration: 0.8, delay: index * 0.06 });
    return controls.stop;
  }, [count, index, numericValue, reduceMotion]);

  return (
    <Link
      className={`stat-card stat-card--pattern dashboard-stat dashboard-stat--${tone}`}
      to={to}
      aria-label={`${label}: ${value}`}
    >
      <span className="stat-icon dashboard-stat-icon" aria-hidden="true"><Icon size={22} /></span>
      <span className="dashboard-stat-copy">
        <motion.span className="dashboard-stat-value" aria-hidden="true">{display}</motion.span>
        <span className="sr-only">{value}</span>
        <span className="dashboard-stat-label">{label}</span>
      </span>
      <ArrowRight className="dashboard-stat-arrow" size={16} aria-hidden="true" />
    </Link>
  );
}

function CourseCard({ course, progress, student }) {
  const target = student ? `/leccion/${course.id}` : '/cursos';
  const variant = Array.from(course.id || course.titulo || '').reduce(
    (hash, character) => (hash * 31 + character.charCodeAt(0)) >>> 0,
    7,
  ) % 4;
  const theme = getCourseTheme(course);
  const CourseIcon = COURSE_ICONS[theme] || BookOpen;

  return (
    <article className="dashboard-course-card">
      <div className={`dashboard-course-cover dashboard-course-cover--${variant} dashboard-course-cover--${theme}`} aria-hidden="true">
        <div className="dashboard-course-cover-art"><CourseIcon size={150} strokeWidth={1} /></div>
        <CourseIcon size={42} strokeWidth={1.5} />
        <span>{course.categoria || 'Curso'}</span>
      </div>
      <div className="dashboard-course-body">
        <div className="dashboard-course-title-row">
          <div>
            <span className={`chip ${course.estado === 'publicado' ? 'chip-success' : 'chip-neutral'}`}>
              {course.estado === 'publicado' ? 'Publicado' : 'En preparación'}
            </span>
            <h3>{course.titulo}</h3>
          </div>
          {student && <ProgressRing value={progress} size={56} stroke={5} />}
        </div>
        <p className="dashboard-course-description">{course.descripcion || 'El docente todavía no agrega una descripción.'}</p>
        {course.categoria && <p className="dashboard-course-category">{course.categoria}</p>}
        <Link className="btn btn-secondary" to={target}>
          {student ? 'Continuar curso' : 'Abrir curso'}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

function UpcomingWidget({ user, courses, activities, deliveries }) {
  const courseIds = new Set(courses.map(course => course.id));
  const deliveriesByActivity = new Map(deliveries.map(item => [item.actividad_id, item]));

  if (user?.rol === 'docente') {
    const pending = deliveries.filter(delivery =>
      delivery.estado !== 'calificada' && courseIds.has(delivery.actividades?.curso_id)
    );
    return (
      <section className="dashboard-widget" aria-labelledby="dashboard-next-title">
        <div className="dashboard-widget-heading">
          <div><Send size={18} aria-hidden="true" /><h2 id="dashboard-next-title">Por calificar</h2></div>
          <Link to="/calificaciones">Ver todo <ArrowRight size={15} aria-hidden="true" /></Link>
        </div>
        {pending.length ? (
          <ul className="dashboard-activity-list">
            {pending.slice(0, 3).map(delivery => (
              <li key={delivery.id}>
                <span className="dashboard-activity-icon"><Clock3 size={17} aria-hidden="true" /></span>
                <span><strong>{delivery.actividades?.titulo || 'Entrega'}</strong><small>{delivery.usuarios?.nombre || 'Estudiante'} · {delivery.estado}</small></span>
              </li>
            ))}
          </ul>
        ) : <p className="dashboard-widget-empty">No tienes entregas pendientes de calificación.</p>}
      </section>
    );
  }

  const pending = activities
    .filter(activity => activity.publicado !== false && (!deliveriesByActivity.has(activity.id)
      || deliveriesByActivity.get(activity.id)?.estado !== 'calificada'))
    .sort((a, b) => new Date(a.fecha_limite || 0) - new Date(b.fecha_limite || 0));

  return (
    <section className="dashboard-widget" aria-labelledby="dashboard-next-title">
      <div className="dashboard-widget-heading">
        <div><CalendarClock size={18} aria-hidden="true" /><h2 id="dashboard-next-title">Próximas actividades</h2></div>
        <Link to="/calendario">Calendario <ArrowRight size={15} aria-hidden="true" /></Link>
      </div>
      {pending.length ? (
        <ul className="dashboard-activity-list">
          {pending.slice(0, 3).map(activity => {
            const delivery = deliveriesByActivity.get(activity.id);
            return (
              <li key={activity.id}>
                <span className="dashboard-activity-icon"><BookOpen size={17} aria-hidden="true" /></span>
                <span>
                  <strong>{activity.titulo}</strong>
                  <small>{activity.cursos?.titulo || courses.find(course => course.id === activity.curso_id)?.titulo || 'Curso'} · {delivery ? 'Entregada' : 'Pendiente'}</small>
                </span>
                {activity.fecha_limite && <time dateTime={activity.fecha_limite}>{new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' }).format(new Date(activity.fecha_limite))}</time>}
              </li>
            );
          })}
        </ul>
      ) : <p className="dashboard-widget-empty">Cuando se publiquen actividades, verás aquí sus fechas.</p>}
    </section>
  );
}

function AdminWidget({ courses, reduceMotion }) {
  const unassignedCourses = courses.filter(course =>
    course.estado !== 'publicado' && !course.curso_docentes?.some(teacher => teacher.rol === 'titular')
  );
  return (
    <motion.section
      className="dashboard-widget dashboard-admin-widget"
      aria-labelledby="dashboard-admin-title"
      variants={ENTER}
      initial={reduceMotion ? false : 'hidden'}
      animate={reduceMotion ? undefined : 'show'}
      transition={{ duration: 0.35, delay: 0.12 }}
    >
      <div className="dashboard-widget-heading">
        <div><GraduationCap size={18} aria-hidden="true" /><h2 id="dashboard-admin-title">Cursos sin docente titular</h2></div>
        <Link to="/cursos">Gestionar cursos <ArrowRight size={15} aria-hidden="true" /></Link>
      </div>
      <p className="dashboard-admin-description">Borradores que necesitan un docente titular antes de publicarse.</p>
      {unassignedCourses.length ? (
        <motion.ul
          className="dashboard-admin-course-list"
          variants={STAGGER}
          initial={reduceMotion ? false : 'hidden'}
          animate={reduceMotion ? undefined : 'show'}
        >
          {unassignedCourses.slice(0, 3).map(course => (
            <motion.li key={course.id} variants={ENTER}>
              <Link
                className="dashboard-admin-course-link"
                to={`/cursos?curso=${encodeURIComponent(course.id)}`}
                aria-label={`Gestionar ${course.titulo}: asignar docente titular`}
              >
                <span className="dashboard-activity-icon"><BookOpen size={17} aria-hidden="true" /></span>
                <span><strong>{course.titulo}</strong><small>Asignar docente titular en Cursos</small></span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </motion.li>
          ))}
        </motion.ul>
      ) : <p className="dashboard-widget-empty">No hay borradores pendientes de asignar a un docente.</p>}
    </motion.section>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { prefs } = useAccessibility();
  const { getProgress } = useProgress();
  const { data: courses, loading, error, warning } = useFeatureData(
    () => courseService.list(),
    [user?.id],
    'courses:list',
  );
  const visibleCourses = getVisibleCoursesForUser(courses, user);
  const courseIds = visibleCourses.map(course => course.id);
  const { data: dashboardData = {}, loading: detailsLoading, error: detailsError, warning: detailsWarning } = useFeatureData(
    async () => {
      const [activitiesResult, deliveriesResult] = await Promise.all([
        activityService.listByCourses(courseIds),
        gradeService.listDeliveries(),
      ]);
      const failed = [activitiesResult, deliveriesResult].find(result => !result.ok);
      if (failed) return { ok: false, error: failed.error };
      return {
        ok: true,
        data: { activities: activitiesResult.data, deliveries: deliveriesResult.data },
        warning: [activitiesResult.warning, deliveriesResult.warning].filter(Boolean).join(' '),
      };
    },
    [user?.id, user?.rol, courseIds],
    'dashboard:role-widgets',
  );
  const activities = dashboardData.activities || [];
  const deliveries = dashboardData.deliveries || [];
  const firstName = user?.nombre?.trim().split(/\s+/)[0] || 'Usuario';
  const student = user?.rol === 'estudiante';
  const teacher = user?.rol === 'docente';
  const admin = user?.rol === 'admin';
  const completedLessons = visibleCourses.reduce(
    (sum, course) => sum + getProgress(course.id).completadas.length,
    0,
  );
  const averageProgress = visibleCourses.length
    ? Math.round(visibleCourses.reduce((sum, course) => sum + getProgress(course.id).progreso, 0) / visibleCourses.length)
    : 0;
  const activeStudents = new Set(visibleCourses.flatMap(course =>
    course.inscripciones?.filter(enrollment => enrollment.estado === 'activa').map(enrollment => enrollment.estudiante_id) || []
  )).size;
  const teacherCount = new Set(visibleCourses.flatMap(course =>
    course.curso_docentes?.map(assignment => assignment.docente_id) || []
  )).size;
  const lessonCount = visibleCourses.reduce((sum, course) =>
    sum + (course.modulos?.reduce((moduleCount, module) => moduleCount + (module.lecciones?.length || 0), 0) || 0), 0);
  const stats = admin
    ? [
        { icon: Users, label: 'Estudiantes matriculados', value: activeStudents, to: '/calificaciones', tone: 'students' },
        { icon: GraduationCap, label: 'Docentes asignados', value: teacherCount, to: '/cursos', tone: 'teachers' },
        { icon: BookOpen, label: 'Cursos publicados', value: courses.filter(course => course.estado === 'publicado').length, to: '/cursos', tone: 'courses' },
      ]
    : teacher
      ? [
          { icon: BookOpen, label: 'Cursos asignados', value: visibleCourses.length, to: '/cursos' },
          { icon: Users, label: 'Estudiantes inscritos', value: activeStudents, to: '/calificaciones' },
          { icon: Clock3, label: 'Lecciones publicadas', value: lessonCount, to: '/cursos' },
        ]
      : [
          { icon: BookOpen, label: 'Cursos inscritos', value: visibleCourses.length, to: '/cursos' },
          { icon: CheckCircle, label: 'Lecciones completadas', value: completedLessons, to: '/cursos' },
          { icon: Award, label: 'Progreso promedio', value: `${averageProgress}%`, to: '/calificaciones' },
        ];
  const roleTitle = admin ? 'Dirección académica' : teacher ? 'Espacio docente' : 'Mi aprendizaje';
  const HeroIcon = admin ? GraduationCap : teacher ? BookOpen : Award;
  const pageLoading = loading || detailsLoading;
  const dashboardWarning = [warning, detailsWarning].filter(Boolean).join(' ');

  return (
    <AppLayout>
      <motion.section
        className={`dashboard-hero${prefs.reduceMotion ? ' dashboard-hero--static' : ''}${admin ? ' dashboard-hero--admin' : ''}`}
        aria-label={roleTitle}
        initial={prefs.reduceMotion ? false : { opacity: 0, y: 14 }}
        animate={prefs.reduceMotion ? undefined : { opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      >
        <p className="dashboard-eyebrow">{roleTitle}</p>
        <h1 id="page-heading" tabIndex={-1}>{greeting()}, {firstName}</h1>
        <p className="dashboard-hero-date">
          {user?.institucion || 'Tu institución'}
        </p>
        <Link className="btn dashboard-hero-action" to={admin ? '/admin' : '/cursos'}>
          {admin ? 'Gestionar institución' : teacher ? 'Ver cursos asignados' : 'Ver mis cursos'}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
        <HeroIcon className="dashboard-hero-art" size={136} strokeWidth={1.15} aria-hidden="true" />
      </motion.section>

      <AccessibilityWelcome admin={admin} reduceMotion={prefs.reduceMotion} />
      {dashboardWarning && <div className="alert alert-warn" role="status">{dashboardWarning}</div>}
      {(error || detailsError) && <div className="alert alert-error" role="alert">{error || detailsError}</div>}
      {pageLoading && <div className="dashboard-skeleton-grid" role="status" aria-live="polite"><span className="sr-only">Cargando información del panel…</span><div /><div /><div /></div>}

      {!pageLoading && !error && !detailsError && (
        <>
          <motion.section
            className="dashboard-stats"
            aria-label="Indicadores"
            variants={STAGGER}
            initial={prefs.reduceMotion ? false : 'hidden'}
            animate={prefs.reduceMotion ? undefined : 'show'}
          >
            {stats.map((stat, index) => (
              <motion.div
                key={stat.label}
                variants={ENTER}
                whileHover={prefs.reduceMotion ? undefined : { scale: 1.015 }}
                whileTap={prefs.reduceMotion ? undefined : { scale: 0.985 }}
                transition={{ type: 'spring', stiffness: 300, damping: 24 }}
              >
                <StatCard {...stat} index={index} reduceMotion={prefs.reduceMotion} />
              </motion.div>
            ))}
          </motion.section>
          <div className="dashboard-grid">
            {admin
              ? <AdminWidget courses={courses} reduceMotion={prefs.reduceMotion} />
              : <UpcomingWidget user={user} courses={visibleCourses} activities={activities} deliveries={deliveries} />}
            {student && (
              <section className="dashboard-widget dashboard-progress-widget" aria-labelledby="dashboard-progress-title">
                <div className="dashboard-widget-heading"><div><Award size={18} aria-hidden="true" /><h2 id="dashboard-progress-title">Tu avance</h2></div><Link to="/calificaciones">Ver notas <ArrowRight size={15} aria-hidden="true" /></Link></div>
                <ProgressRing value={averageProgress} size={82} stroke={7} />
                <p>Promedio de progreso en tus cursos inscritos</p>
              </section>
            )}
          </div>
          <section className="dashboard-courses" aria-labelledby="courses-title">
            <div className="dashboard-section-heading">
              <div><h2 id="courses-title" className="dashboard-courses-title">{student ? 'Continúa donde lo dejaste' : admin ? 'Cursos de la institución' : 'Cursos que enseñas'}</h2><p className="dashboard-courses-subtitle">{student ? 'Retoma una lección o sigue avanzando en tus cursos.' : admin ? 'Un vistazo a los cursos y su actividad académica.' : 'Materiales y cursos asignados a tu enseñanza.'}</p></div>
              <Link className="btn btn-ghost" to="/cursos">Ver todos <ArrowRight size={15} aria-hidden="true" /></Link>
            </div>
            {visibleCourses.length === 0 ? (
              <div className="empty-state dashboard-empty">
                <span className="empty-state-icon"><BookOpen size={30} aria-hidden="true" /></span>
                <p className="dashboard-empty-title">{student ? 'Aún no tienes cursos inscritos' : teacher ? 'No tienes cursos asignados' : 'Todavía no hay cursos'}</p>
                <p className="dashboard-empty-copy">{student ? 'Tu institución te matriculará cuando haya cursos disponibles.' : teacher ? 'Dirección debe asignarte a un curso para comenzar.' : 'Crea un curso para comenzar a organizar las clases.'}</p>
                {admin && <Link className="btn btn-primary" to="/cursos">Crear un curso</Link>}
              </div>
            ) : (
              <motion.div
                className="dashboard-course-grid"
                variants={STAGGER}
                initial={prefs.reduceMotion ? false : 'hidden'}
                animate={prefs.reduceMotion ? undefined : 'show'}
              >
                {visibleCourses.slice(0, 6).map(course => (
                  <motion.div key={course.id} variants={ENTER}>
                    <CourseCard course={course} progress={getProgress(course.id).progreso} student={student} />
                  </motion.div>
                ))}
              </motion.div>
            )}
          </section>
        </>
      )}
    </AppLayout>
  );
}
