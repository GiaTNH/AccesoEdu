import { ArrowRight, BookOpen, CheckCircle, Clock, GraduationCap, TrendingUp, Upload, Users } from 'lucide-react';
import { motion } from 'framer-motion';
import { AppLayout } from '../components/AppLayout';
import { AccessibilityWelcome } from '../components/AccessibilityWelcome';
import { ProgressRing } from '../components/ProgressRing';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../context/ProgressContext';
import { useNavigate } from 'react-router-dom';
import { courseService } from '../features/courses/services/courseService';
import { useFeatureData } from '../shared/hooks/useFeatureData';

const fadeUp = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } };
const stagger = { show: { transition: { staggerChildren: 0.08 } } };

export default function Dashboard() {
  const { user } = useAuth();
  const { getProgress } = useProgress();
  const navigate = useNavigate();
  const { data: courses, loading, error } = useFeatureData(
    () => courseService.list(),
    [user?.id],
  );

  const firstName = user?.nombre?.split(' ')[0] || 'Usuario';
  const activeEnrollments = courses.filter(course =>
    course.inscripciones?.some(item => item.estudiante_id === user?.id && item.estado === 'activa')
  );
  const visibleCourses = user?.rol === 'estudiante' ? activeEnrollments : courses;
  const courseProgress = visibleCourses.map(course => getProgress(course.id).progreso);
  const averageProgress = courseProgress.length
    ? Math.round(courseProgress.reduce((sum, value) => sum + value, 0) / courseProgress.length)
    : 0;
  const completedLessons = visibleCourses.reduce(
    (sum, course) => sum + getProgress(course.id).completadas.length,
    0,
  );

  const stats = user?.rol === 'admin'
    ? [
        { icon: Users, label: 'Estudiantes activos', value: new Set(courses.flatMap(c => c.inscripciones?.filter(i => i.estado === 'activa').map(i => i.estudiante_id) || [])).size, color: '#4B2A78', bg: '#EFE6FA' },
        { icon: GraduationCap, label: 'Docentes', value: new Set(courses.flatMap(c => c.curso_docentes?.map(d => d.docente_id) || [])).size, color: '#0E7C7B', bg: '#E0F4F4' },
        { icon: BookOpen, label: 'Cursos publicados', value: courses.filter(c => c.estado === 'publicado').length, color: '#8A5300', bg: '#FFF0D2' },
      ]
    : user?.rol === 'docente'
      ? [
          { icon: BookOpen, label: 'Cursos que enseñas', value: courses.length, color: '#4B2A78', bg: '#EFE6FA' },
          { icon: Users, label: 'Estudiantes inscritos', value: new Set(courses.flatMap(c => c.inscripciones?.filter(i => i.estado === 'activa').map(i => i.estudiante_id) || [])).size, color: '#0E7C7B', bg: '#E0F4F4' },
          { icon: Clock, label: 'Lecciones', value: courses.reduce((sum, c) => sum + (c.modulos?.reduce((n, m) => n + (m.lecciones?.length || 0), 0) || 0), 0), color: '#8A5300', bg: '#FFF0D2' },
        ]
      : [
          { icon: BookOpen, label: 'Cursos activos', value: visibleCourses.length, color: '#4B2A78', bg: '#EFE6FA' },
          { icon: CheckCircle, label: 'Lecciones completadas', value: completedLessons, color: '#17703F', bg: '#DFF3E7' },
          { icon: TrendingUp, label: 'Progreso promedio', value: `${averageProgress}%`, color: '#0E7C7B', bg: '#E0F4F4' },
        ];

  const roleTitle = user?.rol === 'admin'
    ? 'Dirección académica'
    : user?.rol === 'docente'
      ? 'Espacio docente'
      : 'Mi aprendizaje';

  return (
    <AppLayout>
      <motion.section
        aria-label={roleTitle}
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        style={{ background: 'linear-gradient(120deg, #2E1A4F, #4B2A78 68%, #0E7C7B)', borderRadius: 22, padding: '32px 36px', color: '#fff', marginBottom: 24 }}
      >
        <p style={{ color: 'rgba(255,255,255,0.72)', fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: 8 }}>{roleTitle}</p>
        <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.8rem', fontWeight: 800, marginBottom: 8, outline: 'none' }}>Hola, {firstName}</h1>
        <p style={{ color: 'rgba(255,255,255,0.82)', marginBottom: 20 }}>{user?.institucion || 'Tu institución'}</p>
        <button
          className="btn"
          onClick={() => navigate(user?.rol === 'admin' ? '/admin' : user?.rol === 'docente' ? '/docente/contenidos' : '/cursos')}
          style={{ background: '#fff', color: 'var(--purple)' }}
        >
          {user?.rol === 'docente' ? <Upload size={16} aria-hidden="true" /> : <BookOpen size={16} aria-hidden="true" />}
          {user?.rol === 'admin' ? 'Gestionar institución' : user?.rol === 'docente' ? 'Gestionar contenidos' : 'Ver mis cursos'}
        </button>
      </motion.section>

      <AccessibilityWelcome />

      {loading && <div className="card" role="status" aria-live="polite">Cargando información del panel…</div>}
      {error && <div className="alert alert-error" role="alert">{error}</div>}

      {!loading && !error && (
        <>
          <motion.section aria-label="Indicadores" variants={stagger} initial="hidden" animate="show" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 16, marginBottom: 28 }}>
            {stats.map(({ icon: Icon, label, value, color, bg }) => (
              <motion.div key={label} variants={fadeUp} className="stat-card">
                <div className="stat-icon" style={{ background: bg }}><Icon size={21} color={color} aria-hidden="true" /></div>
                <div><p style={{ fontSize: '1.55rem', fontWeight: 800 }}>{value}</p><p style={{ fontSize: '0.8rem', color: 'var(--text-sec)', marginTop: 5 }}>{label}</p></div>
              </motion.div>
            ))}
          </motion.section>

          <section aria-labelledby="courses-title">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <h2 id="courses-title" style={{ fontSize: '1.1rem', fontWeight: 800 }}>Cursos disponibles</h2>
              <button className="btn btn-ghost" onClick={() => navigate('/cursos')}>Ver todos <ArrowRight size={15} aria-hidden="true" /></button>
            </div>
            {visibleCourses.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon"><BookOpen size={32} color="var(--purple)" /></div>
                <p style={{ fontWeight: 700 }}>Aún no hay cursos disponibles</p>
                <p style={{ color: 'var(--text-sec)' }}>
                  {user?.rol === 'estudiante'
                    ? 'Aún no estás inscrito en ningún curso. Tu institución te asignará cursos.'
                    : 'La información aparecerá cuando existan cursos asignados a tu cuenta.'}
                </p>
              </div>
            ) : (
              <motion.div variants={stagger} initial="hidden" animate="show" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 16 }}>
                {visibleCourses.slice(0, 6).map(course => {
                  const progress = getProgress(course.id).progreso;
                  return (
                    <motion.article key={course.id} variants={fadeUp} className="card">
                      <h3 style={{ fontWeight: 800, marginBottom: 6 }}>{course.titulo}</h3>
                      <p style={{ color: 'var(--text-sec)', fontSize: '0.875rem', marginBottom: 14 }}>{course.descripcion || 'Sin descripción.'}</p>
                      {user?.rol === 'estudiante' && <ProgressRing value={progress} size={64} stroke={6} />}
                      <button className="btn btn-secondary" onClick={() => navigate(user?.rol === 'estudiante' ? `/leccion/${course.id}` : '/cursos')}>
                        Abrir curso
                      </button>
                    </motion.article>
                  );
                })}
              </motion.div>
            )}
          </section>
        </>
      )}
    </AppLayout>
  );
}
