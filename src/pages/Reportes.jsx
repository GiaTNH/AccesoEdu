/* oxlint-disable react/purity */
import { useState } from 'react';
import { BarChart3, Download, Printer } from 'lucide-react';
import { AppLayout, announce } from '../components/AppLayout';
import { useAuth } from '../context/AuthContext';
import { courseService } from '../features/courses/services/courseService';
import { gradeService } from '../features/calificaciones/services/gradeService';
import { enrollmentService } from '../features/matriculas/services/enrollmentService';
import { reportService } from '../features/reportes/services/reportService';
import { useFeatureData } from '../shared/hooks/useFeatureData';

export default function Reportes() {
  const { user } = useAuth();
  const [period, setPeriod] = useState('30');
  const { data: courses, loading: coursesLoading, error: coursesError } = useFeatureData(
    () => courseService.list(),
    [user?.id],
    'reports:courses',
  );
  const { data: deliveries, loading: deliveriesLoading, error: deliveriesError } = useFeatureData(
    () => gradeService.listDeliveries(),
    [user?.id],
    'reports:deliveries',
  );
  const courseIds = courses.map(course => course.id);
  const { data: enrollments, loading: enrollmentsLoading, error: enrollmentsError } = useFeatureData(
    () => enrollmentService.listByCourses(courseIds),
    [user?.id, courseIds],
    'reports:enrollments',
  );
  const loading = coursesLoading || deliveriesLoading || enrollmentsLoading;
  const error = coursesError || deliveriesError || enrollmentsError;

  // oxlint-disable-next-line react(purity)
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - Number(period));
  const recent = deliveries.filter(delivery => !delivery.enviada_en || new Date(delivery.enviada_en) >= cutoff);
  const rows = courses.map(course => {
    const students = (course.inscripciones || []).filter(item => item.estado !== 'retirada').length;
    const studentNames = enrollments
      .filter(enrollment => enrollment.curso_id === course.id && enrollment.estado !== 'retirada')
      .map(enrollment => enrollment.usuarios?.nombre?.trim() || 'Nombre no disponible');
    const courseDeliveries = recent.filter(delivery => delivery.actividades?.curso_id === course.id);
    const grades = courseDeliveries.map(delivery => Number(delivery.nota)).filter(Number.isFinite);
    const average = grades.length ? grades.reduce((sum, value) => sum + value, 0) / grades.length : null;
    return {
      curso: course.titulo,
      estudiantes: students,
      nombresEstudiantes: studentNames,
      entregas: courseDeliveries.length,
      promedio: average === null ? 'Sin calificaciones' : average.toFixed(1),
    };
  });
  const totalDeliveries = rows.reduce((total, row) => total + row.entregas, 0);
  const maxDeliveries = Math.max(1, ...rows.map(row => row.entregas));
  const coursesWithGrades = rows.filter(row => row.promedio !== 'Sin calificaciones').length;
  const average = rows.reduce((sum, row) => sum + (row.promedio === 'Sin calificaciones' ? 0 : Number(row.promedio)), 0);

  const exportCsv = () => {
    const exportRows = rows.map(row => ({
      ...row,
      nombresEstudiantes: row.nombresEstudiantes.join('; '),
    }));
    reportService.downloadCsv(
      `reportes-accesoedu-${period}-dias.csv`,
      exportRows,
      [
        { key: 'curso', label: 'Curso' },
        { key: 'estudiantes', label: 'Estudiantes' },
        { key: 'nombresEstudiantes', label: 'Nombres de estudiantes' },
        { key: 'entregas', label: 'Entregas' },
        { key: 'promedio', label: 'Promedio' },
      ],
    );
    announce('Reporte CSV exportado');
  };

  const printReport = () => {
    const activeElement = document.activeElement;
    if (activeElement instanceof HTMLElement) activeElement.blur();
    window.print();
  };

  return (
    <AppLayout>
      <div className="page-header">
        <div>
          <h1 id="page-heading" tabIndex={-1}>Reportes institucionales</h1>
          <p>Participación y rendimiento por curso.</p>
        </div>
        <div className="page-header-actions">
          <button type="button" className="btn btn-secondary" onClick={exportCsv} disabled={loading || rows.length === 0}>
            <Download size={16} aria-hidden="true" /> Exportar CSV
          </button>
          <button type="button" className="btn btn-primary" onClick={printReport}>
            <Printer size={16} aria-hidden="true" /> PDF / impresión
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <div className="form-group">
        <label className="form-label" htmlFor="report-period">Periodo</label>
        <select id="report-period" className="form-input" value={period} onChange={event => setPeriod(event.target.value)}>
          <option value="7">Últimos 7 días</option>
          <option value="30">Últimos 30 días</option>
          <option value="90">Últimos 90 días</option>
          <option value="365">Último año</option>
        </select>
      </div>

      {loading && <div className="card" role="status">Cargando reportes…</div>}
      {!loading && rows.length === 0 && (
        <div className="empty-state">
          <BarChart3 size={32} aria-hidden="true" />
          <p>No hay datos suficientes para generar el reporte.</p>
        </div>
      )}
      {!loading && rows.length > 0 && (
        <>
          <section className="report-summary-grid" aria-label="Indicadores del periodo">
            <article className="report-summary-card"><strong>{rows.length}</strong><span>Cursos en el reporte</span></article>
            <article className="report-summary-card"><strong>{totalDeliveries}</strong><span>Entregas recibidas</span></article>
            <article className="report-summary-card"><strong>{coursesWithGrades ? (average / coursesWithGrades).toFixed(1) : '—'}</strong><span>Promedio de cursos calificados</span></article>
          </section>
          <section className="report-chart" aria-labelledby="report-chart-title">
            <h2 id="report-chart-title">Participación por curso</h2>
            <p className="sr-only">Barras con el número de entregas recibidas en cada curso. Los mismos valores aparecen en la tabla siguiente.</p>
            {rows.map(row => (
              <div className="report-chart-row" key={`chart-${row.curso}`}>
                <span title={row.curso}>{row.curso}</span>
                <div className="report-chart-track" aria-hidden="true"><div className="report-chart-bar" style={{ width: `${Math.round((row.entregas / maxDeliveries) * 100)}%` }} /></div>
                <strong>{row.entregas}</strong>
              </div>
            ))}
          </section>
          <div className="card">
            <table className="data-table">
            <caption>Resumen institucional de participación y rendimiento</caption>
            <thead>
              <tr>
                <th scope="col">Curso</th>
                <th scope="col">Estudiantes</th>
                <th scope="col">Nombres de estudiantes</th>
                <th scope="col">Entregas</th>
                <th scope="col">Promedio</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.curso}>
                  <th scope="row">{row.curso}</th>
                  <td>{row.estudiantes}</td>
                  <td>{row.nombresEstudiantes.length ? row.nombresEstudiantes.join(', ') : 'Sin estudiantes matriculados'}</td>
                  <td>{row.entregas}</td>
                  <td>{row.promedio}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}
    </AppLayout>
  );
}
