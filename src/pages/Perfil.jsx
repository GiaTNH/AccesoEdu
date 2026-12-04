import { useRef, useState } from 'react';
import { User, Mail, Building, Shield, Save, CheckCircle, Camera } from 'lucide-react';
import { motion } from 'framer-motion';
import { AppLayout, announce } from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { useRetainedState } from '../context/PageDraftContext';
import { supabase } from '../lib/supabase';

const ROL_LABEL = { estudiante: 'Estudiante', docente: 'Docente', admin: 'Dirección' };
const ROL_COLOR = { estudiante: 'var(--purple)', docente: 'var(--teal)', admin: 'var(--warn)' };
const ROL_BG    = { estudiante: 'var(--lilac)',  docente: '#E0F4F4',     admin: 'var(--warn-bg)' };

const fadeUp  = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } };
const stagger = { show: { transition: { staggerChildren: 0.1 } } };

export default function Perfil() {
  const { user, updateProfile, refreshProfile } = useAuth();
  const photoInputRef = useRef(null);
  const [nombre, setNombre] = useRetainedState(`perfil:${user?.id}:nombre`, user?.nombre || '');
  const [saving, setSaving] = useState(false);
  const [saved,  setSaved]  = useState(false);
  const [error,  setError]  = useState('');
  const [photoSaving, setPhotoSaving] = useState(false);
  const [photoMessage, setPhotoMessage] = useState('');
  const [photoError, setPhotoError] = useState('');

  const initials = nombre.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase();

  const handleSave = async (e) => {
    e.preventDefault();
    if (!nombre.trim()) { setError('El nombre no puede estar vacío.'); return; }
    setError('');
    setSaving(true);
    const result = await updateProfile({ nombre: nombre.trim() });
    setSaving(false);
    if (result.ok) {
      setSaved(true);
      announce('Perfil actualizado correctamente');
      setTimeout(() => setSaved(false), 3000);
    } else {
      setError(result.error || 'Error al guardar.');
    }
  };

  const handlePhotoChange = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setPhotoMessage('');
    setPhotoError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoError('Selecciona una imagen JPG, PNG o WebP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError('La foto no puede superar 5 MB.');
      return;
    }
    if (!supabase || !user?.id) {
      setPhotoError('El servicio de almacenamiento no está configurado.');
      return;
    }

    setPhotoSaving(true);
    const avatarPath = `${user.id}/profile`;
    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(avatarPath, file, {
        cacheControl: '3600',
        contentType: file.type,
        upsert: true,
      });
    if (uploadError) {
      setPhotoError(`No se pudo subir la foto: ${uploadError.message}`);
      setPhotoSaving(false);
      return;
    }

    const result = await updateProfile({ avatar_url: avatarPath });
    if (!result.ok) {
      setPhotoError(result.error || 'No se pudo guardar la foto en el perfil.');
      setPhotoSaving(false);
      return;
    }

    const refreshedProfile = await refreshProfile();
    setPhotoSaving(false);
    if (!refreshedProfile?.avatar_url) {
      setPhotoError('La foto se guardó, pero no se pudo cargar. Inténtalo de nuevo más tarde.');
      return;
    }
    setPhotoMessage('Foto de perfil actualizada.');
    announce('Foto de perfil actualizada');
  };

  return (
    <AppLayout>
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} style={{ marginBottom: 28 }}>
          <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.6875rem', fontWeight: 800, marginBottom: 6, outline: 'none' }}>
            Mi perfil
          </h1>
          <p style={{ color: 'var(--text-sec)', fontSize: '0.9375rem' }}>
            Administra tu información personal y configuración de cuenta.
          </p>
        </motion.div>

        <motion.div variants={stagger} initial="hidden" animate="show" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* Avatar + info */}
          <motion.div variants={fadeUp} className="card" style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative' }}>
              <div style={{
                width: 88, height: 88, borderRadius: '50%',
                background: 'linear-gradient(135deg, var(--purple), var(--purple-light))',
                color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 800, fontSize: '1.75rem', flexShrink: 0,
                boxShadow: '0 4px 20px rgba(75,42,120,0.3)',
                overflow: 'hidden',
              }} aria-hidden="true">
                {user?.avatar_url ? (
                  <img src={user.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : initials}
              </div>
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                disabled={photoSaving}
                aria-label="Cambiar foto de perfil"
                style={{
                position: 'absolute', bottom: 0, right: 0,
                width: 28, height: 28, borderRadius: '50%',
                background: 'var(--purple)', border: '2px solid #fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer',
                color: '#fff',
              }}>
                <Camera size={13} color="#fff" />
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoChange}
                aria-label="Seleccionar foto de perfil"
                style={{ display: 'none' }}
              />
            </div>
            <div>
              <h2 style={{ fontWeight: 800, fontSize: '1.25rem', marginBottom: 6 }}>{user?.nombre}</h2>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <span className="chip" style={{ background: ROL_BG[user?.rol], color: ROL_COLOR[user?.rol] }}>
                  <Shield size={11} aria-hidden="true" /> {ROL_LABEL[user?.rol]}
                </span>
                <span className="chip chip-neutral">
                  <Building size={11} aria-hidden="true" /> {user?.institucion}
                </span>
              </div>
            </div>
          </motion.div>
          {(photoError || photoMessage || photoSaving) && (
            <p role={photoError ? 'alert' : 'status'} aria-live={photoError ? 'assertive' : 'polite'} style={{ color: photoError ? 'var(--error)' : 'var(--text-sec)' }}>
              {photoError || (photoSaving ? 'Subiendo foto…' : photoMessage)}
            </p>
          )}

          {/* Formulario */}
          <motion.div variants={fadeUp} className="card">
            <h2 style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
              <User size={16} color="var(--purple)" aria-hidden="true" /> Información personal
            </h2>

            {error && (
              <div role="alert" className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>
            )}

            <form onSubmit={handleSave}>
              <div className="form-group">
                <label htmlFor="p-nombre" className="form-label">Nombre completo</label>
                <input
                  id="p-nombre"
                  type="text"
                  required
                  value={nombre}
                  onChange={e => setNombre(e.target.value)}
                  className="form-input"
                  placeholder="Tu nombre completo"
                  autoComplete="name"
                />
              </div>

              <div className="form-group">
                <label htmlFor="p-email" className="form-label">Correo electrónico</label>
                <input
                  id="p-email"
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="form-input"
                  style={{ opacity: 0.6, cursor: 'not-allowed' }}
                  aria-describedby="email-note"
                />
                <p id="email-note" style={{ fontSize: '0.75rem', color: 'var(--text-sec)', marginTop: 5 }}>
                  El correo no puede modificarse desde aquí.
                </p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 16 }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Rol</label>
                  <div className="form-input" style={{ display: 'flex', alignItems: 'center', gap: 8, opacity: 0.7, cursor: 'not-allowed' }}>
                    <Shield size={15} color={ROL_COLOR[user?.rol]} aria-hidden="true" />
                    {ROL_LABEL[user?.rol]}
                  </div>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Institución</label>
                  <div className="form-input" style={{ display: 'flex', alignItems: 'center', gap: 8, opacity: 0.7, cursor: 'not-allowed' }}>
                    <Building size={15} color="var(--text-sec)" aria-hidden="true" />
                    {user?.institucion}
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 24 }}>
                <motion.button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving}
                  style={{ padding: '12px 28px' }}
                  whileHover={{ scale: saving ? 1 : 1.02 }}
                  whileTap={{ scale: saving ? 1 : 0.97 }}
                >
                  {saving ? (
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ width: 15, height: 15, border: '2px solid rgba(255,255,255,0.4)', borderTopColor: '#fff', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} />
                      Guardando…
                    </span>
                  ) : saved ? (
                    <><CheckCircle size={16} aria-hidden="true" /> ¡Guardado!</>
                  ) : (
                    <><Save size={16} aria-hidden="true" /> Guardar cambios</>
                  )}
                </motion.button>
              </div>
            </form>
          </motion.div>

          {/* Info de cuenta */}
          <motion.div variants={fadeUp} className="card">
            <h2 style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Mail size={16} color="var(--purple)" aria-hidden="true" /> Información de cuenta
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[
                { label: 'Correo',      value: user?.email || '—' },
                { label: 'Rol',         value: ROL_LABEL[user?.rol] || '—' },
                { label: 'Institución', value: user?.institucion || '—' },
              ].map(({ label, value }) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                  <span style={{ fontSize: '0.875rem', color: 'var(--text-sec)', fontWeight: 600 }}>{label}</span>
                  <span style={{ fontSize: '0.875rem', fontWeight: 700 }}>{value}</span>
                </div>
              ))}
            </div>
          </motion.div>

        </motion.div>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </AppLayout>
  );
}
