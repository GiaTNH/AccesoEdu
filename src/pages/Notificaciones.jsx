import { Bell, Check } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { useNotif } from '../context/NotifContext';

export default function Notificaciones() {
  const { notifs, markRead, markAllRead } = useNotif();
  return (
    <AppLayout>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
        <div><h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.6875rem', fontWeight: 800 }}>Notificaciones</h1></div>
        {notifs.length > 0 && <button className="btn btn-secondary" onClick={markAllRead}><Check size={16} aria-hidden="true" /> Marcar todas como leídas</button>}
      </div>
      {notifs.length === 0 ? (
        <div className="empty-state"><Bell size={32} aria-hidden="true" /><p style={{ fontWeight: 700 }}>No tienes notificaciones</p><p style={{ color: 'var(--text-sec)' }}>Las novedades de tu institución aparecerán aquí.</p></div>
      ) : (
        <ul style={{ listStyle: 'none', display: 'grid', gap: 10 }}>
          {notifs.map(notification => (
            <li key={notification.id} className="card" style={{ opacity: notification.leida ? 0.72 : 1 }}>
              <p style={{ fontWeight: notification.leida ? 500 : 800 }}>{notification.texto}</p>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginTop: 8 }}>
                <span style={{ color: 'var(--text-sec)', fontSize: '0.8rem' }}>{notification.leida ? 'Leída' : 'Sin leer'}</span>
                {!notification.leida && <button className="btn-ghost btn" onClick={() => markRead(notification.id)}>Marcar como leída</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </AppLayout>
  );
}
