import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  user: { id: 'teacher-1', institucion_id: 'institution-1', rol: 'docente' },
  courses: [],
  reloadMaterials: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('../context/NotifContext', () => ({ useNotif: () => ({ add: vi.fn() }) }));
vi.mock('../components/AppLayout', () => ({
  AppLayout: ({ children }) => children,
  announce: vi.fn(),
}));
vi.mock('../features/courses/services/courseService', () => ({
  courseService: { list: vi.fn() },
}));
vi.mock('../features/contenidos/services/contentService', () => ({
  contentService: { listByCourse: vi.fn() },
}));
vi.mock('../shared/hooks/useFeatureData', () => ({
  useFeatureData: (_loader, _dependencies, cacheKey) => (
    cacheKey === 'courses:list'
      ? { data: mocks.courses, loading: false, error: '', warning: '' }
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

describe('DocenteContenidos course materials', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mocks.courses = [{ id: 'course-1', titulo: 'Matemática' }];
  });

  afterEach(() => cleanup());

  it('does not expose module and lesson management controls', () => {
    renderPage();

    expect(screen.queryByText('Módulos y lecciones')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Crear módulo' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Crear lección' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Escribir material' })).toBeInTheDocument();
  });
});
