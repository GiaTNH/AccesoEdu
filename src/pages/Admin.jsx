import { useState, useRef, useEffect } from 'react';
import { Users, UserPlus, Edit2, UserX, CheckCircle, XCircle, GraduationCap, BookOpen, TrendingUp, Shield, X, Save } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { AppLayout, announce } from '../components/AppLayout';
import { useNotif } from '../context/NotifContext';

const fadeUp  = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } };
const stagger = { show: { transition: { staggerChildren: 0.07 } } };

const PLAN = { nombre: 'Enterprise · demo', total: 150 };

const INIT_USERS = [
  { id: 1, nombre: 'Ana García López',    email: 'ana@uni-nacional.edu',    rol: 'estudiante', activo: true,  creado: '12 Mar 2024' },
  { id: 2, nombre: 'Prof. Carlos Mendoza',email: 'carlos@uni-nacional.edu', rol: 'docente',    activo: true,  creado: '01 Ene 2024' },
  { id: 3, nombre: 'Dirección de ejemplo', email: 'admin@uni-nacional.edu',  rol: 'admin',      activo: true,  creado: '01 Ene 2024' },
  { id: 4, nombre: 'María Torres Vega',   email: 'maria@uni-nacional.edu',  rol: 'estudiante', activo: true,  creado: '20 Mar 2024' },
  { id: 5, nombre: 'Jorge Ramírez',       email: 'jorge@uni-nacional.edu',  rol: 'estudiante', activo: false, creado: '05 Feb 2024' },
  { id: 6, nombre: 'Dra. Lucía Flores',   email: 'lucia@uni-nacional.edu',  rol: 'docente',    activo: true,  creado: '15 Ene 2024' },
  { id: 7, nombre: 'Pedro Castillo',      email: 'pedro@uni-nacional.edu',  rol: 'estudiante', activo: true,  creado: '28 Mar 2024' },
];

const ROL_CFG = {
  admin:      { icon: Shield,       label: 'Dirección',  color: 'var(--purple)', bg: 'var(--lilac)' },
  docente:    { icon: GraduationCap,label: 'Docente',    color: 'var(--teal)',   bg: '#E0F4F4' },
  estudiante: { icon: BookOpen,     label: 'Estudiante', color: 'var(--warn)',   bg: 'var(--warn-bg)' },
};

function Avatar({ nombre, size = 36 }) {
  const initials = nombre.split(' ').slice(0, 2).map(n => n[0]).join('');
  const palette = ['#4B2A78','#0E7C7B','#8A5300','#17703F'];
  const bg = palette[nombre.charCodeAt(0) % palette.length];
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', background: bg, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: size * 0.33, flexShrink: 0 }} aria-hidden="true">
      {initials}
    </div>
  );
}

