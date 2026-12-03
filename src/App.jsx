import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AccessibilityProvider, useAccessibility } from './context/AccessibilityContext';
import { NotifProvider } from './context/NotifContext';
import { ProgressProvider } from './context/ProgressContext';
import { SpeechNavProvider } from './context/SpeechNavContext';
import { PageDraftProvider } from './context/PageDraftContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import Login from './pages/Login';
import Registro from './pages/Registro';
import EstablecerContrasena from './pages/EstablecerContrasena';
import { AppLayout } from './components/AppLayout';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Accesibilidad = lazy(() => import('./pages/Accesibilidad'));
const Leccion = lazy(() => import('./pages/Leccion'));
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

function RouteFallback() {
  return <div className="loading-route" role="status" aria-live="polite">Cargando página…</div>;
}

function AppRoutes() {
  const { prefs } = useAccessibility();
  const { user, loading } = useAuth();
  const location = useLocation();

  if (!loading && user?.debe_cambiar_contrasena && location.pathname !== '/establecer-contrasena') {
    return <Navigate to="/establecer-contrasena" replace />;
  }

  return (
    <MotionConfig reducedMotion={prefs.reduceMotion ? 'always' : 'user'}>
      <NotifProvider>
        <ProgressProvider>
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
                  <Route path="/tareas" element={<Suspense fallback={<RouteFallback />}><Tareas /></Suspense>} />
                  <Route path="/calendario" element={<Suspense fallback={<RouteFallback />}><Calendario /></Suspense>} />
                  <Route path="/notificaciones" element={<Suspense fallback={<RouteFallback />}><Notificaciones /></Suspense>} />
                  <Route path="/ayuda" element={<Suspense fallback={<RouteFallback />}><Ayuda /></Suspense>} />
                  <Route path="/leccion/:cursoId" element={<ProtectedRoute roles={['estudiante']}><Suspense fallback={<RouteFallback />}><Leccion /></Suspense></ProtectedRoute>} />
                  <Route path="/cuestionario/:cursoId" element={<ProtectedRoute roles={['estudiante']}><Suspense fallback={<RouteFallback />}><Cuestionario /></Suspense></ProtectedRoute>} />
                  <Route path="/docente/contenidos" element={<ProtectedRoute roles={['docente']}><Suspense fallback={<RouteFallback />}><DocenteContenidos /></Suspense></ProtectedRoute>} />
                  <Route path="/admin" element={<ProtectedRoute roles={['admin']}><Suspense fallback={<RouteFallback />}><Admin /></Suspense></ProtectedRoute>} />
                </Route>
                <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </SpeechNavProvider>
        </ProgressProvider>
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
  const [showSplash, setShowSplash] = useState(() => (
    sessionStorage.getItem('accesoedu_splash_shown') !== '1'
      && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ));
  const splashTimerRef = useRef(null);

  useEffect(() => {
    if (!showSplash) return undefined;
    sessionStorage.setItem('accesoedu_splash_shown', '1');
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
        <div className="initial-splash" role="presentation">
          <div className="initial-splash-logo">
            <img src="/logo.png" alt="" />
          </div>
          <button type="button" className="initial-splash-skip" onClick={() => setShowSplash(false)}>
            Saltar
          </button>
        </div>
      )}
      <div role="status" aria-live="polite" className={showSplash ? 'sr-only' : 'sr-only'}>
        {showSplash ? 'Cargando AccesoEdu' : ''}
      </div>
      <AuthProvider>
        <AccessibilityProvider>
          <AppContent />
        </AccessibilityProvider>
      </AuthProvider>
    </>
  );
}
