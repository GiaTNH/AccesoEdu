import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { AccessibilityProvider, useAccessibility } from './context/AccessibilityContext';
import { NotifProvider } from './context/NotifContext';
import { ProgressProvider } from './context/ProgressContext';
import { SpeechNavProvider } from './context/SpeechNavContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import Login from './pages/Login';
import Registro from './pages/Registro';
import { AppLayout } from './components/AppLayout';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Accesibilidad = lazy(() => import('./pages/Accesibilidad'));
const Leccion = lazy(() => import('./pages/Leccion'));
const Cuestionario = lazy(() => import('./pages/Cuestionario'));
const DocenteContenidos = lazy(() => import('./pages/DocenteContenidos'));
const Admin = lazy(() => import('./pages/Admin'));
const MisCursos = lazy(() => import('./pages/MisCursos'));
const Perfil = lazy(() => import('./pages/Perfil'));

function RouteFallback() {
  return <div className="loading-route" role="status" aria-live="polite">Cargando página…</div>;
}

function AppContent() {
  const { prefs } = useAccessibility();

  return (
    <MotionConfig reducedMotion={prefs.reduceMotion ? 'always' : 'user'}>
      <NotifProvider>
        <ProgressProvider>
          <SpeechNavProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/registro" element={<Registro />} />
                <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
                  <Route path="/dashboard" element={<Suspense fallback={<RouteFallback />}><Dashboard /></Suspense>} />
                  <Route path="/cursos" element={<Suspense fallback={<RouteFallback />}><MisCursos /></Suspense>} />
                  <Route path="/accesibilidad" element={<Suspense fallback={<RouteFallback />}><Accesibilidad /></Suspense>} />
                  <Route path="/perfil" element={<Suspense fallback={<RouteFallback />}><Perfil /></Suspense>} />
                  <Route path="/leccion/:cursoId" element={<ProtectedRoute roles={['estudiante']}><Suspense fallback={<RouteFallback />}><Leccion /></Suspense></ProtectedRoute>} />
                  <Route path="/cuestionario/:cursoId" element={<ProtectedRoute roles={['estudiante']}><Suspense fallback={<RouteFallback />}><Cuestionario /></Suspense></ProtectedRoute>} />
                  <Route path="/docente/contenidos" element={<ProtectedRoute roles={['docente']}><Suspense fallback={<RouteFallback />}><DocenteContenidos /></Suspense></ProtectedRoute>} />
                  <Route path="/admin" element={<ProtectedRoute roles={['admin']}><Suspense fallback={<RouteFallback />}><Admin /></Suspense></ProtectedRoute>} />
                </Route>
                <Route path="*" element={<Navigate to="/login" replace />} />
              </Routes>
            </BrowserRouter>
          </SpeechNavProvider>
        </ProgressProvider>
      </NotifProvider>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AccessibilityProvider>
        <AppContent />
      </AccessibilityProvider>
    </AuthProvider>
  );
}
