import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Users, UserPlus, Edit2, UserX, CheckCircle, XCircle, GraduationCap, Accessibility,
  BookOpen, TrendingUp, Shield, X, Save, Mail,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { AppLayout, announce } from '../components/AppLayout';
import { useNotif } from '../context/NotifContext';
import { useAuth } from '../context/AuthContext';
import { useRetainedState } from '../context/PageDraftContext';
import { supabase } from '../lib/supabase';
import { useFeatureData } from '../shared/hooks/useFeatureData';
import { INITIAL_ACCESSIBILITY_PROFILES } from '../features/accessibility/initialProfiles';

const PLAN_LIMITS = { basico: 30, profesional: 150, enterprise: 500 };
const PLAN_NAMES = { basico: 'Básico', profesional: 'Profesional', enterprise: 'Enterprise' };
const ROLES = {
  admin: { icon: Shield, label: 'Dirección', color: 'var(--purple)', bg: 'var(--lilac)' },
  docente: { icon: GraduationCap, label: 'Docente', color: 'var(--teal)', bg: '#E0F4F4' },
  estudiante: { icon: BookOpen, label: 'Estudiante', color: 'var(--warn)', bg: 'var(--warn-bg)' },
};
const ACCESSIBILITY_TOGGLES = [
  { field: 'subtitles', label: 'Subtítulos predeterminados' },
  { field: 'reduceMotion', label: 'Reducir animaciones' },
  { field: 'voiceGuide', label: 'Guía por voz de AccesoEdu' },
  { field: 'cursorLarge', label: 'Cursor grande' },
  { field: 'highlightLinks', label: 'Resaltar enlaces' },
  { field: 'readingRuler', label: 'Regla de lectura' },
  { field: 'distractionFree', label: 'Modo sin distracciones' },
];
const CONTRAST_OPTIONS = [
  ['normal', 'Normal'],
  ['alto', 'Alto'],
  ['oscuro', 'Oscuro'],
  ['alto-amarillo', 'Alto contraste amarillo'],
  ['daltonismo', 'Distinción de colores'],
];

async function getFunctionErrorMessage(error, fallback) {
  const response = error?.context;
  if (response && typeof response.clone === 'function') {
    try {
      const body = await response.clone().json();
      if (typeof body?.error === 'string') return body.error;
      if (typeof body?.message === 'string') return body.message;
    } catch {
      return `La Edge Function respondió con HTTP ${response.status}, pero no se pudo leer el detalle.`;
    }
  }
  return error?.message || fallback;
}

function Avatar({ nombre, size = 36 }) {
  const initials = nombre.split(' ').slice(0, 2).map(part => part[0]).join('');
  const palette = ['#4B2A78', '#0E7C7B', '#8A5300', '#17703F'];
  const bg = palette[(nombre.charCodeAt(0) || 0) % palette.length];
  return (
    <div
      style={{ width: size, height: size, borderRadius: '50%', background: bg, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: size * 0.33, flexShrink: 0 }}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}

function Modal({ title, onClose, children, icon: Icon, eyebrow = 'GESTIÓN DE USUARIOS', variant = 'default' }) {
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

    const focusableItems = Array.from(dialogRef.current?.querySelectorAll(
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])'
    ) || []);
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
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="admin-modal-backdrop"
      onClick={event => event.target === event.currentTarget && onClose()}
      onKeyDown={handleKeyDown}
    >
      <motion.div
        ref={dialogRef}
        className={`admin-modal-shell${variant === 'wide' ? ' admin-modal-shell--wide' : ''}`}
        initial={{ scale: 0.94, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.94, y: 20 }}
        transition={{ type: 'spring', stiffness: 340, damping: 28 }}
      >
        <div className="admin-modal-header">
          <div className="admin-modal-heading">
            {Icon && <span className="admin-modal-heading-icon"><Icon size={22} aria-hidden="true" /></span>}
            <div>
              <p className="admin-modal-eyebrow">{eyebrow}</p>
              <h2 id="modal-title">{title}</h2>
            </div>
          </div>
          <button className="admin-modal-close" onClick={onClose} aria-label="Cerrar ventana" ref={firstRef}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="admin-modal-content">{children}</div>
      </motion.div>
    </motion.div>
  );
}

function formatDate(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value));
}

