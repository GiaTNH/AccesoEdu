import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, BookOpen, Accessibility, Users, Award, Zap, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';

const BENEFITS = [
  { icon: Accessibility, text: 'Herramientas de accesibilidad configurables' },
  { icon: Users,         text: 'Espacios para distintas instituciones' },
  { icon: Award,         text: 'Opciones para adaptar texto, contraste y movimiento' },
  { icon: Zap,           text: 'Adaptable a tus necesidades' },
];

export default function Login() {
  const [email, setEmail]     = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);
  const { login }  = useAuth();
  const navigate   = useNavigate();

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
      <a href="#login-form" className="skip-link">Saltar al formulario de inicio de sesión</a>

      <div className="login-root">
        {/* ── Panel izquierdo ── */}
        <motion.div
          className="login-left"
          initial={{ opacity: 0, x: -50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        >
          {/* Orbes decorativos */}
          <div className="login-orb login-orb-1" aria-hidden="true" />
          <div className="login-orb login-orb-2" aria-hidden="true" />
          <div className="login-orb login-orb-3" aria-hidden="true" />

          {/* Logo */}
          <div className="login-brand">
            <div className="login-brand-icon" aria-hidden="true">
              <BookOpen size={22} />
            </div>
            <div>
              <span className="login-brand-name">AccesoEdu</span>
              <span className="login-brand-sub">Plataforma educativa accesible</span>
            </div>
          </div>

          <h1 className="login-hero-title">
            Aprende sin<br />
            <span className="login-hero-accent">barreras</span>
          </h1>
          <p className="login-hero-desc">
            Una plataforma diseñada desde el primer día para que todos puedan aprender, sin importar sus capacidades.
          </p>

          <ul className="login-benefits" aria-label="Características de la plataforma">
            {BENEFITS.map(({ icon: Icon, text }, i) => (
              <motion.li
                key={text}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4 + i * 0.1 }}
                className="login-benefit-item"
              >
                <div className="login-benefit-icon" aria-hidden="true">
                  <Icon size={16} />
                </div>
                <span>{text}</span>
              </motion.li>
            ))}
          </ul>

          {/* Estadísticas */}
          <div className="login-stats" aria-label="Estadísticas de la plataforma">
            {[['500+', 'Estudiantes'], ['50+', 'Cursos'], ['5+', 'Ajustes de accesibilidad']].map(([val, lbl]) => (
              <div key={lbl} className="login-stat">
                <span className="login-stat-val">{val}</span>
                <span className="login-stat-lbl">{lbl}</span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* ── Panel derecho ── */}
        <div className="login-right">
          <motion.div
            className="login-card"
            id="login-form"
            tabIndex={-1}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.15 }}
          >
            <div className="login-card-header">
              <h2>Iniciar sesión</h2>
              <p>Ingresa a tu cuenta institucional</p>
            </div>

            {error && (
              <motion.div
                role="alert"
                aria-live="assertive"
                className="alert alert-error"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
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
                  aria-required="true"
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
                    aria-required="true"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(v => !v)}
                    aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    className="login-eye-btn"
                  >
                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <motion.button
                type="submit"
                className="btn btn-primary login-submit-btn"
                disabled={loading}
                whileHover={{ scale: loading ? 1 : 1.02 }}
                whileTap={{ scale: loading ? 1 : 0.97 }}
              >
                {loading ? (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="spinner-sm" aria-hidden="true" />
                    Ingresando…
                  </span>
                ) : (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    Ingresar <ArrowRight size={16} aria-hidden="true" />
                  </span>
                )}
              </motion.button>
            </form>

          </motion.div>
        </div>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </>
  );
}
