import { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

const AuthContext = createContext(null);

const MOCK_USERS = [
  { id: 'mock-1', nombre: 'Ana García López',     email: 'ana@uni-nacional.edu',    password: 'password123', rol: 'estudiante', institucion: 'Universidad Nacional', institucion_id: 'inst-1' },
  { id: 'mock-2', nombre: 'Prof. Carlos Mendoza', email: 'carlos@uni-nacional.edu', password: 'password123', rol: 'docente',    institucion: 'Universidad Nacional', institucion_id: 'inst-1' },
  { id: 'mock-3', nombre: 'Admin Sistema',        email: 'admin@uni-nacional.edu',  password: 'password123', rol: 'admin',      institucion: 'Universidad Nacional', institucion_id: 'inst-1' },
];

const isConfigured = () => {
  const url = import.meta.env.VITE_SUPABASE_URL;
  return url && url !== 'https://TU_PROYECTO.supabase.co' && !url.includes('placeholder');
};

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isConfigured()) {
      const saved = sessionStorage.getItem('accesoedu_user');
      if (saved) {
        try { setUser(JSON.parse(saved)); } catch { /* ignore */ }
      }
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) loadProfile(session.user.id);
      else setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) loadProfile(session.user.id);
      else { setUser(null); setLoading(false); }
    });

    return () => subscription.unsubscribe();
  }, []); // eslint-disable-line

  const loadProfile = async (uid) => {
    const { data } = await supabase
      .from('usuarios')
      .select('id, nombre, rol, activo, institucion_id, instituciones(nombre)')
      .eq('id', uid)
      .single();

    if (data) {
      setUser({
        id:             data.id,
        nombre:         data.nombre,
        rol:            data.rol,
        institucion:    data.instituciones?.nombre || '',
        institucion_id: data.institucion_id,
      });
    }
    setLoading(false);
  };

  const login = async (email, password) => {
    if (!isConfigured()) {
      const found = MOCK_USERS.find(u => u.email === email && u.password === password);
      if (found) {
        const { password: _, ...safe } = found;
        setUser(safe);
        sessionStorage.setItem('accesoedu_user', JSON.stringify(safe));
        return { ok: true };
      }
      return { ok: false, error: 'Correo o contraseña incorrectos.' };
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { ok: false, error: 'Correo o contraseña incorrectos.' };
    return { ok: true };
  };

  const logout = async () => {
    if (!isConfigured()) {
      sessionStorage.removeItem('accesoedu_user');
    } else {
      await supabase.auth.signOut();
    }
    setUser(null);
  };

  const updateProfile = async (fields) => {
    if (!isConfigured()) {
      const updated = { ...user, ...fields };
      setUser(updated);
      sessionStorage.setItem('accesoedu_user', JSON.stringify(updated));
      return { ok: true };
    }
    const { error } = await supabase.from('usuarios').update(fields).eq('id', user.id);
    if (!error) setUser(p => ({ ...p, ...fields }));
    return { ok: !error, error: error?.message };
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
