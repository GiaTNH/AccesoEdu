import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  user: { id: 'teacher-1', institucion_id: 'institution-1', rol: 'docente' },
  courses: [],
  createModule: vi.fn(),
  createLesson: vi.fn(),
  reloadCourses: vi.fn(),
  reloadMaterials: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('../context/NotifContext', () => ({ useNotif: () => ({ add: vi.fn() }) }));
vi.mock('../components/AppLayout', () => ({
  AppLayout: ({ children }) => children,
  announce: vi.fn(),
}));
vi.mock('../features/courses/services/courseService', () => ({
  courseService: {
    list: vi.fn(),
    createModule: mocks.createModule,
    createLesson: mocks.createLesson,
  },
}));
vi.mock('../features/contenidos/services/contentService', () => ({
  contentService: { listByCourse: vi.fn() },
}));
vi.mock('../shared/hooks/useFeatureData', () => ({
  useFeatureData: (_loader, _dependencies, cacheKey) => (
    cacheKey === 'courses:list'
      ? { data: mocks.courses, loading: false, error: '', warning: '', reload: mocks.reloadCourses }
      : { data: [], loading: false, error: '', warning: '', reload: mocks.reloadMaterials }
  ),
}));

import { PageDraftProvider } from '../context/PageDraftContext';
import DocenteContenidos from './DocenteContenidos';

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/docente/contenidos']}>
      <PageDraftProvider>
        <DocenteContenidos />
      </PageDraftProvider>
    </MemoryRouter>
  );
}

describe('DocenteContenidos course lessons', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mocks.courses = [{ id: 'course-1', titulo: 'Matemática', modulos: [] }];
    mocks.createModule.mockResolvedValue({ ok: true, data: { id: 'module-1' } });
    mocks.createLesson.mockResolvedValue({ ok: true, data: { id: 'lesson-1' } });
    mocks.reloadCourses.mockResolvedValue(undefined);
  });

  afterEach(() => cleanup());

  it('creates a module for the selected course and refreshes the course list', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText('Nombre del módulo'), 'Unidad 1');
    await user.type(screen.getByLabelText('Descripción (opcional)'), 'Números');
    await user.click(screen.getByRole('button', { name: 'Crear módulo' }));

    await waitFor(() => {
      expect(mocks.createModule).toHaveBeenCalledWith('course-1', {
        title: 'Unidad 1',
        description: 'Números',
        order: 1,
      });
    });
    expect(await screen.findByText('Módulo creado. Ahora puedes agregarle una lección.')).toBeInTheDocument();
    expect(mocks.reloadCourses).toHaveBeenCalledOnce();
  });

  it('creates a lesson in the selected module and refreshes the course list', async () => {
    mocks.courses = [{
      id: 'course-1',
      titulo: 'Matemática',
      modulos: [{ id: 'module-1', titulo: 'Unidad 1', orden: 1, lecciones: [] }],
    }];
    renderPage();

    fireEvent.change(screen.getByLabelText('Título de la lección'), { target: { value: 'Porcentajes' } });
    fireEvent.change(screen.getByLabelText('Contenido de la lección'), { target: { value: 'Una explicación.' } });
    fireEvent.change(screen.getByLabelText('Duración estimada (opcional)'), { target: { value: '10 min' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear lección' }));

    await waitFor(() => {
      expect(mocks.createLesson).toHaveBeenCalledWith('course-1', 'module-1', {
        title: 'Porcentajes',
        content: 'Una explicación.',
        duration: '10 min',
        order: 1,
      });
    });
    expect(await screen.findByText('Lección creada y agregada al curso.')).toBeInTheDocument();
    expect(mocks.reloadCourses).toHaveBeenCalledOnce();
  });
});
