import { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { isSupabaseEnabled } from '../lib/backendMode';

/* oxlint-disable react(only-export-components) */
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseEnabled()) {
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
    if (!isSupabaseEnabled()) {
      return { ok: false, error: 'El servicio de autenticación no está configurado.' };
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { ok: false, error: 'Correo o contraseña incorrectos.' };
    return { ok: true };
  };

  const logout = async () => {
    if (!isSupabaseEnabled()) {
      sessionStorage.removeItem('accesoedu_user');
    } else {
      await supabase.auth.signOut();
    }
    setUser(null);
  };

  const updateProfile = async (fields) => {
    if (!isSupabaseEnabled()) {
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
