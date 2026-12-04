import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Accessibility, Users, Award, ArrowRight, ArrowLeft } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { getAuthRedirect } from '../lib/authFlow';
import { useAccessibility } from '../context/AccessibilityContext';
import { useSpeechNav } from '../context/SpeechNavContext';

const BENEFITS = [
  { icon: Users, text: 'Aprende a tu ritmo' },
  { icon: Accessibility, text: 'Accesible para todos' },
  { icon: Award, text: 'Tu institución, tu espacio' },
];

export default function Login() {
  const [email, setEmail]     = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError]     = useState('');
  const [recoveryMessage, setRecoveryMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const { login }  = useAuth();
  const { update } = useAccessibility();
  const { enabled, supported, setEnabled } = useSpeechNav();
  const navigate   = useNavigate();
  const [searchParams] = useSearchParams();
  const recovering = searchParams.get('modo') === 'recuperar';

  const clearLoginFields = () => {
    setEmail('');
    setPassword('');
    setShowPass(false);
    setError('');
    setRecoveryMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const result = await login(email, password);
    setLoading(false);
    if (result.ok) {
      setEmail('');
      setPassword('');
      setShowPass(false);
      navigate('/dashboard');
    }
    else setError(result.error);
  };

  const handleRecovery = async (event) => {
    event.preventDefault();
    setError('');
    setRecoveryMessage('');
    if (!supabase) {
      setError('El servicio de autenticación no está configurado.');
      return;
    }

    setLoading(true);
    const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: getAuthRedirect('/establecer-contrasena'),
    });
    setLoading(false);

    if (recoveryError) {
      setError('No pudimos procesar la solicitud ahora. Revisa el correo e inténtalo nuevamente.');
      return;
    }
    setRecoveryMessage('Si el correo corresponde a una cuenta, recibirás instrucciones para restablecer tu contraseña.');
  };

  return (
    <>
      <button
        type="button"
        className="login-voice-button"
        aria-pressed={enabled}
        onClick={() => {
          if (!supported) {
            speak('Este navegador no admite síntesis de voz.');
            return;
          }
          update('voiceGuide', !enabled);
          setEnabled(!enabled);
        }}
      >
        Activar asistente de voz
        <span aria-hidden="true"> · Voz: {enabled ? 'activada' : 'desactivada'}</span>
      </button>
      <a href="#login-form" className="skip-link">Saltar al formulario de inicio de sesión</a>

      <main className="login-root">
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

          <div className="login-brand">
            <img className="login-brand-logo" src="/logo.png" alt="AccesoEdu" />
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
              <h2>{recovering ? 'Recuperar contraseña' : 'Iniciar sesión'}</h2>
              <p>{recovering ? 'Te enviaremos instrucciones si el correo corresponde a una cuenta.' : 'Ingresa a tu cuenta institucional'}</p>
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

            {recoveryMessage && <p role="status" aria-live="polite" className="alert alert-success">{recoveryMessage}</p>}

            {recovering ? (
              <>
                <form onSubmit={handleRecovery} autoComplete="off">
                  <div className="form-group">
                    <label htmlFor="email" className="form-label">Correo electrónico</label>
                    <input
                      id="email"
                      name="recovery-email"
                      type="email"
                      required
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="tu@institucion.edu"
                      autoComplete="off"
                      className="form-input"
                    />
                  </div>
                  <motion.button type="submit" className="btn btn-primary login-submit-btn" disabled={loading}>
                    {loading ? 'Enviando…' : 'Enviar instrucciones'}
                  </motion.button>
                </form>
                <p style={{ marginTop: 18 }}>
                  <Link className="auth-link" to="/login" onClick={clearLoginFields}><ArrowLeft size={14} aria-hidden="true" /> Volver al inicio de sesión</Link>
                </p>
              </>
            ) : (
            <form onSubmit={handleSubmit} noValidate autoComplete="off">
              <div className="form-group">
                <label htmlFor="email" className="form-label">Correo electrónico</label>
                <input
                  id="email" type="email" required
                  name="accesoedu-account"
                  value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="tu@institucion.edu"
                  autoComplete="off"
                  className="form-input"
                  aria-required="true"
                />
              </div>

              <div className="form-group">
                <label htmlFor="password" className="form-label">Contraseña</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="password"
                    name="accesoedu-secret"
                    type={showPass ? 'text' : 'password'}
                    required
                    value={password} onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="new-password"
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
            )}

            {!recovering && (
              <div className="login-auth-links">
                <Link className="auth-link" to="/login?modo=recuperar" onClick={clearLoginFields}>¿Olvidaste tu contraseña?</Link>
                <p>¿Tu institución aún no usa AccesoEdu? <Link className="auth-link" to="/registro">Registrar mi institución</Link></p>
                <p className="auth-invitation-note">Los estudiantes y docentes reciben una invitación de su institución.</p>
              </div>
            )}
          </motion.div>
        </div>
      </main>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </>
  );
}
