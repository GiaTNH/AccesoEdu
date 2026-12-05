import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  user: { id: 'student-dashboard-1', rol: 'estudiante', nombre: 'Gianira Navarrete', institucion: 'Colegio Uno' },
  listCourses: vi.fn(),
  listActivities: vi.fn(),
  listDeliveries: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('../context/AccessibilityContext', () => ({
  useAccessibility: () => ({ prefs: { reduceMotion: true } }),
}));
vi.mock('../components/AppLayout', () => ({ AppLayout: ({ children }) => children }));
vi.mock('../components/AccessibilityWelcome', () => ({
  AccessibilityWelcome: () => <div>Personaliza tu experiencia</div>,
}));
vi.mock('../features/courses/services/courseService', () => ({
  courseService: { list: mocks.listCourses },
}));
vi.mock('../features/actividades/services/activityService', () => ({
  activityService: { listByCourses: mocks.listActivities },
}));
vi.mock('../features/calificaciones/services/gradeService', () => ({
  gradeService: { listDeliveries: mocks.listDeliveries },
}));

import Dashboard from './Dashboard';

describe('role dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.user = {
      id: `dashboard-${crypto.randomUUID()}`,
      rol: 'estudiante',
      nombre: 'Gian Navarrete',
      institucion: 'Colegio Uno',
    };
    mocks.listCourses.mockResolvedValue({
      ok: true,
      data: [{
        id: 'course-dashboard-1',
        titulo: 'Matemática',
        descripcion: 'Álgebra y geometría',
        categoria: 'Ciencias',
        estado: 'publicado',
        inscripciones: [{ estudiante_id: mocks.user.id, estado: 'activa' }],
        modulos: [],
        curso_docentes: [],
      }],
    });
    mocks.listActivities.mockResolvedValue({
      ok: true,
      data: [{
        id: 'activity-dashboard-1',
        curso_id: 'course-dashboard-1',
        cursos: { titulo: 'Matemática' },
        titulo: 'Práctica de álgebra',
        fecha_limite: '2026-12-10T18:00:00Z',
        publicado: true,
      }],
    });
    mocks.listDeliveries.mockResolvedValue({ ok: true, data: [] });
  });

  afterEach(() => cleanup());

  it('shows role-specific course context and real upcoming activities', async () => {
    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Tus cursos' })).toBeInTheDocument();
    expect(screen.getByText('Práctica de álgebra')).toBeInTheDocument();
    expect(screen.getByText('Matemática')).toBeInTheDocument();
    const enrolledCoursesStat = screen.getByRole('link', { name: 'Cursos inscritos: 1' });
    expect(enrolledCoursesStat).toHaveAttribute('href', '/cursos');
    expect(enrolledCoursesStat.querySelector('.sr-only')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Matemática: Ver curso' })).toBeInTheDocument();
  });

  it('uses a history-themed cover for social sciences courses', async () => {
    mocks.listCourses.mockResolvedValue({
      ok: true,
      data: [{
        id: 'course-history-dashboard',
        titulo: 'Historia del Perú',
        categoria: 'Ciencias sociales',
        estado: 'publicado',
        inscripciones: [{ estudiante_id: mocks.user.id, estado: 'activa' }],
        modulos: [],
        curso_docentes: [],
      }],
    });

    const { container } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Historia del Perú')).toBeInTheDocument();
    expect(container.querySelector('.dashboard-course-cover--history')).toBeInTheDocument();
  });

  it('uses the selected category instead of the course title for its cover', async () => {
    mocks.listCourses.mockResolvedValue({
      ok: true,
      data: [{
        id: 'course-history-art-dashboard',
        titulo: 'Historia del Perú',
        categoria: 'Arte',
        estado: 'publicado',
        inscripciones: [{ estudiante_id: mocks.user.id, estado: 'activa' }],
        modulos: [],
        curso_docentes: [],
      }],
    });

    const { container } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Historia del Perú')).toBeInTheDocument();
    expect(container.querySelector('.dashboard-course-cover--art')).toBeInTheDocument();
    expect(container.querySelector('.dashboard-course-cover--history')).not.toBeInTheDocument();
  });

  it('shows administrators unpublished courses needing a titular teacher with a management link', async () => {
    mocks.user = {
      id: 'admin-dashboard-1',
      rol: 'admin',
      nombre: 'Gianira Navarrete',
      institucion: 'Colegio Uno',
    };
    mocks.listCourses.mockResolvedValue({
      ok: true,
      data: [{
        id: 'course-draft-1',
        titulo: 'Ciencias Naturales',
        estado: 'borrador',
        inscripciones: [],
        modulos: [],
        curso_docentes: [],
      }],
    });

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Cursos sin docente titular' })).toBeInTheDocument();
    expect(screen.getByText('Borradores que necesitan un docente titular antes de publicarse.')).toBeInTheDocument();
    expect(screen.getByRole('link', {
      name: 'Gestionar Ciencias Naturales: asignar docente titular',
    })).toHaveAttribute('href', '/cursos?curso=course-draft-1');
    expect(screen.queryByText('Cursos inscritos')).not.toBeInTheDocument();
  });
});
