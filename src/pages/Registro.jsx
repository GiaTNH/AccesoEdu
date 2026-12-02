import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Eye, EyeOff, UserPlus, CheckCircle, ArrowLeft } from 'lucide-react';
import { motion } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { isSupabaseEnabled } from '../lib/backendMode';

const RULES = [
  { test: v => v.length >= 8,           label: 'Mínimo 8 caracteres' },
  { test: v => /[A-Z]/.test(v),         label: 'Una letra mayúscula' },
  { test: v => /[0-9]/.test(v),         label: 'Un número' },
  { test: v => /[^A-Za-z0-9]/.test(v),  label: 'Un carácter especial' },
];

export default function Registro() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ nombre: '', email: '', password: '', confirm: '', institucion: '', plan: 'basico' });
  const [showPass, setShowPass]       = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState('');
  const [done, setDone]               = useState(false);

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const passRules = RULES.map(r => ({ ...r, ok: r.test(form.password) }));
  const passStrong = passRules.every(r => r.ok);
  const passMatch  = form.password === form.confirm && form.confirm.length > 0;

  const validate = () => {
    if (!form.nombre.trim())       return 'El nombre es obligatorio.';
    if (!form.email.includes('@')) return 'Ingresa un correo válido.';
    if (!form.institucion.trim())  return 'El nombre de la institución es obligatorio.';
    if (!passStrong)               return 'La contraseña no cumple los requisitos.';
    if (!passMatch)                return 'Las contraseñas no coinciden.';
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const err = validate();
    if (err) { setError(err); return; }
    setError(''); setLoading(true);

    if (!isSupabaseEnabled()) {
      setError('El servicio de autenticación no está configurado.');
      setLoading(false);
      return;
    }

    const { data, error: rpcError } = await supabase.rpc('sp_registrar_institucion', {
      p_nombre: form.institucion.trim(),
      p_slug: form.institucion.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      p_plan: form.plan,
      p_email_admin: form.email.trim().toLowerCase(),
      p_nombre_admin: form.nombre.trim(),
      p_password_admin: form.password,
    });

    if (rpcError || !data) {
      setError('No se pudo completar el registro. Verifica los datos o consulta al administrador de tu institución.');
      setLoading(false);
      return;
    }

    setLoading(false);
    setDone(true);
  };

  if (done) {
    return (
      <div className="login-root" style={{ alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
        <motion.div
          className="login-card"
          style={{ textAlign: 'center', maxWidth: 420 }}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'var(--success-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
            <CheckCircle size={36} color="var(--success)" aria-hidden="true" />
          </div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: 10 }}>¡Cuenta creada!</h2>
          {isSupabaseEnabled()
            ? <p style={{ color: 'var(--text-sec)', marginBottom: 24 }}>Revisa tu correo para confirmar tu cuenta antes de ingresar.</p>
            : <p style={{ color: 'var(--text-sec)', marginBottom: 24 }}>El servicio de autenticación no está configurado en este entorno.</p>
          }
          <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => navigate('/login')}>
            Ir al inicio de sesión
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <>
      <a href="#registro-form" className="skip-link">Saltar al formulario de registro</a>
      <div className="login-root">
        {/* Panel izquierdo */}
        <motion.div
          className="login-left"
          initial={{ opacity: 0, x: -50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="login-orb login-orb-1" aria-hidden="true" />
          <div className="login-orb login-orb-2" aria-hidden="true" />
          <div className="login-brand">
            <div className="login-brand-icon" aria-hidden="true"><BookOpen size={22} /></div>
            <div>
              <span className="login-brand-name">AccesoEdu</span>
              <span className="login-brand-sub">Plataforma educativa accesible</span>
            </div>
          </div>
          <h1 className="login-hero-title">Únete a la<br /><span className="login-hero-accent">comunidad</span></h1>
          <p className="login-hero-desc">Crea tu cuenta y accede a cursos diseñados para todos, con herramientas de accesibilidad integradas.</p>
          <div style={{ marginTop: 'auto', paddingTop: 40 }}>
            <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem' }}>¿Ya tienes cuenta?</p>
            <button
              onClick={() => navigate('/login')}
              style={{ background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.2)', color: '#fff', borderRadius: 12, padding: '10px 20px', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 700, marginTop: 8, display: 'flex', alignItems: 'center', gap: 8 }}
              aria-label="Volver al inicio de sesión"
            >
              <ArrowLeft size={16} aria-hidden="true" /> Iniciar sesión
            </button>
          </div>
        </motion.div>

        {/* Panel derecho */}
        <div className="login-right">
          <motion.div
            className="login-card"
            id="registro-form"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.15 }}
            style={{ maxWidth: 460 }}
          >
            <div className="login-card-header">
              <h2>Crear cuenta</h2>
              <p>Registro público para crear una institución y su primer administrador.</p>
            </div>

            {error && (
              <motion.div role="alert" aria-live="assertive" className="alert alert-error" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                {error}
              </motion.div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label htmlFor="r-nombre" className="form-label">Nombre completo</label>
                <input id="r-nombre" type="text" required value={form.nombre} onChange={e => set('nombre', e.target.value)} placeholder="Tu nombre completo" className="form-input" autoComplete="name" aria-required="true" />
              </div>

              <div className="form-group">
                <label htmlFor="r-email" className="form-label">Correo electrónico</label>
                <input id="r-email" type="email" required value={form.email} onChange={e => set('email', e.target.value)} placeholder="tu@institucion.edu" className="form-input" autoComplete="email" aria-required="true" />
              </div>

              <div className="form-group">
                <label htmlFor="r-inst" className="form-label">Institución</label>
                <input id="r-inst" type="text" required value={form.institucion} onChange={e => set('institucion', e.target.value)} placeholder="Nombre de tu institución" className="form-input" autoComplete="organization" aria-required="true" />
              </div>

              <div className="form-group">
                <label htmlFor="r-plan" className="form-label">Plan de suscripción</label>
                <select id="r-plan" value={form.plan} onChange={e => set('plan', e.target.value)} className="form-input">
                  <option value="basico">Básico</option>
                  <option value="profesional">Profesional</option>
                  <option value="enterprise">Enterprise</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="r-pass" className="form-label">Contraseña</label>
                <div style={{ position: 'relative' }}>
                  <input id="r-pass" type={showPass ? 'text' : 'password'} required value={form.password} onChange={e => set('password', e.target.value)} placeholder="Mínimo 8 caracteres" className="form-input" style={{ paddingRight: 48 }} autoComplete="new-password" aria-required="true" aria-describedby="pass-rules" />
                  <button type="button" onClick={() => setShowPass(v => !v)} aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'} className="login-eye-btn">
                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {form.password.length > 0 && (
                  <ul id="pass-rules" style={{ listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: '6px 12px', marginTop: 8 }} aria-label="Requisitos de contraseña">
                    {passRules.map(r => (
                      <li key={r.label} style={{ fontSize: '0.72rem', fontWeight: 600, color: r.ok ? 'var(--success)' : 'var(--text-sec)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span aria-hidden="true">{r.ok ? '✓' : '○'}</span> {r.label}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="r-confirm" className="form-label">Confirmar contraseña</label>
                <div style={{ position: 'relative' }}>
                  <input id="r-confirm" type={showConfirm ? 'text' : 'password'} required value={form.confirm} onChange={e => set('confirm', e.target.value)} placeholder="Repite tu contraseña" className="form-input" style={{ paddingRight: 48, borderColor: form.confirm.length > 0 ? (passMatch ? 'var(--success)' : 'var(--error)') : undefined }} autoComplete="new-password" aria-required="true" aria-describedby="confirm-hint" />
                  <button type="button" onClick={() => setShowConfirm(v => !v)} aria-label={showConfirm ? 'Ocultar confirmación' : 'Mostrar confirmación'} className="login-eye-btn">
                    {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {form.confirm.length > 0 && (
                  <p id="confirm-hint" style={{ fontSize: '0.72rem', marginTop: 5, fontWeight: 600, color: passMatch ? 'var(--success)' : 'var(--error)' }} aria-live="polite">
                    {passMatch ? '✓ Las contraseñas coinciden' : '✗ Las contraseñas no coinciden'}
                  </p>
                )}
              </div>

              <motion.button
                type="submit"
                className="btn btn-primary login-submit-btn"
                disabled={loading}
                whileHover={{ scale: loading ? 1 : 1.02 }}
                whileTap={{ scale: loading ? 1 : 0.97 }}
              >
                {loading
                  ? <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span className="spinner-sm" aria-hidden="true" /> Creando cuenta…</span>
                  : <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><UserPlus size={16} aria-hidden="true" /> Crear cuenta</span>
                }
              </motion.button>
            </form>
          </motion.div>
        </div>
      </div>
    </>
  );
}
