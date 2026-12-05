import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AccessibilityProvider, useAccessibility } from './context/AccessibilityContext';
import { NotifProvider } from './context/NotifContext';
import { SpeechNavProvider } from './context/SpeechNavContext';
import { PageDraftProvider } from './context/PageDraftContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { supabase } from './lib/supabase';
import Login from './pages/Login';
import Registro from './pages/Registro';
import EstablecerContrasena from './pages/EstablecerContrasena';
import { AppLayout } from './components/AppLayout';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Accesibilidad = lazy(() => import('./pages/Accesibilidad'));
const Cuestionario = lazy(() => import('./pages/Cuestionario'));
const DocenteContenidos = lazy(() => import('./pages/DocenteContenidos'));
const Admin = lazy(() => import('./pages/Admin'));
const MisCursos = lazy(() => import('./pages/MisCursos'));
const Perfil = lazy(() => import('./pages/Perfil'));
const Calificaciones = lazy(() => import('./pages/Calificaciones'));
const Tareas = lazy(() => import('./pages/Tareas'));
const Calendario = lazy(() => import('./pages/Calendario'));
const Notificaciones = lazy(() => import('./pages/Notificaciones'));
const Ayuda = lazy(() => import('./pages/Ayuda'));
const Reportes = lazy(() => import('./pages/Reportes'));
const Suscripcion = lazy(() => import('./pages/Suscripcion'));

function RouteFallback() {
  return <div className="loading-route" role="status" aria-live="polite">Cargando página…</div>;
}

const SPLASH_SESSION_KEY = 'accesoedu:splash-shown';

function shouldShowSplash() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return sessionStorage.getItem(SPLASH_SESSION_KEY) !== 'true';
  } catch (error) {
    console.warn('No se pudo leer el estado de bienvenida de esta sesión.', error);
    return false;
  }
}

function AppRoutes() {
  const { prefs, loading: accessibilityLoading, loadError: accessibilityLoadError, retryLoad } = useAccessibility();
  const { user, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!supabase) return undefined;

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' && session) {
        navigate('/establecer-contrasena', { replace: true });
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  if (!loading && user && accessibilityLoadError) {
    return (
      <div className="loading-route" role="alert" aria-live="assertive">
        <p>{accessibilityLoadError}</p>
        <button type="button" className="btn btn-primary" onClick={retryLoad}>Reintentar</button>
      </div>
    );
  }
  if (!loading && user && accessibilityLoading) {
    return <div className="loading-route" role="status" aria-live="polite">Aplicando tus preferencias de accesibilidad…</div>;
  }
  if (!loading && user?.debe_cambiar_contrasena && location.pathname !== '/establecer-contrasena') {
    return <Navigate to="/establecer-contrasena" replace />;
  }

  return (
    <MotionConfig reducedMotion={prefs.reduceMotion ? 'always' : 'user'}>
      <NotifProvider>
        <SpeechNavProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/registro" element={<Registro />} />
            <Route path="/establecer-contrasena" element={<EstablecerContrasena />} />
            <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
              <Route path="/dashboard" element={<Suspense fallback={<RouteFallback />}><Dashboard /></Suspense>} />
              <Route path="/cursos" element={<Suspense fallback={<RouteFallback />}><MisCursos /></Suspense>} />
              <Route path="/accesibilidad" element={<Suspense fallback={<RouteFallback />}><Accesibilidad /></Suspense>} />
              <Route path="/perfil" element={<Suspense fallback={<RouteFallback />}><Perfil /></Suspense>} />
              <Route path="/calificaciones" element={<Suspense fallback={<RouteFallback />}><Calificaciones /></Suspense>} />
              <Route path="/tareas" element={<ProtectedRoute roles={['estudiante', 'docente']}><Suspense fallback={<RouteFallback />}><Tareas /></Suspense></ProtectedRoute>} />
              <Route path="/calendario" element={<Suspense fallback={<RouteFallback />}><Calendario /></Suspense>} />
              <Route path="/notificaciones" element={<Suspense fallback={<RouteFallback />}><Notificaciones /></Suspense>} />
              <Route path="/ayuda" element={<Suspense fallback={<RouteFallback />}><Ayuda /></Suspense>} />
              <Route path="/cuestionario/:cursoId" element={<ProtectedRoute roles={['estudiante']}><Suspense fallback={<RouteFallback />}><Cuestionario /></Suspense></ProtectedRoute>} />
              <Route path="/cuestionario/:cursoId/:quizId" element={<ProtectedRoute roles={['estudiante']}><Suspense fallback={<RouteFallback />}><Cuestionario /></Suspense></ProtectedRoute>} />
              <Route path="/docente/contenidos" element={<ProtectedRoute roles={['docente']}><Suspense fallback={<RouteFallback />}><DocenteContenidos /></Suspense></ProtectedRoute>} />
              <Route path="/admin" element={<ProtectedRoute roles={['admin']}><Suspense fallback={<RouteFallback />}><Admin /></Suspense></ProtectedRoute>} />
              <Route path="/reportes" element={<ProtectedRoute roles={['admin']}><Suspense fallback={<RouteFallback />}><Reportes /></Suspense></ProtectedRoute>} />
              <Route path="/suscripcion" element={<ProtectedRoute roles={['admin']}><Suspense fallback={<RouteFallback />}><Suscripcion /></Suspense></ProtectedRoute>} />
            </Route>
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </SpeechNavProvider>
      </NotifProvider>
    </MotionConfig>
  );
}

function AppContent() {
  return (
    <BrowserRouter>
      <PageDraftProvider>
        <AppRoutes />
      </PageDraftProvider>
    </BrowserRouter>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(shouldShowSplash);
  const splashTimerRef = useRef(null);

  useEffect(() => {
    if (!showSplash) return undefined;
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, 'true');
    } catch (error) {
      console.warn('No se pudo guardar el estado de bienvenida de esta sesión.', error);
    }
    const skipSplash = () => {
      setShowSplash(false);
    };
    splashTimerRef.current = window.setTimeout(skipSplash, 2200);
    window.addEventListener('keydown', skipSplash, { once: true });
    return () => {
      window.clearTimeout(splashTimerRef.current);
      window.removeEventListener('keydown', skipSplash);
    };
  }, [showSplash]);

  useEffect(() => {
    if (!showSplash) {
      const emailInput = document.getElementById('email');
      if (emailInput) requestAnimationFrame(() => emailInput.focus());
    }
  }, [showSplash]);

  return (
    <>
      {showSplash && (
        <section className="initial-splash" aria-labelledby="splash-title">
          <h1 id="splash-title" className="sr-only">Bienvenido a AccesoEdu</h1>
          <div className="initial-splash-logo">
            <img src="/logo.png" alt="AccesoEdu" />
          </div>
          <button type="button" className="initial-splash-skip" onClick={() => setShowSplash(false)}>
            Saltar
          </button>
        </section>
      )}
      <AuthProvider>
        <AccessibilityProvider>
          <AppContent />
        </AccessibilityProvider>
      </AuthProvider>
    </>
  );
}
