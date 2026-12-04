import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  user: { id: 'report-admin-1', rol: 'admin' },
  listCourses: vi.fn(),
  listDeliveries: vi.fn(),
  listByCourses: vi.fn(),
  downloadCsv: vi.fn(),
  announce: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('../components/AppLayout', () => ({
  AppLayout: ({ children }) => children,
  announce: mocks.announce,
}));
vi.mock('../features/courses/services/courseService', () => ({
  courseService: { list: mocks.listCourses },
}));
vi.mock('../features/calificaciones/services/gradeService', () => ({
  gradeService: { listDeliveries: mocks.listDeliveries },
}));
vi.mock('../features/matriculas/services/enrollmentService', () => ({
  enrollmentService: { listByCourses: mocks.listByCourses },
}));
vi.mock('../features/reportes/services/reportService', () => ({
  reportService: { downloadCsv: mocks.downloadCsv },
}));

import Reportes from './Reportes';

describe('institutional reports', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.user = { id: `report-admin-${crypto.randomUUID()}`, rol: 'admin' };
    mocks.listCourses.mockResolvedValue({
      ok: true,
      data: [{
        id: 'course-report-1',
        titulo: 'Matemática',
        inscripciones: [{ estudiante_id: 'student-report-1', estado: 'activa' }],
      }],
    });
    mocks.listDeliveries.mockResolvedValue({ ok: true, data: [] });
    mocks.listByCourses.mockResolvedValue({
      ok: true,
      data: [{
        curso_id: 'course-report-1',
        estado: 'activa',
        usuarios: { nombre: 'María López' },
      }],
    });
  });

  afterEach(() => cleanup());

  it('shows enrolled student names in the institutional summary and includes them in CSV export', async () => {
    render(
      <MemoryRouter>
        <Reportes />
      </MemoryRouter>,
    );

    const row = await screen.findByRole('row', { name: /Matemática/ });
    expect(within(row).getByText('María López')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Nombres de estudiantes' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Exportar CSV/ }));

    expect(mocks.listByCourses).toHaveBeenCalledWith(['course-report-1']);
    expect(mocks.downloadCsv).toHaveBeenCalledWith(
      'reportes-accesoedu-30-dias.csv',
      expect.arrayContaining([expect.objectContaining({ nombresEstudiantes: 'María López' })]),
      expect.arrayContaining([expect.objectContaining({ key: 'nombresEstudiantes' })]),
    );
  });

  it('clears focused content before opening the print dialog', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    render(
      <MemoryRouter>
        <Reportes />
      </MemoryRouter>,
    );

    const heading = await screen.findByRole('heading', { name: 'Reportes institucionales' });
    heading.focus();
    expect(document.activeElement).toBe(heading);

    fireEvent.click(screen.getByRole('button', { name: /PDF \/ impresión/ }));

    expect(document.activeElement).not.toBe(heading);
    expect(print).toHaveBeenCalledOnce();
    print.mockRestore();
  });
});
