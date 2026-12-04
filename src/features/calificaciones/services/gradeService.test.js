import { beforeEach, describe, expect, it, vi } from 'vitest';

const supabaseMock = vi.hoisted(() => ({
  from: vi.fn(),
  storage: { from: vi.fn() },
}));
vi.mock('../../../lib/supabase', () => ({ supabase: supabaseMock }));

import { gradeService } from './gradeService';

describe('gradeService.listDeliveries file access', () => {
  let query;
  let storageBucket;
  const fileReference = 'storage://entregas/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002/00000000-0000-4000-8000-000000000003/00000000-0000-4000-8000-000000000004/assignment.pdf';

  beforeEach(() => {
    vi.clearAllMocks();
    query = {
      select: vi.fn(),
      order: vi.fn(),
    };
    query.select.mockReturnValue(query);
    query.order.mockResolvedValue({
      data: [
        { id: 'delivery-1', archivo_url: fileReference },
        { id: 'delivery-2', archivo_url: 'https://files.example.test/old.pdf' },
      ],
      error: null,
    });
    storageBucket = { createSignedUrls: vi.fn() };
    supabaseMock.from.mockReturnValue(query);
    supabaseMock.storage.from.mockReturnValue(storageBucket);
  });

  it('signs private storage references and preserves legacy HTTPS links', async () => {
    storageBucket.createSignedUrls.mockResolvedValue({
      data: [{
        path: fileReference.slice('storage://entregas/'.length),
        signedUrl: 'https://storage.example.test/signed/assignment.pdf',
      }],
      error: null,
    });

    const result = await gradeService.listDeliveries();

    expect(result.ok).toBe(true);
    expect(result.warning).toBe('');
    expect(result.data[0].archivo_signed_url).toBe('https://storage.example.test/signed/assignment.pdf');
    expect(result.data[1].archivo_signed_url).toBe('https://files.example.test/old.pdf');
    expect(supabaseMock.storage.from).toHaveBeenCalledWith('entregas');
    expect(query.select).toHaveBeenCalledWith(expect.stringContaining(
      'usuarios:usuarios!entregas_estudiante_id_fkey(nombre),calificador:usuarios!entregas_calificado_por_fkey(nombre)',
    ));
  });

  it('returns deliveries with an explicit warning when signing fails', async () => {
    storageBucket.createSignedUrls.mockResolvedValue({
      data: null,
      error: { message: 'No hay acceso al bucket.' },
    });

    const result = await gradeService.listDeliveries();

    expect(result.ok).toBe(true);
    expect(result.data).toHaveLength(2);
    expect(result.data[0].archivo_signed_url).toBe('');
    expect(result.warning).toContain('No hay acceso al bucket.');
  });
});
