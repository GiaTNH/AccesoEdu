import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  user: { id: 'student-calendar-1', rol: 'estudiante' },
  listActivities: vi.fn(),
  listEvents: vi.fn(),
  listDeliveries: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('../components/AppLayout', () => ({
  AppLayout: ({ children }) => children,
  announce: vi.fn(),
}));
vi.mock('../features/calendario/services/calendarService', () => ({
  calendarService: {
    list: mocks.listActivities,
    listEvents: mocks.listEvents,
  },
}));
vi.mock('../features/calificaciones/services/gradeService', () => ({
  gradeService: { listDeliveries: mocks.listDeliveries },
}));

import { PageDraftProvider } from '../context/PageDraftContext';
import Calendario from './Calendario';

describe('student calendar agenda', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mocks.listActivities.mockResolvedValue({
      ok: true,
      data: [{
        id: 'activity-calendar-1',
        titulo: 'Tarea de práctica',
        tipo: 'tarea',
        fecha_limite: '2026-12-10T18:00:00Z',
        cursos: { titulo: 'Matemática' },
      }],
    });
    mocks.listEvents.mockResolvedValue({ ok: true, data: [] });
    mocks.listDeliveries.mockResolvedValue({
      ok: true,
      data: [{ actividad_id: 'activity-calendar-1', estado: 'enviada' }],
    });
  });

  afterEach(() => cleanup());

  it('shows a submitted activity as delivered instead of pending', async () => {
    render(
      <PageDraftProvider>
        <Calendario />
      </PageDraftProvider>,
    );

    expect(await screen.findByText('Tarea de práctica')).toBeInTheDocument();
    expect(screen.getByText('Entregada')).toBeInTheDocument();
    expect(screen.queryByText('Pendiente')).not.toBeInTheDocument();
  });
});