export default function Admin() {
  const { user } = useAuth();
  const { add: addNotif } = useNotif();
  const [filterRole, setFilterRole] = useRetainedState(`admin:${user.id}:filterRole`, 'todos');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [showAdd, setShowAdd] = useRetainedState(`admin:${user.id}:showAdd`, false);
  const [editingUser, setEditingUser] = useRetainedState(`admin:${user.id}:editingUser`, null);
  const [accessibilityTarget, setAccessibilityTarget] = useState(null);
  const [accessibilityLoading, setAccessibilityLoading] = useState(false);
  const [accessibilityForm, setAccessibilityForm] = useState(null);
  const [accessibilityOriginal, setAccessibilityOriginal] = useState(null);
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [confirmTemporaryPassword, setConfirmTemporaryPassword] = useState('');
  const [form, setForm] = useRetainedState(`admin:${user.id}:form`, {
    nombre: '', email: '', rol: 'estudiante', mode: 'invite', accessibilityProfile: 'standard',
  });

  const loadAdminData = useCallback(async () => {
    if (!supabase) return { ok: false, error: 'El servicio de autenticación no está configurado.' };
    const [{ data, error }, institutionResult] = await Promise.all([
      supabase.functions.invoke('crear-usuario', { body: { action: 'list' } }),
      supabase.from('instituciones')
        .select('nombre, plan, max_usuarios')
        .eq('id', user.institucion_id)
        .maybeSingle(),
    ]);

    if (error || !Array.isArray(data?.users)) {
      return { ok: false, error: data?.error || (error
        ? await getFunctionErrorMessage(error, 'No se pudo cargar la lista de usuarios.')
        : 'No se pudo cargar la lista de usuarios.') };
    }
    if (institutionResult.error) {
      return { ok: false, error: 'No se pudo cargar la información de la institución.' };
    }

    return {
      ok: true,
      data: { users: data.users, institution: institutionResult.data },
    };
  }, [user.institucion_id]);

  const {
    data: adminData,
    loading,
    error: loadError,
    warning: loadWarning,
    reload: loadUsers,
  } = useFeatureData(loadAdminData, [user.id, user.institucion_id], 'admin:directory');
  const users = adminData?.users || [];
  const institution = adminData?.institution || null;

  const activeUsers = users.filter(account => account.activo).length;
  const maxUsers = institution?.max_usuarios || PLAN_LIMITS[institution?.plan] || 0;
  const usagePercent = maxUsers ? Math.min(100, Math.round((activeUsers / maxUsers) * 100)) : 0;
  const filteredUsers = users.filter(account => filterRole === 'todos' || account.rol === filterRole);
  const accessibilityChanges = accessibilityForm && accessibilityOriginal
    ? Object.fromEntries(Object.entries(accessibilityForm)
      .filter(([field, value]) => value !== accessibilityOriginal[field]))
    : {};

  const resetForm = () => {
    setForm({ nombre: '', email: '', rol: 'estudiante', mode: 'invite', accessibilityProfile: 'standard' });
    setTemporaryPassword('');
    setConfirmTemporaryPassword('');
  };

  const handleCreate = async event => {
    event.preventDefault();
    setActionError('');
    setStatusMessage('');
    if (!form.nombre.trim() || !form.email.trim()) {
      setActionError('Completa el nombre y el correo electrónico.');
      return;
    }
    if (form.mode === 'temporary' && temporaryPassword.length < 12) {
      setActionError('La contraseña temporal debe tener al menos 12 caracteres.');
      return;
    }
    if (form.mode === 'temporary' && temporaryPassword !== confirmTemporaryPassword) {
      setActionError('Las contraseñas temporales no coinciden.');
      return;
    }

    setBusy(true);
    const { data, error } = await supabase.functions.invoke('crear-usuario', {
      body: {
        action: 'create',
        mode: form.mode,
        nombre: form.nombre.trim(),
        email: form.email.trim().toLowerCase(),
        rol: form.rol,
        accessibilityProfile: form.rol === 'estudiante' ? form.accessibilityProfile : 'standard',
        ...(form.mode === 'temporary' ? { password: temporaryPassword } : {}),
      },
    });
    setBusy(false);
    if (error || !data?.id) {
      setActionError(data?.error || (error
        ? await getFunctionErrorMessage(error, 'No se pudo crear el usuario.')
        : 'No se pudo crear el usuario.'));
      return;
    }

    const message = form.mode === 'invite'
      ? `Invitación enviada a ${form.email.trim()}.`
      : `Usuario creado. Comparte la contraseña temporal de forma segura; deberá cambiarla al iniciar sesión.`;
    setStatusMessage(message);
    announce(message);
    addNotif(message);
    setShowAdd(false);
    resetForm();
    await loadUsers();
  };

  const handleUpdate = async (target, changes) => {
    setBusy(true);
    setActionError('');
    setStatusMessage('');
    const { data, error } = await supabase.functions.invoke('crear-usuario', {
      body: { action: 'update', userId: target.id, ...changes },
    });
    setBusy(false);
    if (error || !data?.ok) {
      setActionError(data?.error || (error
        ? await getFunctionErrorMessage(error, 'No se pudo actualizar el usuario.')
        : 'No se pudo actualizar el usuario.'));
      return false;
    }
    const message = `Se actualizaron los datos de ${target.nombre}.`;
    setStatusMessage(message);
    announce(message);
    addNotif(message);
    setEditingUser(null);
    await loadUsers();
    return true;
  };

  const handleSendAccessEmail = async target => {
    setBusy(true);
    setActionError('');
    setStatusMessage('');
    const { data, error } = await supabase.functions.invoke('crear-usuario', {
      body: { action: 'resend-access-email', userId: target.id },
    });
    setBusy(false);
    if (error || !data?.ok) {
      setActionError(data?.error || (error
        ? await getFunctionErrorMessage(error, 'No se pudo enviar el correo de acceso.')
        : 'No se pudo enviar el correo de acceso.'));
      return;
    }

    const message = data.emailType === 'invitation'
      ? `Se reenvió la invitación a ${target.email}.`
      : `Se envió un enlace para restablecer la contraseña a ${target.email}.`;
    setStatusMessage(message);
    announce(message);
    addNotif(message);
    setEditingUser(null);
  };

  const saveRole = async event => {
    event.preventDefault();
    if (editingUser && form.rol !== editingUser.rol) {
      await handleUpdate(editingUser, { rol: form.rol });
    }
  };

  const toggleActive = async target => {
    await handleUpdate(target, { activo: !target.activo });
  };

  const openAccessibilityEditor = async target => {
    setAccessibilityTarget(target);
    setAccessibilityForm(null);
    setAccessibilityOriginal(null);
    setAccessibilityLoading(true);
    setActionError('');

    const { data, error } = await supabase.functions.invoke('crear-usuario', {
      body: { action: 'get-accessibility-preferences', userId: target.id },
    });
    setAccessibilityLoading(false);
    if (error || !data?.preferences) {
      setActionError(data?.error || (error
        ? await getFunctionErrorMessage(error, 'No se pudieron cargar las preferencias de accesibilidad.')
        : 'No se pudieron cargar las preferencias de accesibilidad.'));
      return;
    }

    setAccessibilityForm(data.preferences);
    setAccessibilityOriginal(data.preferences);
  };

  const handleSaveAccessibilityPreferences = async event => {
    event.preventDefault();
    if (!accessibilityTarget || Object.keys(accessibilityChanges).length === 0) return;
    setBusy(true);
    setActionError('');
    setStatusMessage('');
    const { data, error } = await supabase.functions.invoke('crear-usuario', {
      body: {
        action: 'update-accessibility-preferences',
        userId: accessibilityTarget.id,
        preferences: accessibilityChanges,
      },
    });
    setBusy(false);
    if (error || !data?.ok) {
      setActionError(data?.error || (error
        ? await getFunctionErrorMessage(error, 'No se pudieron guardar las preferencias de accesibilidad.')
        : 'No se pudieron guardar las preferencias de accesibilidad.'));
      return;
    }

    const message = `Preferencias de accesibilidad actualizadas para ${accessibilityTarget.nombre}.`;
    setStatusMessage(message);
    announce(message);
    addNotif(message);
    setAccessibilityTarget(null);
    await loadUsers();
  };

  const stats = [
    { icon: Users, label: 'Total de usuarios', value: users.length, color: 'var(--purple)', bg: 'var(--lilac)' },
    { icon: BookOpen, label: 'Estudiantes activos', value: users.filter(account => account.rol === 'estudiante' && account.activo).length, color: 'var(--teal)', bg: '#E0F4F4' },
    { icon: GraduationCap, label: 'Docentes', value: users.filter(account => account.rol === 'docente').length, color: 'var(--warn)', bg: 'var(--warn-bg)' },
    { icon: TrendingUp, label: 'Usuarios activos', value: activeUsers, color: 'var(--success)', bg: 'var(--success-bg)' },
  ];

  return (
    <AppLayout>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}
        >
          <div>
            <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.6875rem', fontWeight: 800, marginBottom: 4, outline: 'none' }}>
              Usuarios y roles
            </h1>
            <p style={{ color: 'var(--text-sec)', fontSize: '0.9375rem' }}>
              Gestiona las cuentas y el acceso de {institution?.nombre || user.institucion || 'tu institución'}.
            </p>
          </div>
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="btn btn-primary"
            onClick={() => { resetForm(); setActionError(''); setShowAdd(true); }}
            aria-label="Agregar nuevo usuario"
          >
            <UserPlus size={16} aria-hidden="true" /> Nuevo usuario
          </motion.button>
        </motion.div>

        {(loadError || actionError) && (
          <div role="alert" aria-live="assertive" className="alert alert-error" style={{ marginBottom: 20 }}>
            {actionError || loadError}
          </div>
        )}
        {loadWarning && <div role="status" className="alert alert-warn" style={{ marginBottom: 20 }}>{loadWarning}</div>}
        {statusMessage && <p role="status" aria-live="polite" className="alert alert-success" style={{ marginBottom: 20 }}>{statusMessage}</p>}

        <div className="card" style={{ marginBottom: 24, background: 'linear-gradient(135deg, #2E1A4F, #4B2A78)', color: '#fff', border: 'none' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 48, height: 48, borderRadius: 14, background: 'rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Users size={22} aria-hidden="true" />
              </div>
              <div>
                <p style={{ opacity: 0.85, fontSize: '0.8rem', marginBottom: 2 }}>Capacidad institucional</p>
                <p style={{ fontWeight: 800, fontSize: '1.1rem' }}>
                  {PLAN_NAMES[institution?.plan] || 'Plan'} · {maxUsers || '—'} usuarios
                </p>
              </div>
            </div>
            <div style={{ flex: 1, maxWidth: 320 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: '0.875rem', opacity: 0.9 }}>Usuarios activos</span>
                <span style={{ fontWeight: 800 }}>{activeUsers} / {maxUsers || '—'}</span>
              </div>
              <div
                style={{ background: 'rgba(255,255,255,0.2)', borderRadius: 4, height: 8, overflow: 'hidden' }}
                role="progressbar"
                aria-valuenow={activeUsers}
                aria-valuemin={0}
                aria-valuemax={maxUsers || 1}
                aria-label={`${activeUsers} de ${maxUsers || 'sin límite visible'} usuarios activos`}
              >
                <div style={{ width: `${usagePercent}%`, height: '100%', background: '#FFB400', borderRadius: 4, transition: 'width 0.4s' }} />
              </div>
            </div>
          </div>
        </div>

        <motion.div
          initial="hidden"
          animate="show"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gap: 16, marginBottom: 24 }}
        >
          {stats.map(({ icon: Icon, label, value, color, bg }) => (
            <motion.div
              key={label}
              className="stat-card stat-card--pattern"
              style={{ '--stat-accent': color, '--stat-wash': bg }}
            >
              <div className="stat-icon" style={{ background: bg }}><Icon size={20} color={color} aria-hidden="true" /></div>
              <div>
                <p style={{ fontSize: '1.5rem', fontWeight: 800, lineHeight: 1 }}>{value}</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-sec)', marginTop: 3 }}>{label}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>

        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <h2 style={{ fontWeight: 700, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Users size={16} color="var(--purple)" aria-hidden="true" /> Usuarios de la institución
            </h2>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} role="group" aria-label="Filtrar usuarios por rol">
              {['todos', ...Object.keys(ROLES)].map(role => (
                <button
                  key={role}
                  onClick={() => setFilterRole(role)}
                  className={filterRole === role ? 'btn btn-primary' : 'btn btn-secondary'}
                  style={{ padding: '6px 14px', fontSize: '0.8rem' }}
                  aria-pressed={filterRole === role}
                >
                  {role === 'todos' ? 'Todos' : ROLES[role].label}
                </button>
              ))}
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }} aria-label="Lista real de usuarios de la institución">
              <thead>
                <tr style={{ background: 'var(--bg)' }}>
                  {['Usuario', 'Correo', 'Rol', 'Estado', 'Registrado', 'Acciones'].map(label => (
                    <th key={label} scope="col" style={{ padding: '12px 20px', textAlign: 'left', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-sec)', whiteSpace: 'nowrap' }}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="6" style={{ padding: 24, textAlign: 'center' }} role="status">Cargando usuarios…</td></tr>
                ) : filteredUsers.length === 0 ? (
                  <tr><td colSpan="6" style={{ padding: 24, textAlign: 'center', color: 'var(--text-sec)' }}>No hay usuarios para mostrar.</td></tr>
                ) : filteredUsers.map((account, index) => {
                  const role = ROLES[account.rol] || ROLES.estudiante;
                  const RoleIcon = role.icon;
                  const isSelf = account.id === user.id;
                  return (
                    <tr key={account.id} style={{ borderTop: '1px solid var(--border)', background: index % 2 === 0 ? '#fff' : 'var(--bg)' }}>
                      <td style={{ padding: '13px 20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <Avatar nombre={account.nombre} />
                          <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>{account.nombre}</span>
                        </div>
                      </td>
                      <td style={{ padding: '13px 20px', fontSize: '0.875rem', color: 'var(--text-sec)' }}>{account.email || '—'}</td>
                      <td style={{ padding: '13px 20px' }}>
                        <span className="chip" style={{ background: role.bg, color: role.color }}>
                          <RoleIcon size={11} aria-hidden="true" /> {role.label}
                        </span>
                      </td>
                      <td style={{ padding: '13px 20px' }}>
                        <span className={`chip ${account.activo ? 'chip-success' : 'chip-error'}`}>
                          {account.activo ? <><CheckCircle size={11} aria-hidden="true" /> Activo</> : <><XCircle size={11} aria-hidden="true" /> Inactivo</>}
                        </span>
                        {account.email && !account.email_confirmed_at && (
                          <small style={{ display: 'block', marginTop: 4 }}>Invitación pendiente</small>
                        )}
                        {account.debe_cambiar_contrasena && <small style={{ display: 'block', marginTop: 4 }}>Debe cambiar contraseña</small>}
                      </td>
                      <td style={{ padding: '13px 20px', fontSize: '0.8rem', color: 'var(--text-sec)' }}>{formatDate(account.creado_en)}</td>
                      <td style={{ padding: '13px 20px' }}>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            className="btn btn-secondary"
                            style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                            disabled={busy || isSelf}
                            onClick={() => {
                              setActionError('');
                              setForm(current => ({ ...current, rol: account.rol }));
                              setEditingUser(account);
                            }}
                            aria-label={`Editar usuario ${account.nombre}`}
                          >
                            <Edit2 size={13} aria-hidden="true" /> Editar
                          </button>
                          {account.rol === 'estudiante' && (
                            <button
                              className="btn btn-secondary"
                              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                              disabled={busy || accessibilityLoading || isSelf}
                              onClick={() => openAccessibilityEditor(account)}
                              aria-label={`Editar accesibilidad de ${account.nombre}`}
                            >
                              <Accessibility size={13} aria-hidden="true" /> Accesibilidad
                            </button>
                          )}
                          <button
                            className="btn"
                            disabled={busy || isSelf}
                            onClick={() => toggleActive(account)}
                            style={{ padding: '6px 12px', fontSize: '0.8rem', background: account.activo ? 'var(--error-bg)' : 'var(--success-bg)', color: account.activo ? 'var(--error)' : 'var(--success)', border: 'none', borderRadius: 14 }}
                            aria-label={account.activo ? `Desactivar ${account.nombre}` : `Activar ${account.nombre}`}
                          >
                            <UserX size={13} aria-hidden="true" /> {account.activo ? 'Desactivar' : 'Activar'}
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

      <AnimatePresence>
        {showAdd && (
          <Modal
            title="Invitar o crear usuario"
            eyebrow="NUEVO ACCESO INSTITUCIONAL"
            icon={UserPlus}
            variant="wide"
            onClose={() => setShowAdd(false)}
          >
            <form className="admin-modal-layout" onSubmit={handleCreate} noValidate>
              <aside className="admin-modal-aside admin-modal-aside--create">
                <span className="admin-modal-aside-icon"><Users size={24} aria-hidden="true" /></span>
                <p className="admin-modal-aside-kicker">GESTIÓN DE CUENTAS</p>
                <h3>Un nuevo espacio para aprender</h3>
                <p>Configura el acceso de forma segura y deja listas las preferencias que necesita cada estudiante.</p>
                <div className="admin-modal-aside-note">
                  <Shield size={17} aria-hidden="true" />
                  <span>Las invitaciones se envían desde la plataforma. Nunca compartas contraseñas por este formulario.</span>
                </div>
              </aside>

              <div className="admin-modal-fields">
                <div className="admin-modal-form-grid">
                  <div className="form-group">
                    <label htmlFor="user-name" className="form-label">Nombre completo</label>
                    <input id="user-name" className="form-input" value={form.nombre} onChange={event => setForm(current => ({ ...current, nombre: event.target.value }))} autoComplete="name" required />
                  </div>
                  <div className="form-group">
                    <label htmlFor="user-email" className="form-label">Correo electrónico</label>
                    <input id="user-email" type="email" className="form-input" value={form.email} onChange={event => setForm(current => ({ ...current, email: event.target.value }))} autoComplete="email" required />
                  </div>
                  <div className="form-group">
                    <label htmlFor="user-role" className="form-label">Rol</label>
                    <select id="user-role" className="form-input" value={form.rol} onChange={event => setForm(current => ({ ...current, rol: event.target.value }))}>
                      {Object.entries(ROLES).map(([role, config]) => <option key={role} value={role}>{config.label}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label htmlFor="user-mode" className="form-label">Método de acceso</label>
                    <select id="user-mode" className="form-input" value={form.mode} onChange={event => setForm(current => ({ ...current, mode: event.target.value }))}>
                      <option value="invite">Enviar invitación por correo</option>
                      <option value="temporary">Crear con contraseña temporal</option>
                    </select>
                  </div>
                  {form.rol === 'estudiante' && (
                    <div className="form-group admin-modal-form-full">
                      <label htmlFor="student-accessibility-profile" className="form-label">Preferencias iniciales de accesibilidad</label>
                      <select
                        id="student-accessibility-profile"
                        className="form-input"
                        value={form.accessibilityProfile || 'standard'}
                        onChange={event => setForm(current => ({ ...current, accessibilityProfile: event.target.value }))}
                      >
                        {INITIAL_ACCESSIBILITY_PROFILES.map(profile => (
                          <option key={profile.value} value={profile.value}>{profile.label}</option>
                        ))}
                      </select>
                      <span className="form-hint">Se aplican antes del primer ingreso; el estudiante podrá cambiarlas luego. No guardamos diagnósticos.</span>
                      <span className="admin-modal-profile-description">
                        {INITIAL_ACCESSIBILITY_PROFILES.find(profile => profile.value === (form.accessibilityProfile || 'standard'))?.description}
                      </span>
                    </div>
                  )}
                  {form.mode === 'temporary' && (
                    <>
                      <p className="form-hint admin-modal-form-full">
                        Usa al menos 12 caracteres y comparte la contraseña por un canal seguro. El estudiante deberá cambiarla al ingresar.
                      </p>
                      <div className="form-group">
                        <label htmlFor="temporary-password" className="form-label">Contraseña temporal</label>
                        <input id="temporary-password" type="password" autoComplete="new-password" className="form-input" value={temporaryPassword} onChange={event => setTemporaryPassword(event.target.value)} required />
                      </div>
                      <div className="form-group">
                        <label htmlFor="confirm-temporary-password" className="form-label">Confirmar contraseña</label>
                        <input id="confirm-temporary-password" type="password" autoComplete="new-password" className="form-input" value={confirmTemporaryPassword} onChange={event => setConfirmTemporaryPassword(event.target.value)} required />
                      </div>
                    </>
                  )}
                </div>
              </div>

              {actionError && <p role="alert" aria-live="assertive" className="alert alert-error admin-modal-feedback">{actionError}</p>}
              <div className="admin-modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowAdd(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  <UserPlus size={15} aria-hidden="true" /> {busy ? 'Procesando…' : form.mode === 'invite' ? 'Enviar invitación' : 'Crear usuario'}
                </button>
              </div>
            </form>
          </Modal>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {accessibilityTarget && (
          <Modal
            title="Editar accesibilidad"
            eyebrow="PERFIL DEL ESTUDIANTE"
            icon={Accessibility}
            variant="wide"
            onClose={() => setAccessibilityTarget(null)}
          >
            <form className="admin-modal-layout" onSubmit={handleSaveAccessibilityPreferences}>
              <aside className="admin-modal-aside admin-modal-aside--accessibility">
                <span className="admin-modal-aside-icon"><Accessibility size={24} aria-hidden="true" /></span>
                <p className="admin-modal-aside-kicker">AJUSTES PERSONALIZABLES</p>
                <h3>{accessibilityTarget.nombre}</h3>
                <p>Adapta la lectura y la visualización a las preferencias del estudiante.</p>
                <div className="admin-modal-aside-note">
                  <Shield size={17} aria-hidden="true" />
                  <span>Los demás ajustes personalizados del estudiante se conservan; solo se guardan los cambios que realices.</span>
                </div>
              </aside>

              <div className="admin-modal-fields">
                {accessibilityLoading && <p role="status" className="admin-modal-loading">Cargando preferencias actuales…</p>}
                {accessibilityForm && (
                  <>
                    <p className="form-hint admin-modal-updated-note">
                      Los cambios se guardan en la cuenta y se aplican cuando el estudiante recargue o vuelva a ingresar.
                    </p>
                    <div className="admin-modal-form-grid">
                      <div className="form-group">
                        <label htmlFor="admin-student-font-size" className="form-label">Tamaño de letra</label>
                        <select
                          id="admin-student-font-size"
                          className="form-input"
                          value={accessibilityForm.fontSize}
                          onChange={event => setAccessibilityForm(current => ({ ...current, fontSize: Number(event.target.value) }))}
                        >
                          {[100, 125, 150, 175, 200].map(size => <option key={size} value={size}>{size}%</option>)}
                        </select>
                      </div>
                      <div className="form-group">
                        <label htmlFor="admin-student-contrast" className="form-label">Contraste</label>
                        <select
                          id="admin-student-contrast"
                          className="form-input"
                          value={accessibilityForm.contrast}
                          onChange={event => setAccessibilityForm(current => ({ ...current, contrast: event.target.value }))}
                        >
                          {CONTRAST_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="admin-accessibility-options">
                      {ACCESSIBILITY_TOGGLES.map(({ field, label }) => (
                        <label key={field} className="admin-accessibility-option" htmlFor={`admin-student-${field}`}>
                          <input
                            id={`admin-student-${field}`}
                            type="checkbox"
                            checked={accessibilityForm[field]}
                            onChange={event => setAccessibilityForm(current => ({ ...current, [field]: event.target.checked }))}
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                    <p className="admin-modal-profile-description admin-modal-form-full">
                      La guía de voz de AccesoEdu no activa ni reemplaza NVDA, JAWS, VoiceOver o TalkBack.
                    </p>
                  </>
                )}
              </div>

              {actionError && <p role="alert" aria-live="assertive" className="alert alert-error admin-modal-feedback">{actionError}</p>}
              <div className="admin-modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setAccessibilityTarget(null)}>Cancelar</button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy || accessibilityLoading || !accessibilityForm || Object.keys(accessibilityChanges).length === 0}
                >
                  <Save size={15} aria-hidden="true" /> {busy ? 'Guardando…' : 'Guardar preferencias'}
                </button>
              </div>
            </form>
          </Modal>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editingUser && (
          <Modal title={`Editar usuario: ${editingUser.nombre}`} onClose={() => setEditingUser(null)}>
            <form onSubmit={saveRole}>
              <div className="form-group">
                <label htmlFor="edit-role" className="form-label">Rol nuevo</label>
                <select id="edit-role" className="form-input" value={form.rol} onChange={event => setForm(current => ({ ...current, rol: event.target.value }))}>
                  {Object.entries(ROLES).map(([role, config]) => <option key={role} value={role}>{config.label}</option>)}
                </select>
              </div>
              {actionError && <p role="alert" aria-live="assertive" className="alert alert-error" style={{ marginBottom: 12 }}>{actionError}</p>}
              {editingUser.email && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ width: '100%', marginBottom: 12 }}
                  disabled={busy}
                  onClick={() => handleSendAccessEmail(editingUser)}
                >
                  <Mail size={15} aria-hidden="true" />
                  {busy ? 'Enviando…' : editingUser.email_confirmed_at
                    ? 'Enviar enlace para restablecer contraseña'
                    : 'Reenviar invitación'}
                </button>
              )}
              <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setEditingUser(null)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={busy || form.rol === editingUser.rol}>
                  <Save size={15} aria-hidden="true" /> Guardar rol
                </button>
              </div>
            </form>
          </Modal>
        )}
      </AnimatePresence>
    </AppLayout>
  );
}
