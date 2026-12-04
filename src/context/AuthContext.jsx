import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { isSupabaseEnabled } from '../lib/backendMode';

/* oxlint-disable react/only-export-components */
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [loading, setLoading] = useState(() => isSupabaseEnabled());

  const loadProfile = useCallback(async (uid) => {
    const { data, error } = await supabase
      .from('usuarios')
      .select('id, nombre, rol, activo, avatar_url, debe_cambiar_contrasena, institucion_id, instituciones(nombre)')
      .eq('id', uid)
      .maybeSingle();

    if (error || !data?.activo) {
      setUser(null);
      setLoading(false);
      return null;
    }

    let avatarUrl = '';
    if (data.avatar_url) {
      const { data: signedAvatar, error: avatarError } = await supabase
        .storage
        .from('avatars')
        .createSignedUrl(data.avatar_url, 604800);
      if (avatarError) {
        if (import.meta.env.DEV) console.error('No se pudo cargar la foto de perfil.', avatarError);
      } else {
        avatarUrl = signedAvatar?.signedUrl || '';
      }
    }

    const profile = {
      id: data.id,
      nombre: data.nombre,
      rol: data.rol,
      avatar_url: avatarUrl,
      institucion: data.instituciones?.nombre || '',
      institucion_id: data.institucion_id,
      debe_cambiar_contrasena: data.debe_cambiar_contrasena,
    };
    setUser(profile);
    setLoading(false);
    return profile;
  }, []);

  useEffect(() => {
    if (!isSupabaseEnabled()) return undefined;

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        setLoading(true);
        window.setTimeout(() => loadProfile(session.user.id), 0);
      } else {
        setUser(null);
        setLoading(false);
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) loadProfile(session.user.id);
      else setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [loadProfile]);

  const refreshProfile = async () => {
    if (!isSupabaseEnabled()) return user;
    const { data: { session } } = await supabase.auth.getSession();
    return session ? loadProfile(session.user.id) : null;
  };

  const login = async (email, password) => {
    if (!isSupabaseEnabled()) {
      return { ok: false, error: 'El servicio de autenticación no está configurado.' };
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) {
      if (import.meta.env.DEV) {
        console.warn('Error de inicio de sesión en Supabase.', {
          code: error.code,
          name: error.name,
          status: error.status,
        });
      }
      return { ok: false, error: 'Correo o contraseña incorrectos.' };
    }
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
    <AuthContext.Provider value={{ user, loading, login, logout, updateProfile, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
