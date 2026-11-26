import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AccessibilityProvider } from './context/AccessibilityContext';
import { NotifProvider } from './context/NotifContext';
import { ProgressProvider } from './context/ProgressContext';
import { SpeechNavProvider } from './context/SpeechNavContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Accesibilidad from './pages/Accesibilidad';
import Leccion from './pages/Leccion';
import Cuestionario from './pages/Cuestionario';
import DocenteContenidos from './pages/DocenteContenidos';
import Admin from './pages/Admin';
import MisCursos from './pages/MisCursos';
import Perfil from './pages/Perfil';

export default function App() {
  return (
    <AuthProvider>
      <AccessibilityProvider>
        <NotifProvider>
          <ProgressProvider>
            <SpeechNavProvider>
              <BrowserRouter>
                <Routes>
                  <Route path="/login" element={<Login />} />
                  <Route path="/dashboard"             element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
                  <Route path="/cursos"                element={<ProtectedRoute><MisCursos /></ProtectedRoute>} />
                  <Route path="/accesibilidad"         element={<ProtectedRoute><Accesibilidad /></ProtectedRoute>} />
                  <Route path="/perfil"                element={<ProtectedRoute><Perfil /></ProtectedRoute>} />
                  <Route path="/leccion/:cursoId"      element={<ProtectedRoute><Leccion /></ProtectedRoute>} />
                  <Route path="/cuestionario/:cursoId" element={<ProtectedRoute><Cuestionario /></ProtectedRoute>} />
                  <Route path="/docente/contenidos"    element={<ProtectedRoute roles={['docente','admin']}><DocenteContenidos /></ProtectedRoute>} />
                  <Route path="/admin"                 element={<ProtectedRoute roles={['admin']}><Admin /></ProtectedRoute>} />
                  <Route path="*" element={<Navigate to="/login" replace />} />
                </Routes>
              </BrowserRouter>
            </SpeechNavProvider>
          </ProgressProvider>
        </NotifProvider>
      </AccessibilityProvider>
    </AuthProvider>
  );
}
