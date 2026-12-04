import { Bell, Check, Sparkles } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';
import { useNotif } from '../context/NotifContext';

export default function Notificaciones() {
  const { notifs, markRead, markAllRead } = useNotif();
  return (
    <AppLayout>
      <div className="page-header">
        <div><h1 id="page-heading" tabIndex={-1}>Notificaciones</h1><p>Actualizaciones importantes de tus cursos e institución.</p></div>
        {notifs.length > 0 && <button className="btn btn-secondary" onClick={markAllRead}><Check size={16} aria-hidden="true" /> Marcar todas como leídas</button>}
      </div>
      {notifs.length === 0 ? (
        <div className="empty-state"><Bell size={32} aria-hidden="true" /><p style={{ fontWeight: 700 }}>No tienes notificaciones</p><p style={{ color: 'var(--text-sec)' }}>Las novedades de tu institución aparecerán aquí.</p></div>
      ) : (
        <ul className="notification-list">
          {notifs.map(notification => (
            <li key={notification.id} className={`card notification-card${notification.leida ? '' : ' is-unread'}`}>
              <div className="notification-icon" aria-hidden="true"><Sparkles size={18} /></div>
              <div className="notification-copy">
                <p style={{ fontWeight: notification.leida ? 500 : 800 }}>{notification.texto}</p>
                <span>{notification.leida ? 'Leída' : 'Sin leer'}</span>
              </div>
              {!notification.leida && <button className="btn btn-secondary" onClick={() => markRead(notification.id)}>Marcar como leída</button>}
            </li>
          ))}
        </ul>
      )}
    </AppLayout>
  );
}
