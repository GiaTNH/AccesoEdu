import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  user: { id: 'student-tasks-1', rol: 'estudiante' },
  listCourses: vi.fn(),
  listActivities: vi.fn(),
  listQuizzesByCourses: vi.fn(),
  listDeliveries: vi.fn(),
  submit: vi.fn(),
  updateActivity: vi.fn(),
  createQuiz: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('../components/AppLayout', () => ({
  AppLayout: ({ children }) => children,
  announce: vi.fn(),
}));
vi.mock('../features/courses/services/courseService', () => ({
  courseService: { list: mocks.listCourses },
}));
vi.mock('../features/actividades/services/activityService', () => ({
  activityService: {
    listByCourses: mocks.listActivities,
    listQuizzesByCourses: mocks.listQuizzesByCourses,
    submit: mocks.submit,
    update: mocks.updateActivity,
    createQuiz: mocks.createQuiz,
  },
}));
vi.mock('../features/calificaciones/services/gradeService', () => ({
  gradeService: { listDeliveries: mocks.listDeliveries },
}));

import { PageDraftProvider } from '../context/PageDraftContext';
import Tareas from './Tareas';

describe('student task submissions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mocks.user = { id: 'student-tasks-1', rol: 'estudiante' };
    mocks.listCourses.mockResolvedValue({
      ok: true,
      data: [{
        id: 'course-task-1',
        titulo: 'Matemática',
        estado: 'publicado',
        inscripciones: [{ estudiante_id: mocks.user.id, estado: 'activa' }],
      }],
    });
    mocks.listActivities.mockResolvedValue({
      ok: true,
      data: [{
        id: 'activity-task-1',
        curso_id: 'course-task-1',
        tipo: 'tarea',
        titulo: 'Ejercicios',
        fecha_limite: '2026-12-10T18:00:00Z',
        cursos: { titulo: 'Matemática' },
      }],
    });
    mocks.listQuizzesByCourses.mockResolvedValue({ ok: true, data: [] });
    mocks.listDeliveries.mockResolvedValue({
      ok: true,
      data: [{
        id: 'delivery-task-1',
        actividad_id: 'activity-task-1',
        estado: 'enviada',
        respuestas: { texto: 'Mi respuesta ya enviada' },
      }],
    });
    mocks.submit.mockResolvedValue({ ok: true, data: 'delivery-task-2' });
    mocks.updateActivity.mockResolvedValue({ ok: true });
    mocks.createQuiz.mockResolvedValue({ ok: true, data: 'quiz-1' });
  });

  afterEach(() => cleanup());

  it('shows a designed sent status instead of the submission form after delivery', async () => {
    render(
      <MemoryRouter>
        <PageDraftProvider>
          <Tareas />
        </PageDraftProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('status', { name: 'Estado de la entrega' })).toHaveTextContent('Actividad enviada');
    expect(screen.queryByRole('button', { name: /Actualizar entrega|Entregar actividad/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Tu respuesta')).not.toBeInTheDocument();
  });

  it('submits the student response and reports success', async () => {
    mocks.listDeliveries
      .mockResolvedValueOnce({ ok: true, data: [] })
      .mockResolvedValue({ ok: true, data: [{
        id: 'delivery-task-1',
        actividad_id: 'activity-task-1',
        estado: 'enviada',
        respuestas: { texto: 'Mi respuesta enviada' },
      }] });

    render(
      <MemoryRouter>
        <PageDraftProvider>
          <Tareas />
        </PageDraftProvider>
      </MemoryRouter>,
    );

    fireEvent.change(await screen.findByLabelText('Tu respuesta'), {
      target: { value: 'Mi nueva respuesta' },
    });
    fireEvent.click(await screen.findByRole('button', { name: /Entregar actividad/ }));

    expect(await screen.findByText('Se envió la entrega de “Ejercicios”.')).toBeInTheDocument();
    expect(mocks.submit).toHaveBeenCalledWith(
      'activity-task-1',
      { texto: 'Mi nueva respuesta', url: '' },
      expect.objectContaining({ previousFilePath: null }),
    );
    expect(await screen.findByRole('status', { name: 'Estado de la entrega' })).toHaveTextContent('Actividad enviada');
  });

  it('lets a teacher edit a published activity', async () => {
    mocks.user = { id: 'teacher-tasks-1', rol: 'docente', institucion_id: 'institution-1' };
    mocks.listCourses.mockResolvedValue({
      ok: true,
      data: [{ id: 'course-task-1', titulo: 'Matemática', docente_id: mocks.user.id }],
    });

    render(
      <MemoryRouter>
        <PageDraftProvider>
          <Tareas />
        </PageDraftProvider>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Editar actividad/ }));
    fireEvent.change(screen.getByDisplayValue('Ejercicios'), { target: { value: 'Guía corregida' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText('Se actualizó “Ejercicios”.')).toBeInTheDocument();
    expect(mocks.updateActivity).toHaveBeenCalledWith('activity-task-1', expect.objectContaining({
      courseId: 'course-task-1',
      title: 'Guía corregida',
      type: 'tarea',
    }));
  });

  it('opens the reviewed activity archive grouped by course', async () => {
    mocks.user = { id: 'teacher-tasks-1', rol: 'docente', institucion_id: 'institution-1' };
    mocks.listCourses.mockResolvedValue({
      ok: true,
      data: [{ id: 'course-task-1', titulo: 'Matemática', docente_id: mocks.user.id }],
    });
    mocks.listDeliveries.mockResolvedValue({
      ok: true,
      data: [{
        id: 'delivery-reviewed-1',
        actividad_id: 'activity-task-1',
        estado: 'calificada',
        nota: 18,
      }],
    });

    render(
      <MemoryRouter>
        <PageDraftProvider>
          <Tareas />
        </PageDraftProvider>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Actividades revisadas/ }));

    const dialog = await screen.findByRole('dialog', { name: 'Actividades revisadas' });
    expect(within(dialog).getByRole('heading', { name: 'Matemática' })).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: 'Ejercicios' })).toBeInTheDocument();
    expect(within(dialog).getByText('1 de 1 entregas calificadas')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cerrar actividades revisadas' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('lets a teacher add alternatives to a multiple-selection question', async () => {
    mocks.user = { id: 'teacher-tasks-1', rol: 'docente', institucion_id: 'institution-1' };
    mocks.listCourses.mockResolvedValue({
      ok: true,
      data: [{ id: 'course-task-1', titulo: 'Matemática', docente_id: mocks.user.id }],
    });
    mocks.listActivities.mockResolvedValue({ ok: true, data: [] });

    render(
      <MemoryRouter>
        <PageDraftProvider>
          <Tareas />
        </PageDraftProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Cuestionario' })).toBeInTheDocument();
    fireEvent.change(screen.getAllByRole('combobox', { name: 'Tipo' })[1], { target: { value: 'multiple' } });
    fireEvent.click(screen.getByRole('button', { name: 'Agregar alternativa a la pregunta 1' }));
    fireEvent.change(screen.getByLabelText('Título del cuestionario'), { target: { value: 'Álgebra' } });
    fireEvent.change(screen.getByLabelText('Enunciado'), { target: { value: '¿Cuáles son números pares?' } });
    fireEvent.change(screen.getByLabelText('Opción A'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Opción B'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('Opción C'), { target: { value: '4' } });
    fireEvent.click(screen.getAllByLabelText('Respuesta correcta')[2]);
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuestionario' }));

    expect(await screen.findByText('Cuestionario creado correctamente.')).toBeInTheDocument();
    expect(mocks.createQuiz).toHaveBeenCalledWith(expect.objectContaining({
      questions: [expect.objectContaining({
        type: 'multiple',
        options: ['2', '3', '4'],
        correctLetters: ['C'],
      })],
    }));
  });

  it('shows a published quiz to the enrolled student even when there are no activities', async () => {
    mocks.user = { id: 'student-quiz-view-1', rol: 'estudiante' };
    mocks.listCourses.mockResolvedValue({
      ok: true,
      data: [{
        id: 'course-quiz-view-1',
        titulo: 'Ciencias',
        estado: 'publicado',
        inscripciones: [{ estudiante_id: mocks.user.id, estado: 'activa' }],
      }],
    });
    mocks.listActivities.mockResolvedValue({ ok: true, data: [] });
    mocks.listQuizzesByCourses.mockResolvedValue({
      ok: true,
      data: [{
        id: 'quiz-view-1',
        curso_id: 'course-quiz-view-1',
        titulo: 'Evaluación de ciencias',
        tiempo_limite_minutos: 20,
      }],
    });

    render(
      <MemoryRouter>
        <PageDraftProvider>
          <Tareas />
        </PageDraftProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Evaluación de ciencias' })).toBeInTheDocument();
    expect(screen.getByText('Ciencias')).toBeInTheDocument();
    expect(screen.getByText('20 minutos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Resolver cuestionario' })).toHaveAttribute(
      'href',
      '/cuestionario/course-quiz-view-1/quiz-view-1',
    );
    expect(screen.queryByText('No hay actividades publicadas')).not.toBeInTheDocument();
    expect(mocks.listQuizzesByCourses).toHaveBeenCalledWith(['course-quiz-view-1']);
  });
});
