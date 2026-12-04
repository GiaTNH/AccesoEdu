import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  user: { id: 'admin-1', rol: 'admin' },
  listStudents: vi.fn(),
  listDeliveries: vi.fn(),
  listQuizAttempts: vi.fn(),
  listCourses: vi.fn(),
  getScale: vi.fn(),
  grade: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('../components/AppLayout', () => ({ AppLayout: ({ children }) => children }));
vi.mock('../features/asignaciones/services/assignmentService', () => ({
  assignmentService: { listStudents: mocks.listStudents },
}));
vi.mock('../features/calificaciones/services/gradeService', () => ({
  gradeService: {
    listDeliveries: mocks.listDeliveries,
    listQuizAttempts: mocks.listQuizAttempts,
    getScale: mocks.getScale,
    grade: mocks.grade,
  },
}));
vi.mock('../features/courses/services/courseService', () => ({
  courseService: { list: mocks.listCourses },
}));

import { PageDraftProvider } from '../context/PageDraftContext';
import Calificaciones from './Calificaciones';

describe('admin grade visibility', () => {
  beforeEach(() => {
    sessionStorage.clear();
    mocks.listStudents.mockResolvedValue({
      ok: true,
      data: [
        { id: 'student-1', nombre: 'Ana López' },
        { id: 'student-2', nombre: 'Bruno Díaz' },
      ],
    });
    mocks.listDeliveries.mockResolvedValue({
      ok: true,
      data: [{
        id: 'delivery-1',
        estudiante_id: 'student-1',
        estado: 'calificada',
        nota: 18,
        actividades: { titulo: 'Evaluación 1' },
      }],
    });
    mocks.listQuizAttempts.mockResolvedValue({
      ok: true,
      data: [{
        id: 'attempt-1',
        estudiante_id: 'student-2',
        puntaje_pct: 75,
        aprobado: true,
        cuestionarios: { titulo: 'Cuestionario inicial', cursos: { titulo: 'Matemática' } },
      }],
    });
    mocks.listCourses.mockResolvedValue({ ok: true, data: [] });
  });

  afterEach(() => cleanup());

  it('lets administrators search and inspect grades without grading controls', async () => {
    render(
      <PageDraftProvider>
        <Calificaciones />
      </PageDraftProvider>,
    );

    expect(await screen.findByText('Ana López')).toBeInTheDocument();
    expect(screen.getByText('Bruno Díaz')).toBeInTheDocument();
    expect(mocks.listCourses).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar estudiante' }), {
      target: { value: 'Bruno' },
    });

    await waitFor(() => {
      expect(screen.queryByText('Ana López')).not.toBeInTheDocument();
      expect(screen.getByText('Bruno Díaz')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Bruno Díaz'));
    expect(await screen.findByText('Cuestionario inicial')).toBeInTheDocument();
    expect(screen.queryByText('Este estudiante aún no tiene entregas.')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /calificar/i })).not.toBeInTheDocument();
  });
});

