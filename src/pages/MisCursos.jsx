import { BookOpen, PlayCircle, Calculator, Globe, Code, CheckCircle, Clock, Search } from 'lucide-react';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { AppLayout } from '../components/AppLayout';
import { ProgressRing } from '../components/ProgressRing';
import { useProgress } from '../context/ProgressContext';
import { useNavigate } from 'react-router-dom';

const COURSES = [
  { id: 1, title: 'Matemáticas Básicas',            desc: 'Álgebra y geometría fundamental',  icon: Calculator, color: '#4B2A78', bg: '#EFE6FA', lessons: 5, nextLesson: 'Ecuaciones lineales',    duracion: '5h 30min', categoria: 'Ciencias' },
  { id: 2, title: 'Historia Universal',              desc: 'Desde la antigüedad al siglo XX',  icon: Globe,       color: '#0E7C7B', bg: '#E0F4F4', lessons: 3, nextLesson: 'La Revolución Francesa', duracion: '3h 20min', categoria: 'Humanidades' },
  { id: 3, title: 'Introducción a la Programación', desc: 'Python para principiantes',         icon: Code,        color: '#8A5300', bg: '#FFF0D2', lessons: 3, nextLesson: 'Funciones avanzadas',    duracion: '4h 10min', categoria: 'Tecnología' },
];

const stagger = { show: { transition: { staggerChildren: 0.1 } } };
const fadeUp  = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };

export default function MisCursos() {
  const { getProgress } = useProgress();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');

  const filtered = COURSES.filter(c =>
    c.title.toLowerCase().includes(search.toLowerCase()) ||
    c.categoria.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AppLayout>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, marginBottom: 28 }}>
        <div>
          <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.6875rem', fontWeight: 800, marginBottom: 4, outline: 'none' }}>
            Mis cursos
          </h1>
          <p style={{ color: 'var(--text-sec)', fontSize: '0.9375rem' }}>
            {COURSES.length} cursos inscritos · Universidad Nacional
          </p>
        </div>
        <div style={{ position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-sec)', pointerEvents: 'none' }} />
          <input
            type="search"
            placeholder="Buscar curso…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="form-input"
            style={{ paddingLeft: 38, width: 220 }}
            aria-label="Buscar cursos"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><BookOpen size={32} color="var(--purple)" /></div>
          <p style={{ fontWeight: 700, fontSize: '1rem' }}>No se encontraron cursos</p>
          <p style={{ color: 'var(--text-sec)', fontSize: '0.875rem' }}>Intenta con otro término de búsqueda</p>
        </div>
      ) : (
        <motion.div
          variants={stagger}
          initial="hidden"
          animate="show"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 20 }}
        >
          {filtered.map(({ id, title, desc, icon: Icon, color, bg, lessons, nextLesson, duracion, categoria }) => {
            const { progreso, completadas } = getProgress(id);
            return (
              <motion.article key={id} variants={fadeUp} className="course-card">
                <div style={{ background: bg, padding: '20px 20px 16px', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ width: 48, height: 48, borderRadius: 14, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
                      <Icon size={24} color={color} aria-hidden="true" />
                    </div>
                    <span className="badge" style={{ background: color + '18', color, alignSelf: 'flex-start' }}>{categoria}</span>
                  </div>
                  <ProgressRing value={progreso} size={56} stroke={5} color={color} bg={bg} />
                </div>

                <div style={{ padding: '16px 20px 20px' }}>
                  <h2 style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 4 }}>{title}</h2>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-sec)', marginBottom: 14 }}>{desc}</p>

                  <div style={{ display: 'flex', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <BookOpen size={13} color="var(--text-sec)" aria-hidden="true" />
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-sec)' }}>{lessons} lecciones</span>
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <CheckCircle size={13} color="var(--success)" aria-hidden="true" />
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-sec)' }}>{completadas.length} completadas</span>
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Clock size={13} color="var(--text-sec)" aria-hidden="true" />
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-sec)' }}>{duracion}</span>
                    </span>
                  </div>

                  <div style={{ marginBottom: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-sec)', fontWeight: 600 }}>Progreso</span>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color }}>{progreso}%</span>
                    </div>
                    <div className="progress-bar-wrap" role="progressbar" aria-valuenow={progreso} aria-valuemin={0} aria-valuemax={100} aria-label={`Progreso: ${progreso}%`}>
                      <motion.div
                        className="progress-bar-fill"
                        style={{ background: `linear-gradient(90deg, ${color}, ${color}bb)` }}
                        initial={{ width: 0 }}
                        animate={{ width: `${progreso}%` }}
                        transition={{ duration: 0.9, delay: 0.2, ease: 'easeOut' }}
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
                    onClick={() => navigate(`/leccion/${id}`)}
                    aria-label={`Continuar curso ${title}`}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                  >
                    <PlayCircle size={15} aria-hidden="true" /> Continuar curso
                  </motion.button>
                </div>
              </motion.article>
            );
          })}
        </motion.div>
      )}
    </AppLayout>
  );
}
