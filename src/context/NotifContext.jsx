import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

const NotifContext = createContext(null);

const MOCK_NOTIFS = [
  { id: 1, texto: 'Nueva lección disponible: Trigonometría básica', leida: false, tiempo: 'hace 5 min' },
  { id: 2, texto: 'Recordatorio: Cuestionario de Historia vence mañana', leida: false, tiempo: 'hace 1 h' },
  { id: 3, texto: 'Tu progreso en Programación llegó al 90%', leida: false, tiempo: 'hace 2 h' },
];

const isConfigured = () => {
  const url = import.meta.env.VITE_SUPABASE_URL;
  return url && url !== 'https://TU_PROYECTO.supabase.co' && !url.includes('placeholder');
};

function timeAgo(ts) {
  const diff = Math.floor((Date.now() - new Date(ts)) / 1000);
  if (diff < 60)   return 'ahora';
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
  return `hace ${Math.floor(diff / 86400)} d`;
}

export function NotifProvider({ children }) {
  const { user } = useAuth();
  const [notifs, setNotifs] = useState(MOCK_NOTIFS);

  // Cargar notificaciones reales cuando hay usuario y Supabase configurado
  useEffect(() => {
    if (!user || !isConfigured()) return;

    const load = async () => {
      const { data } = await supabase
        .from('notificaciones')
        .select('id, texto, leida, creado_en')
        .eq('usuario_id', user.id)
        .order('creado_en', { ascending: false })
        .limit(20);

      if (data) {
        setNotifs(data.map(n => ({ ...n, tiempo: timeAgo(n.creado_en) })));
      }
    };

    load();

    // Suscripción en tiempo real
    const channel = supabase
      .channel(`notif-${user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notificaciones', filter: `usuario_id=eq.${user.id}` },
        (payload) => {
          setNotifs(prev => [{ ...payload.new, tiempo: 'ahora' }, ...prev]);
        }
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [user]);

  const add = useCallback(async (texto) => {
    if (!isConfigured() || !user) {
      setNotifs(prev => [{ id: Date.now(), texto, leida: false, tiempo: 'ahora' }, ...prev]);
      return;
    }
    await supabase.from('notificaciones').insert({ usuario_id: user.id, texto });
    // La suscripción en tiempo real actualizará el estado
  }, [user]);

  const markRead = useCallback(async (id) => {
    setNotifs(prev => prev.map(n => n.id === id ? { ...n, leida: true } : n));
    if (isConfigured()) {
      await supabase.from('notificaciones').update({ leida: true }).eq('id', id);
    }
  }, []);

  const markAllRead = useCallback(async () => {
    setNotifs(prev => prev.map(n => ({ ...n, leida: true })));
    if (isConfigured() && user) {
      await supabase.from('notificaciones').update({ leida: true }).eq('usuario_id', user.id).eq('leida', false);
    }
  }, [user]);

  const unread = notifs.filter(n => !n.leida).length;

  return (
    <NotifContext.Provider value={{ notifs, unread, add, markRead, markAllRead }}>
      {children}
    </NotifContext.Provider>
  );
}

export const useNotif = () => useContext(NotifContext);
