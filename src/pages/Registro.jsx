import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, UserPlus, CheckCircle, ArrowLeft } from 'lucide-react';
import { motion } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { isSupabaseEnabled } from '../lib/backendMode';
import { useRetainedState } from '../context/PageDraftContext';

async function getRegistrationError(error) {
  const response = error?.context;
  if (response && typeof response.clone === 'function') {
    try {
      const body = await response.clone().json();
      if (typeof body?.error === 'string') return body.error;
    } catch {
      return 'No se pudo leer la respuesta de registro. Revisa los logs de la Edge Function.';
    }
  }
  if (error?.name === 'FunctionsFetchError') {
    return 'No se pudo conectar con la función de registro. Comprueba que esté desplegada y que Supabase esté disponible.';
  }
  return 'No se pudo completar el registro. Revisa la configuración y los logs de registrar-institucion.';
}

export default function Registro() {
  const navigate = useNavigate();
  const [form, setForm, clearFormDraft] = useRetainedState(
    'registro:form',
    { nombre: '', email: '', institucion: '', plan: 'basico' },
  );
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState('');
  const [done, setDone]               = useState(false);

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const validate = () => {
    if (!form.nombre.trim())       return 'El nombre es obligatorio.';
    if (!form.email.includes('@')) return 'Ingresa un correo válido.';
    if (!form.institucion.trim())  return 'El nombre de la institución es obligatorio.';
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

    let data;
    let rpcError;
    try {
      ({ data, error: rpcError } = await supabase.functions.invoke('registrar-institucion', {
        body: {
          nombre: form.institucion.trim(),
          email: form.email.trim().toLowerCase(),
          nombreAdmin: form.nombre.trim(),
          plan: form.plan,
        },
      }));
    } catch {
      setError('No se pudo completar el registro. Inténtalo nuevamente más tarde.');
      setLoading(false);
      return;
    }

    if (rpcError || !data?.ok) {
      setError(rpcError
        ? await getRegistrationError(rpcError)
        : data?.error || 'No se pudo completar el registro. Revisa los logs de registrar-institucion.');
      setLoading(false);
      return;
    }

    setLoading(false);
    clearFormDraft();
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
            ?             <p style={{ color: 'var(--text-sec)', marginBottom: 24 }}>Te enviamos una invitación. Abre el enlace para confirmar tu correo y crear una contraseña.</p>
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
