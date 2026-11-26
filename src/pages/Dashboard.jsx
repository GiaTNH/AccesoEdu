import { BookOpen, Clock, CheckCircle, PlayCircle, Calculator, Globe, Code, TrendingUp, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { AppLayout } from '../components/AppLayout';
import { ProgressRing } from '../components/ProgressRing';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../context/ProgressContext';
import { useNavigate } from 'react-router-dom';

const COURSES = [
  { id: 1, title: 'Matemáticas Básicas',           desc: 'Álgebra y geometría fundamental',  icon: Calculator, color: '#4B2A78', bg: '#EFE6FA', lessons: 5, nextLesson: 'Ecuaciones lineales',    tag: 'En progreso' },
  { id: 2, title: 'Historia Universal',             desc: 'Desde la antigüedad al siglo XX',  icon: Globe,       color: '#0E7C7B', bg: '#E0F4F4', lessons: 3, nextLesson: 'La Revolución Francesa', tag: 'En progreso' },
  { id: 3, title: 'Introducción a la Programación', desc: 'Python para principiantes',        icon: Code,        color: '#8A5300', bg: '#FFF0D2', lessons: 3, nextLesson: 'Funciones avanzadas',    tag: 'Casi listo' },
];

const fadeUp = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };
const stagger = { show: { transition: { staggerChildren: 0.08 } } };

