import { beforeEach, describe, expect, it, vi } from 'vitest';

const supabaseMock = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('../../../lib/supabase', () => ({ supabase: supabaseMock }));

import { supportService } from './supportService';

describe('supportService', () => {
  let ticketQuery;

  beforeEach(() => {
    ticketQuery = {
      insert: vi.fn(),
      update: vi.fn(),
      eq: vi.fn(),
      select: vi.fn(),
      single: vi.fn(),
      maybeSingle: vi.fn(),
    };
    for (const method of ['insert', 'update', 'eq', 'select']) {
      ticketQuery[method].mockReturnValue(ticketQuery);
    }
    ticketQuery.single.mockResolvedValue({
      data: { id: 'ticket-1', asunto: 'No abre el curso' },
      error: null,
    });
    ticketQuery.maybeSingle.mockResolvedValue({ data: { id: 'ticket-1' }, error: null });
    supabaseMock.from.mockReturnValue(ticketQuery);
  });

  it('creates a trimmed support ticket with the authenticated user and institution', async () => {
    const result = await supportService.create({
      institutionId: 'institution-1',
      userId: 'student-1',
      type: 'cursos',
      subject: ' No abre el curso ',
      description: ' La pantalla muestra un error. ',
    });

    expect(result).toEqual({ ok: true, data: { id: 'ticket-1', asunto: 'No abre el curso' } });
    expect(supabaseMock.from).toHaveBeenCalledWith('reportes_soporte');
    expect(ticketQuery.insert).toHaveBeenCalledWith({
      institucion_id: 'institution-1',
      usuario_id: 'student-1',
      tipo: 'cursos',
      asunto: 'No abre el curso',
      descripcion: 'La pantalla muestra un error.',
    });
  });

  it('updates ticket status only when the row is visible to the administrator', async () => {
    const result = await supportService.updateStatus('ticket-1', 'en_proceso');

    expect(result).toEqual({ ok: true });
    expect(ticketQuery.update).toHaveBeenCalledWith({ estado: 'en_proceso' });
    expect(ticketQuery.eq).toHaveBeenCalledWith('id', 'ticket-1');
  });
});
