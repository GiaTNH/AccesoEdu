import { useState } from 'react';
import { CircleHelp, LifeBuoy, Send } from 'lucide-react';
import { AppLayout, announce } from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { supportService } from '../features/soporte/services/supportService';
import { useFeatureData } from '../shared/hooks/useFeatureData';

const TICKET_STATES = [
  { value: 'abierto', label: 'Abierto' },
  { value: 'en_proceso', label: 'En proceso' },
  { value: 'resuelto', label: 'Resuelto' },
  { value: 'cerrado', label: 'Cerrado' },
];

function formatDate(value) {
  if (!value) return 'Fecha no disponible';
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export default function Ayuda() {
  const { user } = useAuth();
  const isAdmin = user?.rol === 'admin';
  const [type, setType] = useState('tecnica');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [selectedStates, setSelectedStates] = useState({});
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const { data: tickets, loading, error, warning, reload } = useFeatureData(
    () => supportService.list(),
    [user?.id],
    'support:tickets',
  );

  const submitTicket = async event => {
    event.preventDefault();
    setErrorMessage('');
    setStatusMessage('');
    if (!subject.trim() || !description.trim()) {
      setErrorMessage('Completa el asunto y describe el problema para enviar el reporte.');
      return;
    }

    setBusy(true);
    const result = await supportService.create({
      institutionId: user.institucion_id,
      userId: user.id,
      type,
      subject,
      description,
    });
    setBusy(false);
    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }
    setSubject('');
    setDescription('');
    setStatusMessage('Reporte enviado. Podrás revisar su estado en esta misma página.');
    announce('Reporte de soporte enviado');
    await reload();
  };

  const updateTicketStatus = async ticket => {
    const status = selectedStates[ticket.id] || ticket.estado;
    setErrorMessage('');
    setStatusMessage('');
    setBusy(true);
    const result = await supportService.updateStatus(ticket.id, status);
    setBusy(false);
    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }
    setStatusMessage(`Se actualizó el reporte “${ticket.asunto}”.`);
    await reload();
  };

  return (
    <AppLayout>
      <div className="support-page">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 8 }}>
          <div className="support-heading-icon" aria-hidden="true"><LifeBuoy size={24} /></div>
          <div>
            <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.6875rem', fontWeight: 800 }}>Ayuda y soporte</h1>
            <p style={{ color: 'var(--text-sec)' }}>Encuentra orientación o envía un reporte a tu institución.</p>
          </div>
        </div>

        {(error || errorMessage) && <div className="alert alert-error" role="alert">{errorMessage || error}</div>}
        {warning && <div className="alert alert-warn" role="status">{warning}</div>}
        {statusMessage && <div className="alert alert-success" role="status">{statusMessage}</div>}

        <section className="card support-faq-card" aria-labelledby="faq-title">
          <h2 id="faq-title" style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
            <CircleHelp size={19} aria-hidden="true" color="var(--purple)" /> Preguntas frecuentes
          </h2>
          <details style={{ marginTop: 14 }}>
            <summary style={{ cursor: 'pointer', fontWeight: 700, minHeight: 40 }}>¿Por qué no veo un curso?</summary>
            <p style={{ marginTop: 6, color: 'var(--text-sec)' }}>
              Dirección debe publicar el curso, asignar un docente y matricularte. Si ya debería aparecer, envía un reporte.
            </p>
          </details>
          <details style={{ marginTop: 10 }}>
            <summary style={{ cursor: 'pointer', fontWeight: 700, minHeight: 40 }}>¿Dónde encuentro tareas y calificaciones?</summary>
            <p style={{ marginTop: 6, color: 'var(--text-sec)' }}>
              Las tareas se muestran cuando el docente las publica en un curso en el que estás matriculado. Las notas aparecen al calificarse una entrega.
            </p>
          </details>
        </section>

        {!isAdmin && (
          <form className="card support-form-card" onSubmit={submitTicket} aria-labelledby="new-ticket-title">
            <h2 id="new-ticket-title" style={{ fontWeight: 800, marginBottom: 16 }}>Enviar un reporte</h2>
            <div className="support-form-grid">
              <div className="form-group">
                <label className="form-label" htmlFor="support-type">Tema</label>
                <select id="support-type" className="form-input" value={type} onChange={event => setType(event.target.value)}>
                  <option value="tecnica">Problema técnico</option>
                  <option value="cursos">Cursos o matrícula</option>
                  <option value="accesibilidad">Accesibilidad</option>
                  <option value="otro">Otro</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="support-subject">Asunto</label>
                <input id="support-subject" className="form-input" maxLength={200} required value={subject} onChange={event => setSubject(event.target.value)} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="support-description">¿Qué ocurrió?</label>
              <textarea id="support-description" className="form-input" rows={5} maxLength={4000} required value={description} onChange={event => setDescription(event.target.value)} placeholder="Describe qué intentabas hacer y qué mensaje apareció." />
            </div>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <Send size={16} aria-hidden="true" /> {busy ? 'Enviando…' : 'Enviar reporte'}
            </button>
          </form>
        )}

        <section style={{ marginTop: 24 }} aria-labelledby="tickets-title">
          <h2 id="tickets-title" style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: 12 }}>
            {isAdmin ? 'Reportes de la institución' : 'Mis reportes'}
          </h2>
          {loading && <div className="card" role="status">Cargando reportes…</div>}
          {!loading && !error && tickets.length === 0 && (
            <div className="empty-state">
              <LifeBuoy size={30} aria-hidden="true" />
              <p style={{ fontWeight: 700 }}>{isAdmin ? 'Aún no hay reportes' : 'Todavía no enviaste reportes'}</p>
              <p style={{ color: 'var(--text-sec)' }}>Cuando se envíe una solicitud, podrás consultar aquí su estado.</p>
            </div>
          )}
          {!loading && tickets.length > 0 && (
            <div style={{ display: 'grid', gap: 12 }}>
              {tickets.map(ticket => (
                <article className="card support-ticket" key={ticket.id}>
                  <div>
                    <div className="support-ticket-meta">
                      <span className={`chip ${ticket.estado === 'resuelto' || ticket.estado === 'cerrado' ? 'chip-success' : 'chip-warn'}`}>
                        {TICKET_STATES.find(state => state.value === ticket.estado)?.label || ticket.estado}
                      </span>
                      <span className="chip chip-neutral">{ticket.tipo}</span>
                      <time dateTime={ticket.creado_en}>{formatDate(ticket.creado_en)}</time>
                    </div>
                    <h3 style={{ fontWeight: 800, margin: '10px 0 4px' }}>{ticket.asunto}</h3>
                    {isAdmin && <p style={{ color: 'var(--text-sec)', fontSize: '0.82rem' }}>Enviado por {ticket.usuarios?.nombre || 'Usuario'}</p>}
                    <p style={{ color: 'var(--text-sec)', whiteSpace: 'pre-wrap', marginTop: 6 }}>{ticket.descripcion}</p>
                  </div>
                  {isAdmin && (
                    <div className="support-ticket-actions">
                      <label className="sr-only" htmlFor={`ticket-status-${ticket.id}`}>Estado de {ticket.asunto}</label>
                      <select id={`ticket-status-${ticket.id}`} className="form-input" value={selectedStates[ticket.id] || ticket.estado} onChange={event => setSelectedStates(current => ({ ...current, [ticket.id]: event.target.value }))}>
                        {TICKET_STATES.map(state => <option key={state.value} value={state.value}>{state.label}</option>)}
                      </select>
                      <button type="button" className="btn btn-secondary" disabled={busy || (selectedStates[ticket.id] || ticket.estado) === ticket.estado} onClick={() => updateTicketStatus(ticket)}>
                        Actualizar estado
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppLayout>
  );
}
