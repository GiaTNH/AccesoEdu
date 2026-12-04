import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import { motion } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { getAuthRedirect, getPasswordValidationError, getRoleHomePath } from '../lib/authFlow';

function hasAuthErrorInUrl() {
  const url = new URL(window.location.href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  return ['error', 'error_code', 'error_description'].some(key => (
    url.searchParams.has(key) || fragment.has(key)
  ));
}

export default function EstablecerContrasena() {
  const navigate = useNavigate();
  const { user, refreshProfile } = useAuth();
  const [state, setState] = useState(() => (!supabase || hasAuthErrorInUrl() ? 'invalid' : 'checking'));
  const [password, setPassword] = useState('');
  const [passwordUpdated, setPasswordUpdated] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [email, setEmail] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [error, setError] = useState(() => (
    !supabase
      ? 'El servicio de autenticación no está configurado.'
      : hasAuthErrorInUrl()
        ? 'El enlace venció, no es válido o ya fue utilizado. Puedes solicitar otro.'
        : ''
  ));
  const [statusMessage, setStatusMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [successPath, setSuccessPath] = useState('');
  const headingRef = useRef(null);
  const passwordRef = useRef(null);
  const errorRef = useRef(null);

  useEffect(() => {
    if (!supabase || hasAuthErrorInUrl()) return undefined;

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (active && session && ['INITIAL_SESSION', 'SIGNED_IN', 'PASSWORD_RECOVERY', 'USER_UPDATED'].includes(event)) {
        setState('ready');
      }
    });

    supabase.auth.getSession().then(({ data: { session }, error: sessionError }) => {
      if (!active) return;
      if (sessionError || !session) {
        setState('invalid');
        setError('El enlace venció, no es válido o ya fue utilizado. Puedes solicitar otro.');
      } else {
        setState('ready');
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (state === 'ready') {
      passwordRef.current?.focus();
    } else if (state === 'invalid' || state === 'success') {
      headingRef.current?.focus();
    }
  }, [state]);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  useEffect(() => {
    if (state !== 'success') return undefined;
    const destination = successPath || getRoleHomePath(user?.rol);
    const timer = window.setTimeout(() => navigate(destination, { replace: true }), 1200);
    return () => window.clearTimeout(timer);
  }, [navigate, state, successPath, user?.rol]);

  const requestAnotherLink = async (event) => {
    event.preventDefault();
    setError('');
    setStatusMessage('');
    setLoading(true);
    const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: getAuthRedirect('/establecer-contrasena'),
    });
    setLoading(false);

    if (recoveryError) {
      setError('No pudimos enviar la solicitud ahora. Revisa el correo e inténtalo nuevamente.');
      return;
    }
    setStatusMessage('Si el correo corresponde a una cuenta, recibirás instrucciones para establecer una contraseña.');
  };

  const finishPasswordSetup = async () => {
    const profile = await refreshProfile();
    setLoading(false);
    if (!profile) {
      setError('La contraseña se actualizó, pero no pudimos cargar tu perfil. Vuelve a iniciar sesión.');
      return;
    }
    setSuccessPath(getRoleHomePath(profile.rol));
    setStatusMessage('Contraseña creada correctamente. Te llevaremos a tu panel.');
    setState('success');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setStatusMessage('');
    const validationError = getPasswordValidationError(password, confirmation);
    if (validationError) {
      setError(validationError);
      (password.length < 12 ? passwordRef : document.getElementById('confirm-password'))?.focus();
      return;
    }

    setLoading(true);
    if (!passwordUpdated) {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        if (user?.debe_cambiar_contrasena) {
          const { error: completionError } = await supabase.functions.invoke('crear-usuario', {
            body: { action: 'complete-password-change' },
          });
          if (!completionError) {
            setPasswordUpdated(true);
            await finishPasswordSetup();
            return;
          }
        }
        setLoading(false);
        if (/expired|invalid|session missing|token/i.test(updateError.message)) {
          setState('invalid');
          setError('El enlace venció o no es válido. Solicita otro para continuar.');
        } else {
          setError('No se pudo actualizar la contraseña. Inténtalo nuevamente.');
        }
        return;
      }
      setPasswordUpdated(true);
    }

    if (user?.debe_cambiar_contrasena) {
      const { error: completionError } = await supabase.functions.invoke('crear-usuario', {
        body: { action: 'complete-password-change' },
      });
      if (completionError) {
        setLoading(false);
        setError('La contraseña se actualizó, pero no pudimos completar el cambio obligatorio. Inténtalo otra vez.');
        return;
      }
    }

    await finishPasswordSetup();
  };

  return (
    <main className="login-root" style={{ alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
      <a href="#password-heading" className="skip-link">Saltar al contenido</a>
      <motion.section
        className="login-card"
        aria-labelledby="password-heading"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="login-brand" style={{ marginBottom: 24 }}>
          <div className="login-brand-icon" style={{ color: 'var(--purple)' }} aria-hidden="true">
            <KeyRound size={22} />
          </div>
          <div>
            <span className="login-brand-name" style={{ color: 'var(--text)' }}>AccesoEdu</span>
            <span className="login-brand-sub" style={{ color: 'var(--text-sec)' }}>Acceso seguro a tu cuenta</span>
          </div>
        </div>

        <h1 id="password-heading" ref={headingRef} tabIndex={-1} style={{ fontSize: '1.6rem', marginBottom: 8, outline: 'none' }}>
          {state === 'success' ? 'Contraseña lista' : 'Crea tu contraseña'}
        </h1>

        {error && <p ref={errorRef} tabIndex={-1} className="alert alert-error" role="alert" aria-live="assertive" style={{ margin: '16px 0' }}>{error}</p>}
        {statusMessage && <p className="alert alert-success" role="status" aria-live="polite" style={{ margin: '16px 0' }}>{statusMessage}</p>}

        {state === 'checking' && <p role="status">Comprobando el enlace…</p>}

        {state === 'ready' && (
          <form onSubmit={handleSubmit} noValidate>
            <p id="password-requirements" className="form-hint" style={{ margin: '16px 0 8px' }}>
              Usa al menos 12 caracteres. Una frase larga y fácil de recordar es recomendable.
            </p>
            <div className="form-group">
              <label htmlFor="new-password" className="form-label">Nueva contraseña</label>
              <div style={{ position: 'relative' }}>
                <input
                  ref={passwordRef}
                  id="new-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  className="form-input"
                  value={password}
                  onChange={event => {
                    setPassword(event.target.value);
                    setPasswordUpdated(false);
                  }}
                  aria-describedby={`password-requirements${error ? ' password-error' : ''}`}
                  aria-invalid={Boolean(error)}
                  required
                  style={{ paddingRight: 48 }}
                />
                <button
                  type="button"
                  className="login-eye-btn"
                  onClick={() => setShowPassword(value => !value)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="confirm-password" className="form-label">Confirma la contraseña</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="confirm-password"
                  type={showConfirmation ? 'text' : 'password'}
                  autoComplete="new-password"
                  className="form-input"
                  value={confirmation}
                  onChange={event => setConfirmation(event.target.value)}
                  aria-describedby={error ? 'password-error' : undefined}
                  aria-invalid={Boolean(error)}
                  required
                  style={{ paddingRight: 48 }}
                />
                <button
                  type="button"
                  className="login-eye-btn"
                  onClick={() => setShowConfirmation(value => !value)}
                  aria-label={showConfirmation ? 'Ocultar confirmación de contraseña' : 'Mostrar confirmación de contraseña'}
                >
                  {showConfirmation ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
            </div>
            {error && <span id="password-error" className="sr-only">{error}</span>}
            <button type="submit" className="btn btn-primary login-submit-btn" disabled={loading}>
              {loading ? 'Guardando…' : 'Guardar contraseña'}
            </button>
          </form>
        )}

        {state === 'invalid' && (
          <form onSubmit={requestAnotherLink}>
            <p style={{ color: 'var(--text-sec)', margin: '12px 0 20px' }}>
              Solicita un nuevo enlace. Si el correo corresponde a una cuenta, recibirás instrucciones.
            </p>
            <div className="form-group">
              <label htmlFor="recovery-email" className="form-label">Correo electrónico</label>
              <input
                id="recovery-email"
                type="email"
                className="form-input"
                autoComplete="email"
                value={email}
                onChange={event => setEmail(event.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary login-submit-btn" disabled={loading}>
              {loading ? 'Enviando…' : 'Solicitar otro enlace'}
            </button>
          </form>
        )}

        {state === 'success' && <p>Ya puedes continuar a tu cuenta.</p>}

        {state !== 'success' && (
          <p style={{ marginTop: 20, textAlign: 'center' }}>
            <Link className="auth-link" to="/login">Volver a iniciar sesión</Link>
          </p>
        )}
      </motion.section>
    </main>
  );
}
