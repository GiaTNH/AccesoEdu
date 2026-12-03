import { CircleHelp, Mail } from 'lucide-react';
import { AppLayout } from '../components/AppLayout';

export default function Ayuda() {
  return (
    <AppLayout>
      <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.6875rem', fontWeight: 800, marginBottom: 6 }}>Ayuda y soporte</h1>
      <p style={{ color: 'var(--text-sec)', marginBottom: 24 }}>Consulta las preguntas básicas o comunica una incidencia a tu institución.</p>
      <div style={{ display: 'grid', gap: 12 }}>
        <section className="card"><h2 style={{ fontWeight: 800, display: 'flex', gap: 8, alignItems: 'center' }}><CircleHelp size={18} aria-hidden="true" /> Acceso y cursos</h2><p style={{ marginTop: 8, color: 'var(--text-sec)' }}>Si no ves un curso, consulta a tu institución. Solo aparecen cursos publicados y asignados o matriculados según tu rol.</p></section>
        <section className="card"><h2 style={{ fontWeight: 800, display: 'flex', gap: 8, alignItems: 'center' }}><Mail size={18} aria-hidden="true" /> Reportar una incidencia</h2><p style={{ marginTop: 8, color: 'var(--text-sec)' }}>Contacta a la dirección académica de tu institución e indica la ruta, fecha y descripción del problema.</p></section>
      </div>
    </AppLayout>
  );
}
