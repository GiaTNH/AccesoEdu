import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { isSupabaseEnabled } from '../lib/backendMode';
import { useAuth } from './AuthContext';
import { notificationService } from '../features/notificaciones/services/notificationService';

/* oxlint-disable react(only-export-components) */
const NotifContext = createContext(null);

function timeAgo(ts) {
  const diff = Math.floor((Date.now() - new Date(ts)) / 1000);
  if (diff < 60)   return 'ahora';
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
  return `hace ${Math.floor(diff / 86400)} d`;
}

export function NotifProvider({ children }) {
  const { user } = useAuth();
  const [notifs, setNotifs] = useState([]);

  // Cargar notificaciones reales cuando hay usuario y Supabase configurado
  useEffect(() => {
    if (!user || !isSupabaseEnabled()) return;

    const load = async () => {
      const result = await notificationService.list(user.id);
      if (result.ok) {
        setNotifs(result.data.map(n => ({ ...n, tiempo: timeAgo(n.creado_en) })));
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
    if (!isSupabaseEnabled() || !user) {
      setNotifs(prev => [{ id: Date.now(), texto, leida: false, tiempo: 'ahora' }, ...prev]);
      return;
    }
    await notificationService.add(user.id, texto);
    // La suscripción en tiempo real actualizará el estado
  }, [user]);

  const markRead = useCallback(async (id) => {
    setNotifs(prev => prev.map(n => n.id === id ? { ...n, leida: true } : n));
    if (isSupabaseEnabled()) {
      await notificationService.markRead(id);
    }
  }, []);

  const markAllRead = useCallback(async () => {
    setNotifs(prev => prev.map(n => ({ ...n, leida: true })));
    if (isSupabaseEnabled() && user) {
      await notificationService.markAllRead(user.id);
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