export default function Dashboard() {
  const { user } = useAuth();
  const { getProgress } = useProgress();
  const navigate = useNavigate();
  const firstName = user?.nombre?.split(' ')[0] || 'Estudiante';

  const progresses = COURSES.map(c => ({ ...c, progress: getProgress(c.id).progreso }));
  const totalCompletadas = COURSES.reduce((a, c) => a + getProgress(c.id).completadas.length, 0);
  const avgProgress = Math.round(progresses.reduce((a, c) => a + c.progress, 0) / COURSES.length);

  const STATS = [
    { icon: BookOpen,    label: 'Cursos activos',        value: COURSES.length,    color: '#4B2A78', bg: '#EFE6FA' },
    { icon: CheckCircle, label: 'Lecciones completadas', value: totalCompletadas,  color: '#17703F', bg: '#DFF3E7' },
    { icon: Clock,       label: 'Progreso promedio',     value: `${avgProgress}%`, color: '#0E7C7B', bg: '#E0F4F4' },
  ];

  return (
    <AppLayout>
      {/* Banner */}
      <motion.section
        aria-label="Bienvenida y lección actual"
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        style={{
          background: 'linear-gradient(135deg, #2E1A4F 0%, #4B2A78 60%, #6D3FB5 100%)',
          borderRadius: 24, padding: '36px 40px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          marginBottom: 28, color: '#fff', flexWrap: 'wrap', gap: 20,
          boxShadow: '0 8px 32px rgba(75,42,120,0.25)',
          position: 'relative', overflow: 'hidden',
        }}
      >
        {/* Decoración de fondo */}
        <div style={{
          position: 'absolute', top: -40, right: 120,
          width: 200, height: 200, borderRadius: '50%',
          background: 'rgba(255,255,255,0.05)', pointerEvents: 'none',
        }} />
        <div style={{
          position: 'absolute', bottom: -60, right: -20,
          width: 260, height: 260, borderRadius: '50%',
          background: 'rgba(255,255,255,0.04)', pointerEvents: 'none',
        }} />

        <div style={{ position: 'relative' }}>
          <p style={{ color: 'rgba(255,255,255,0.65)', fontSize: '0.8125rem', marginBottom: 6, fontWeight: 600, letterSpacing: '0.5px', textTransform: 'uppercase' }}>
            ¡Bienvenido de vuelta!
          </p>
          <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.875rem', fontWeight: 800, marginBottom: 8, outline: 'none', lineHeight: 1.2 }}>
            Hola, {firstName} 👋
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.9375rem', marginBottom: 24 }}>
            Continúa donde lo dejaste: <strong>Ecuaciones lineales</strong>
          </p>
          <motion.button
            className="btn"
            onClick={() => navigate('/leccion/1')}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.97 }}
            style={{ background: '#fff', color: 'var(--purple)', fontWeight: 700, boxShadow: '0 4px 16px rgba(0,0,0,0.15)' }}
          >
            <PlayCircle size={18} aria-hidden="true" /> Continuar lección
          </motion.button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 20, position: 'relative' }}>
          <ProgressRing value={progresses[0].progress} size={100} stroke={9} color="#FFB400" bg="rgba(255,255,255,0.18)" />
          <div>
            <p style={{ color: 'rgba(255,255,255,0.65)', fontSize: '0.75rem', fontWeight: 600, marginBottom: 4 }}>Progreso actual</p>
            <p style={{ fontWeight: 800, fontSize: '1.0625rem' }}>Matemáticas Básicas</p>
            <p style={{ color: 'rgba(255,255,255,0.65)', fontSize: '0.8rem', marginTop: 2 }}>{progresses[0].progress}% completado</p>
          </div>
        </div>
      </motion.section>

      {/* Estadísticas */}
      <motion.section
        aria-label="Estadísticas de aprendizaje"
        variants={stagger}
        initial="hidden"
        animate="show"
        style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 32 }}
      >
        {STATS.map(({ icon: Icon, label, value, color, bg }) => (
          <motion.div key={label} variants={fadeUp} className="stat-card">
            <div className="stat-icon" style={{ background: bg }}>
              <Icon size={22} color={color} aria-hidden="true" />
            </div>
            <div>
              <p style={{ fontSize: '1.625rem', fontWeight: 800, lineHeight: 1, color: 'var(--text)' }}>{value}</p>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-sec)', marginTop: 4 }}>{label}</p>
            </div>
          </motion.div>
        ))}
      </motion.section>

      {/* Cursos */}
      <section aria-label="Mis cursos">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <h2 style={{ fontSize: '1.125rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
            <TrendingUp size={18} color="var(--purple)" aria-hidden="true" /> Mis cursos
          </h2>
          <motion.button
            className="btn btn-ghost"
            style={{ fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: 6 }}
            onClick={() => navigate('/cursos')}
            whileHover={{ x: 3 }}
          >
            Ver todos <ArrowRight size={15} />
          </motion.button>
        </div>

        <motion.div
          variants={stagger}
          initial="hidden"
          animate="show"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20 }}
        >
          {progresses.map(({ id, title, desc, icon: Icon, color, bg, progress, lessons, nextLesson, tag }) => (
            <motion.article
              key={id}
              variants={fadeUp}
              className="course-card"
              onClick={() => navigate(`/leccion/${id}`)}
              role="button"
              tabIndex={0}
              aria-label={`${title}, ${progress}% completado`}
              onKeyDown={e => e.key === 'Enter' && navigate(`/leccion/${id}`)}
            >
              {/* Header coloreado */}
              <div style={{ background: bg, padding: '20px 20px 16px', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ width: 46, height: 46, borderRadius: 14, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 10px rgba(0,0,0,0.1)' }}>
                    <Icon size={22} color={color} aria-hidden="true" />
                  </div>
                  <span className="badge" style={{ background: color + '18', color }}>{tag}</span>
                </div>
                <ProgressRing value={progress} size={54} stroke={5} color={color} bg={bg} />
              </div>

              {/* Contenido */}
              <div style={{ padding: '16px 20px 20px' }}>
                <h3 style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 4, color: 'var(--text)' }}>{title}</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-sec)', marginBottom: 14 }}>{desc}</p>

                {/* Barra de progreso */}
                <div style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-sec)', fontWeight: 600 }}>{lessons} lecciones</span>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color }}>{progress}%</span>
                  </div>
                  <div className="progress-bar-wrap">
                    <motion.div
                      className="progress-bar-fill"
                      style={{ background: `linear-gradient(90deg, ${color}, ${color}cc)` }}
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                      transition={{ duration: 0.8, delay: 0.3, ease: 'easeOut' }}
                    />
                  </div>
                </div>

                <div style={{ background: 'var(--bg)', borderRadius: 10, padding: '9px 12px', marginBottom: 14, fontSize: '0.8rem', border: '1px solid var(--border)' }}>
                  <span style={{ color: 'var(--text-sec)' }}>Siguiente: </span>
                  <span style={{ fontWeight: 600 }}>{nextLesson}</span>
                </div>

                <motion.button
                  className="btn btn-primary"
                  style={{ width: '100%', padding: '10px', fontSize: '0.875rem' }}
                  onClick={e => { e.stopPropagation(); navigate(`/leccion/${id}`); }}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                >
                  <PlayCircle size={15} aria-hidden="true" /> Continuar
                </motion.button>
              </div>
            </motion.article>
          ))}
        </motion.div>
      </section>
    </AppLayout>
  );
}