function Modal({ title, onClose, children }) {
  const firstRef = useRef(null);
  const dialogRef = useRef(null);
  const returnFocusRef = useRef(null);

  useEffect(() => {
    returnFocusRef.current = document.activeElement;
    firstRef.current?.focus();
    return () => {
      if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus();
    };
  }, []);

  const handleKeyDown = event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }

    if (event.key !== 'Tab') return;

    const focusableItems = Array.from(
      dialogRef.current?.querySelectorAll(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      ) || []
    );
    if (focusableItems.length === 0) {
      event.preventDefault();
      return;
    }

    const first = focusableItems[0];
    const last = focusableItems[focusableItems.length - 1];
    if (!dialogRef.current?.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
    } else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <motion.div
      role="dialog" aria-modal="true" aria-labelledby="modal-title"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 300, padding: 16 }}
      onClick={e => e.target === e.currentTarget && onClose()}
      onKeyDown={handleKeyDown}
    >
      <motion.div
        ref={dialogRef}
        className="card"
        style={{ width: '100%', maxWidth: 460 }}
        initial={{ scale: 0.94, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.94, y: 20 }}
        transition={{ type: 'spring', stiffness: 340, damping: 28 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <h2 id="modal-title" style={{ fontWeight: 800, fontSize: '1.25rem' }}>{title}</h2>
          <button className="btn btn-icon" onClick={onClose} aria-label="Cerrar modal" ref={firstRef}><X size={16} aria-hidden="true" /></button>
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}

function UserFormFields({ form, setForm }) {
  return (
    <>
      {[{ id: 'f-nombre', label: 'Nombre completo', type: 'text', key: 'nombre', ph: 'Nombre Apellido' }, { id: 'f-email', label: 'Correo electrónico', type: 'email', key: 'email', ph: 'correo@institucion.edu' }].map(f => (
        <div key={f.id} className="form-group">
          <label htmlFor={f.id} className="form-label">{f.label}</label>
          <input id={f.id} type={f.type} required value={form[f.key]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} placeholder={f.ph} className="form-input" />
        </div>
      ))}
      <div className="form-group">
        <label htmlFor="f-rol" className="form-label">Rol</label>
        <select id="f-rol" value={form.rol} onChange={e => setForm(p => ({ ...p, rol: e.target.value }))} className="form-input">
          <option value="estudiante">Estudiante</option>
          <option value="docente">Docente</option>
        </select>
      </div>
    </>
  );
}

export default function Admin() {
  const [usuarios, setUsuarios] = useState(INIT_USERS);
  const [filterRol, setFilterRol] = useState('estudiante');
  const [showAdd, setShowAdd] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [form, setForm] = useState({ nombre: '', email: '', rol: 'estudiante' });
  const { add: addNotif } = useNotif();

  const activos = usuarios.filter(u => u.activo).length;
  const usoPct = Math.round((activos / PLAN.total) * 100);
  const filtered = usuarios.filter(u => u.rol === filterRol);

  const toggleActive = (u) => {
    // Respetar límite del plan al activar
    if (!u.activo && activos >= PLAN.total) {
      announce('Límite del plan alcanzado. No se pueden activar más usuarios.');
      addNotif('⚠️ Límite del plan alcanzado. Renueva para agregar más usuarios.');
      return;
    }
    setUsuarios(prev => prev.map(x => x.id === u.id ? { ...x, activo: !x.activo } : x));
    announce(`Usuario ${u.nombre} ${u.activo ? 'desactivado' : 'activado'}`);
    addNotif(`Usuario ${u.nombre} ${u.activo ? 'desactivado' : 'activado'}`);
  };

  const openEdit = (u) => { setEditUser(u); setForm({ nombre: u.nombre, email: u.email, rol: u.rol }); };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    setUsuarios(prev => prev.map(u => u.id === editUser.id ? { ...u, ...form } : u));
    announce(`Usuario ${form.nombre} actualizado`);
    addNotif(`Usuario ${form.nombre} actualizado correctamente`);
    setEditUser(null);
  };

  const handleAddUser = (e) => {
    e.preventDefault();
    if (!form.nombre || !form.email) return;
    if (activos >= PLAN.total) {
      announce('Límite del plan alcanzado.');
      addNotif('⚠️ Límite del plan alcanzado. No se pueden agregar más usuarios activos.');
      return;
    }
    const nuevo = { id: Date.now(), ...form, activo: true, creado: new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }) };
    setUsuarios(prev => [...prev, nuevo]);
    announce(`Usuario ${form.nombre} creado`);
    addNotif(`Nuevo usuario creado: ${form.nombre}`);
    setForm({ nombre: '', email: '', rol: 'estudiante' });
    setShowAdd(false);
  };

  const STATS = [
    { icon: Users,        label: 'Total usuarios',    value: usuarios.length,                    color: 'var(--purple)', bg: 'var(--lilac)' },
    { icon: BookOpen,     label: 'Estudiantes activos',value: usuarios.filter(u => u.rol === 'estudiante' && u.activo).length, color: 'var(--teal)', bg: '#E0F4F4' },
    { icon: GraduationCap,label: 'Docentes',           value: usuarios.filter(u => u.rol === 'docente').length,               color: 'var(--warn)', bg: 'var(--warn-bg)' },
    { icon: TrendingUp,   label: 'Usuarios activos',   value: activos,                            color: 'var(--success)', bg: 'var(--success-bg)' },
  ];

  return (
    <AppLayout>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        {/* Cabecera */}
        <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.6875rem', fontWeight: 800, marginBottom: 4, outline: 'none' }}>
              Panel de Dirección
            </h1>
            <p style={{ color: 'var(--text-sec)', fontSize: '0.9375rem' }}>Universidad Nacional · Multi-tenant</p>
          </div>
          <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} className="btn btn-primary" onClick={() => { setForm({ nombre: '', email: '', rol: 'estudiante' }); setShowAdd(true); }} aria-label="Agregar nuevo usuario">
            <UserPlus size={16} aria-hidden="true" /> Nuevo usuario
          </motion.button>
        </motion.div>

        {/* Tarjeta del plan */}
        <div className="card" style={{ marginBottom: 24, background: 'linear-gradient(135deg, #2E1A4F, #4B2A78)', color: '#fff', border: 'none' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 48, height: 48, borderRadius: 14, background: 'rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Users size={22} aria-hidden="true" />
              </div>
              <div>
                <p style={{ opacity: 0.7, fontSize: '0.8rem', marginBottom: 2 }}>Capacidad institucional</p>
                <p style={{ fontWeight: 800, fontSize: '1.1rem' }}>{PLAN.nombre}</p>
              </div>
            </div>
            <div style={{ flex: 1, maxWidth: 320 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: '0.875rem', opacity: 0.85 }}>Usuarios activos</span>
                <span style={{ fontWeight: 800 }}>{activos} / {PLAN.total}</span>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.2)', borderRadius: 4, height: 8, overflow: 'hidden' }} role="progressbar" aria-valuenow={activos} aria-valuemin={0} aria-valuemax={PLAN.total} aria-label={`${activos} de ${PLAN.total} usuarios activos`}>
                <div style={{ width: `${usoPct}%`, height: '100%', background: '#FFB400', borderRadius: 4, transition: 'width 0.4s' }} />
              </div>
              <p style={{ fontSize: '0.75rem', opacity: 0.7, marginTop: 6 }}>Límite ilustrativo. La facturación no está integrada en esta versión local.</p>
            </div>
          </div>
        </div>

        <div role="note" className="alert alert-warn" style={{ marginBottom: 20 }}>
          <Users size={17} aria-hidden="true" />
          Datos de demostración: los cambios de usuarios solo viven en esta sesión y aún no se guardan en PostgreSQL.
        </div>

        {/* Estadísticas */}
        <motion.div variants={stagger} initial="hidden" animate="show" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: 16, marginBottom: 24 }}>
          {STATS.map(({ icon: Icon, label, value, color, bg }) => (
            <motion.div key={label} variants={fadeUp} className="stat-card">
              <div className="stat-icon" style={{ background: bg }}>
                <Icon size={20} color={color} aria-hidden="true" />
              </div>
              <div>
                <p style={{ fontSize: '1.5rem', fontWeight: 800, lineHeight: 1 }}>{value}</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-sec)', marginTop: 3 }}>{label}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* Tabla */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <h2 style={{ fontWeight: 700, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Users size={16} color="var(--purple)" aria-hidden="true" /> Usuarios de la institución
            </h2>
            <div style={{ display: 'flex', gap: 6 }} role="group" aria-label="Filtrar por rol">
              {['estudiante', 'docente', 'admin'].map(r => (
                <button key={r} onClick={() => setFilterRol(r)} className={filterRol === r ? 'btn btn-primary' : 'btn btn-secondary'} style={{ padding: '6px 14px', fontSize: '0.8rem' }} aria-pressed={filterRol === r}>
                  {ROL_CFG[r].label === 'Dirección' ? 'Dirección' : ROL_CFG[r].label}
                </button>
              ))}
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }} aria-label="Lista de usuarios de la institución">
              <thead>
                <tr style={{ background: 'var(--bg)' }}>
                  {['Usuario', 'Correo', 'Rol', 'Estado', 'Registrado', 'Acciones'].map(h => (
                    <th key={h} scope="col" style={{ padding: '12px 20px', textAlign: 'left', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-sec)', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((u, idx) => {
                  const rc = ROL_CFG[u.rol];
                  const RIcon = rc.icon;
                  return (
                    <tr key={u.id} style={{ borderTop: '1px solid var(--border)', background: idx % 2 === 0 ? '#fff' : 'var(--bg)' }}>
                      <td style={{ padding: '13px 20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <Avatar nombre={u.nombre} />
                          <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>{u.nombre}</span>
                        </div>
                      </td>
                      <td style={{ padding: '13px 20px', fontSize: '0.875rem', color: 'var(--text-sec)' }}>{u.email}</td>
                      <td style={{ padding: '13px 20px' }}>
                        <span className="chip" style={{ background: rc.bg, color: rc.color }}>
                          <RIcon size={11} aria-hidden="true" /> {rc.label}
                        </span>
                      </td>
                      <td style={{ padding: '13px 20px' }}>
                        <span className={`chip ${u.activo ? 'chip-success' : 'chip-error'}`}>
                          {u.activo ? <><CheckCircle size={11} aria-hidden="true" /> Activo</> : <><XCircle size={11} aria-hidden="true" /> Inactivo</>}
                        </span>
                      </td>
                      <td style={{ padding: '13px 20px', fontSize: '0.8rem', color: 'var(--text-sec)' }}>{u.creado}</td>
                      <td style={{ padding: '13px 20px' }}>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.8rem' }} onClick={() => openEdit(u)} aria-label={`Editar usuario ${u.nombre}`}>
                            <Edit2 size={13} aria-hidden="true" /> Editar
                          </button>
                          <button
                            className="btn"
                            onClick={() => toggleActive(u)}
                            style={{ padding: '6px 12px', fontSize: '0.8rem', background: u.activo ? 'var(--error-bg)' : 'var(--success-bg)', color: u.activo ? 'var(--error)' : 'var(--success)', border: 'none', borderRadius: 14 }}
                            aria-label={u.activo ? `Desactivar ${u.nombre}` : `Activar ${u.nombre}`}
                          >
                            <UserX size={13} aria-hidden="true" /> {u.activo ? 'Desactivar' : 'Activar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modales animados */}
      <AnimatePresence>
      {showAdd && (
        <Modal title="Nuevo usuario" onClose={() => setShowAdd(false)}>
          <form onSubmit={handleAddUser}>
            <UserFormFields form={form} setForm={setForm} />
            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setShowAdd(false)}>Cancelar</button>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }}><UserPlus size={15} aria-hidden="true" /> Crear usuario</button>
            </div>
          </form>
        </Modal>
      )}
      </AnimatePresence>

      <AnimatePresence>
      {editUser && (
        <Modal title={`Editar: ${editUser.nombre}`} onClose={() => setEditUser(null)}>
          <form onSubmit={handleSaveEdit}>
            <UserFormFields form={form} setForm={setForm} />
            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setEditUser(null)}>Cancelar</button>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }}><Save size={15} aria-hidden="true" /> Guardar cambios</button>
            </div>
          </form>
        </Modal>
      )}
      </AnimatePresence>
    </AppLayout>
  );
}