describe('teacher grade editing', () => {
  beforeEach(() => {
    sessionStorage.clear();
    mocks.user = { id: 'teacher-1', rol: 'docente' };
    mocks.listCourses.mockResolvedValue({ ok: true, data: [] });
    mocks.listDeliveries.mockResolvedValue({
      ok: true,
      data: [{
        id: 'delivery-graded',
        estado: 'calificada',
        nota: 18,
        comentario: 'Buen esfuerzo.',
        calificada_en: '2026-12-03T12:00:00Z',
        usuarios: { nombre: 'Ana López' },
        actividades: { titulo: 'Tarea de geometría', cursos: { titulo: 'Matemática' } },
      }],
    });
    mocks.listQuizAttempts.mockResolvedValue({ ok: true, data: [] });
    mocks.getScale.mockResolvedValue({ ok: true, data: { nota_min: 0, nota_max: 20 } });
    mocks.grade.mockResolvedValue({ ok: true });
  });

  afterEach(() => cleanup());

  it('shows a graded status card and lets the teacher edit and save the grade', async () => {
    const updatedDelivery = {
      id: 'delivery-graded',
      estado: 'calificada',
      nota: 19,
      comentario: 'Excelente trabajo.',
      calificada_en: '2026-12-04T12:00:00Z',
      usuarios: { nombre: 'Ana López' },
      actividades: { titulo: 'Tarea de geometría', cursos: { titulo: 'Matemática' } },
    };
    mocks.listDeliveries
      .mockResolvedValueOnce({
        ok: true,
        data: [{
          ...updatedDelivery,
          nota: 18,
          comentario: 'Buen esfuerzo.',
          calificada_en: '2026-12-03T12:00:00Z',
        }],
      })
      .mockResolvedValue({ ok: true, data: [updatedDelivery] });

    render(
      <PageDraftProvider>
        <Calificaciones />
      </PageDraftProvider>,
    );

    expect(await screen.findByRole('status', { name: 'Estado de calificación' })).toHaveTextContent('Actividad calificada');
    expect(screen.getByText('Nota: 18 / 20')).toBeInTheDocument();
    expect(screen.queryByLabelText('Nota (0–20)')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Editar calificación de Ana López para Tarea de geometría' }));
    fireEvent.change(screen.getByLabelText('Nota (0–20)'), { target: { value: '19' } });
    fireEvent.change(screen.getByLabelText('Retroalimentación'), { target: { value: 'Excelente trabajo.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText('Se guardó la nota de Ana López.')).toBeInTheDocument();
    expect(mocks.grade).toHaveBeenCalledWith('delivery-graded', 19, 'Excelente trabajo.');
    expect(await screen.findByText('Nota: 19 / 20')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar cambios' })).not.toBeInTheDocument();
  });
});

describe('student grade table', () => {
  beforeEach(() => {
    sessionStorage.clear();
    mocks.user = { id: 'student-1', rol: 'estudiante' };
    mocks.listCourses.mockResolvedValue({
      ok: true,
      data: [{
        id: 'course-1',
        titulo: 'Matemática',
        inscripciones: [{ estudiante_id: 'student-1', estado: 'activa' }],
      }],
    });
    mocks.listDeliveries.mockResolvedValue({
      ok: true,
      data: [
        {
          id: 'delivery-high',
          estudiante_id: 'student-1',
          nota: 18,
          comentario: 'Muy buen trabajo.',
          actividades: { curso_id: 'course-1', titulo: 'Geometría' },
        },
        {
          id: 'delivery-low',
          estudiante_id: 'student-1',
          nota: 8,
          actividades: { curso_id: 'course-1', titulo: 'Fracciones' },
        },
      ],
    });
    mocks.listQuizAttempts.mockResolvedValue({
      ok: true,
      data: [{
        id: 'attempt-medium',
        estudiante_id: 'student-1',
        puntaje_pct: 65,
        aprobado: true,
        cuestionarios: { curso_id: 'course-1', titulo: 'Repaso de álgebra' },
      }],
    });
    mocks.getScale.mockResolvedValue({ ok: true, data: { nota_min: 0, nota_max: 20 } });
  });

  afterEach(() => cleanup());

  it('lists activities and quizzes in a table with score colors based on the configured scale', async () => {
    render(
      <PageDraftProvider>
        <Calificaciones />
      </PageDraftProvider>,
    );

    const table = await screen.findByRole('table', { name: 'Calificaciones registradas en Matemática' });
    expect(table).toBeInTheDocument();
    expect(within(table).getByText('Geometría')).toBeInTheDocument();
    expect(within(table).getByText('Fracciones')).toBeInTheDocument();
    expect(within(table).getByText('Repaso de álgebra')).toBeInTheDocument();
    expect(within(table).getByText('Muy buen trabajo.')).toBeInTheDocument();
    expect(within(table).getByText('18 / 20')).toHaveClass('grade-score-badge--high');
    expect(within(table).getByText('8 / 20')).toHaveClass('grade-score-badge--low');
    expect(within(table).getByText('65%')).toHaveClass('grade-score-badge--medium');
  });
});
