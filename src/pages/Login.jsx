import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, BookOpen, Accessibility, Users, Award, Zap } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';

const BENEFITS = [
  { icon: Accessibility, text: 'Diseñado para todos los estudiantes' },
  { icon: Users,         text: 'Multi-institución con datos aislados' },
  { icon: Award,         text: 'Cumple estándares WCAG 2.2 AA' },
  { icon: Zap,           text: 'Adaptable a tus necesidades de accesibilidad' },
];

export default function Login() {
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(false);
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);
  const { login }   = useAuth();
  const navigate    = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const result = await login(email, password);
    setLoading(false);
    if (result.ok) navigate('/dashboard');
    else setError(result.error);
  };

  return (
    <>
      <a href="#login-form" className="skip-link">Saltar al contenido</a>
      <div style={{ display: 'flex', minHeight: '100vh' }}>

        {/* Panel izquierdo */}
        <motion.div
          initial={{ opacity: 0, x: -40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          style={{
            flex: '0 0 45%',
            background: 'linear-gradient(160deg, #2E1A4F 0%, #4B2A78 60%, #6D3FB5 100%)',
            display: 'flex', flexDirection: 'column',
            justifyContent: 'center', padding: '56px 48px',
            color: '#fff', position: 'relative', overflow: 'hidden',
          }}
        >
          {/* Círculos decorativos */}
          <div style={{ position: 'absolute', top: -80, right: -80, width: 300, height: 300, borderRadius: '50%', background: 'rgba(255,255,255,0.04)', pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', bottom: -60, left: -60, width: 240, height: 240, borderRadius: '50%', background: 'rgba(255,255,255,0.05)', pointerEvents: 'none' }} />

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 52, position: 'relative' }}>
            <div style={{ width: 50, height: 50, borderRadius: 16, background: 'rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <BookOpen size={24} />
            </div>
            <div>
              <span style={{ fontSize: '1.5rem', fontWeight: 800, display: 'block', lineHeight: 1 }}>AccesoEdu</span>
              <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.55)', fontWeight: 600 }}>Plataforma educativa accesible</span>
            </div>
          </div>

          <h1 style={{ fontSize: '1.875rem', fontWeight: 800, marginBottom: 12, lineHeight: 1.25, position: 'relative' }}>
            Educación accesible<br />para todos
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.7)', marginBottom: 44, fontSize: '0.9375rem', position: 'relative' }}>
            Una plataforma diseñada con inclusión desde el primer día.
          </p>

          <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 18, position: 'relative' }}>
            {BENEFITS.map(({ icon: Icon, text }, i) => (
              <motion.li
                key={text}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + i * 0.1, duration: 0.4 }}
                style={{ display: 'flex', alignItems: 'center', gap: 14 }}
              >
                <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(255,255,255,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Icon size={18} aria-hidden="true" />
                </div>
                <span style={{ fontSize: '0.9375rem', color: 'rgba(255,255,255,0.88)' }}>{text}</span>
              </motion.li>
            ))}
          </ul>
        </motion.div>

        {/* Panel derecho */}
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', padding: '32px' }}>
          <motion.div
            className="card"
            id="login-form"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            style={{ width: '100%', maxWidth: 440, boxShadow: '0 8px 40px rgba(75,42,120,0.12)' }}
          >
            <h2 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: 6 }}>Iniciar sesión</h2>
            <p style={{ color: 'var(--text-sec)', marginBottom: 28, fontSize: '0.9375rem' }}>
              Ingresa a tu cuenta institucional
            </p>

            {error && (
              <motion.div
                role="alert"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="alert alert-error"
              >
                {error}
              </motion.div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label htmlFor="email" className="form-label">Correo electrónico</label>
                <input
                  id="email" type="email" required
                  value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="tu@institucion.edu"
                  autoComplete="email"
                  className="form-input"
                />
              </div>

              <div className="form-group">
                <label htmlFor="password" className="form-label">Contraseña</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="password"
                    type={showPass ? 'text' : 'password'}
                    required
                    value={password} onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="form-input"
                    style={{ paddingRight: 48 }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(v => !v)}
                    aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-sec)', display: 'flex' }}
                  >
                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.875rem', fontWeight: 600 }}>
                  <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} style={{ width: 16, height: 16, accentColor: 'var(--purple)' }} />
                  Recordar sesión
                </label>
                <a href="#" style={{ color: 'var(--purple)', fontSize: '0.875rem', fontWeight: 600, textDecoration: 'none' }}>
                  ¿Olvidaste tu contraseña?
                </a>
              </div>

              <motion.button
                type="submit"
                className="btn btn-primary"
                disabled={loading}
                style={{ width: '100%', justifyContent: 'center', padding: '14px', fontSize: '1rem' }}
                whileHover={{ scale: loading ? 1 : 1.02 }}
                whileTap={{ scale: loading ? 1 : 0.97 }}
              >
                {loading ? (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.4)', borderTopColor: '#fff', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.7s linear infinite' }} />
                    Ingresando…
                  </span>
                ) : 'Ingresar'}
              </motion.button>
            </form>

            <p style={{ textAlign: 'center', marginTop: 20, fontSize: '0.875rem', color: 'var(--text-sec)' }}>
              ¿No tienes cuenta?{' '}
              <a href="#" style={{ color: 'var(--purple)', fontWeight: 700, textDecoration: 'none' }}>Crear cuenta</a>
            </p>

            <div style={{ marginTop: 20, padding: '12px 16px', background: 'var(--bg)', borderRadius: 12, border: '1px solid var(--border)' }}>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-sec)', fontWeight: 600, marginBottom: 4 }}>Credenciales de demo:</p>
              <p style={{ fontSize: '0.75rem', color: 'var(--text)' }}><strong>ana@uni-nacional.edu</strong> / password123</p>
            </div>
          </motion.div>
        </div>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </>
  );
}
