import { beforeEach, describe, expect, it, vi } from 'vitest';

const supabaseMock = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  storage: { from: vi.fn() },
}));
vi.mock('../../../lib/supabase', () => ({ supabase: supabaseMock }));

import { activityService } from './activityService';

describe('activityService.create', () => {
  let activityQuery;
  let storageBucket;

  beforeEach(() => {
    vi.clearAllMocks();
    activityQuery = {
      insert: vi.fn(),
      select: vi.fn(),
      single: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      eq: vi.fn(),
      maybeSingle: vi.fn(),
    };
    activityQuery.insert.mockReturnValue(activityQuery);
    activityQuery.select.mockReturnValue(activityQuery);
    activityQuery.update.mockReturnValue(activityQuery);
    activityQuery.delete.mockReturnValue(activityQuery);
    activityQuery.eq.mockReturnValue(activityQuery);
    activityQuery.single.mockResolvedValue({
      data: { id: 'activity-1', tipo: 'tarea', peso_pct: 25 },
      error: null,
    });
    activityQuery.maybeSingle.mockResolvedValue({ data: { id: 'activity-1' }, error: null });
    supabaseMock.from.mockReturnValue(activityQuery);
    storageBucket = {
      upload: vi.fn().mockResolvedValue({ error: null }),
      remove: vi.fn().mockResolvedValue({ error: null }),
    };
    supabaseMock.storage.from.mockReturnValue(storageBucket);
    supabaseMock.rpc.mockResolvedValue({ data: 'delivery-1', error: null });
  });

  it.each([-1, 100.01, Number.NaN])('rejects invalid activity weights (%s) before querying Supabase', async weightPct => {
    const result = await activityService.create({
      courseId: 'course-1',
      type: 'tarea',
      title: 'Entrega',
      dueAt: '2026-12-10T18:00',
      weightPct,
    });

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/peso/i);
    expect(supabaseMock.from).not.toHaveBeenCalled();
  });

  it('rejects activities without valid course, title, type, or due date', async () => {
    const result = await activityService.create({
      courseId: '',
      type: 'evento',
      title: ' ',
      dueAt: 'fecha inválida',
      weightPct: 20,
    });

    expect(result.ok).toBe(false);
    expect(supabaseMock.from).not.toHaveBeenCalled();
  });

  it('persists normalized activity data and returns the created record', async () => {
    const result = await activityService.create({
      courseId: 'course-1',
      type: 'tarea',
      title: '  Entrega  ',
      instructions: '  Resuelve los ejercicios. ',
      dueAt: '2026-12-10T18:00',
      weightPct: '25',
    });

    expect(result).toEqual({ ok: true, data: { id: 'activity-1', tipo: 'tarea', peso_pct: 25 } });
    expect(supabaseMock.from).toHaveBeenCalledWith('actividades');
    expect(activityQuery.insert).toHaveBeenCalledWith({
      curso_id: 'course-1',
      tipo: 'tarea',
      titulo: 'Entrega',
      instrucciones: 'Resuelve los ejercicios.',
      fecha_limite: '2026-12-10T18:00',
      peso_pct: 25,
      publicado: true,
    });
  });

  it('updates a published activity and replaces its private attachment', async () => {
    const previousAttachment = 'storage://contenidos/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002/actividades/00000000-0000-4000-8000-000000000004/old-guide.pdf';
    const result = await activityService.update('00000000-0000-4000-8000-000000000004', {
      courseId: '00000000-0000-4000-8000-000000000002',
      institutionId: '00000000-0000-4000-8000-000000000001',
      type: 'evaluacion',
      title: 'Guía actualizada',
      instructions: 'Lee y responde.',
      dueAt: '2026-12-10T18:00',
      weightPct: '30',
      file: { name: 'guia.pdf', type: 'application/pdf', size: 24 },
      previousAttachment,
    });

    expect(result).toEqual({ ok: true });
    expect(activityQuery.update).toHaveBeenCalledWith(expect.objectContaining({
      tipo: 'evaluacion',
      titulo: 'Guía actualizada',
      instrucciones: 'Lee y responde.',
      peso_pct: 30,
      archivo_url: expect.stringMatching(/^storage:\/\/contenidos\//),
    }));
    expect(storageBucket.upload).toHaveBeenCalledWith(
      expect.stringMatching(/^00000000-0000-4000-8000-000000000001\/00000000-0000-4000-8000-000000000002\/actividades\/00000000-0000-4000-8000-000000000004\/[0-9a-f-]+-guia\.pdf$/i),
      expect.any(Object),
      { contentType: 'application/pdf', upsert: false },
    );
    expect(storageBucket.remove).toHaveBeenCalledWith([
      previousAttachment.slice('storage://contenidos/'.length),
    ]);
  });

  it('rejects invalid activity attachments before uploading', async () => {
    const result = await activityService.update('activity-1', {
      courseId: 'course-1',
      institutionId: 'institution-1',
      type: 'tarea',
      title: 'Guía',
      dueAt: '2026-12-10T18:00',
      weightPct: 0,
      file: { name: 'archivo.zip', type: 'application/zip', size: 100 },
    });

    expect(result).toMatchObject({ ok: false });
    expect(result.error).toMatch(/PDF|Office|imagen/i);
    expect(supabaseMock.from).not.toHaveBeenCalled();
    expect(storageBucket.upload).not.toHaveBeenCalled();
  });

  it('rejects unsupported or oversized submission files before uploading', async () => {
    const invalidType = await activityService.uploadSubmissionFile({
      institutionId: '00000000-0000-4000-8000-000000000001',
      courseId: '00000000-0000-4000-8000-000000000002',
      userId: '00000000-0000-4000-8000-000000000003',
      activityId: '00000000-0000-4000-8000-000000000004',
      file: { name: 'script.html', type: 'text/html', size: 10 },
    });
    const oversized = await activityService.uploadSubmissionFile({
      institutionId: '00000000-0000-4000-8000-000000000001',
      courseId: '00000000-0000-4000-8000-000000000002',
      userId: '00000000-0000-4000-8000-000000000003',
      activityId: '00000000-0000-4000-8000-000000000004',
      file: { name: 'large.pdf', type: 'application/pdf', size: 10 * 1024 * 1024 + 1 },
    });

    expect(invalidType).toMatchObject({ ok: false });
    expect(oversized).toMatchObject({ ok: false });
    expect(storageBucket.upload).not.toHaveBeenCalled();
  });

  it('explains how to configure the missing private submissions bucket', async () => {
    storageBucket.upload.mockResolvedValue({ error: { message: 'Bucket not found' } });

    const result = await activityService.uploadSubmissionFile({
      institutionId: '00000000-0000-4000-8000-000000000001',
      courseId: '00000000-0000-4000-8000-000000000002',
      userId: '00000000-0000-4000-8000-000000000003',
      activityId: '00000000-0000-4000-8000-000000000004',
      file: { name: 'respuesta.pdf', type: 'application/pdf', size: 24 },
    });

    expect(result).toEqual({
      ok: false,
      error: 'No está configurado el almacenamiento privado de entregas. Ejecuta database/migrations/20261203_submission_storage.sql en Supabase.',
    });
  });

  it('uploads a private file, stores its reference and removes the replaced file', async () => {
    const oldReference = 'storage://entregas/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002/00000000-0000-4000-8000-000000000003/00000000-0000-4000-8000-000000000004/old.pdf';
    const file = { name: 'resolucion final.pdf', type: 'application/pdf', size: 24 };

    const result = await activityService.submit(
      '00000000-0000-4000-8000-000000000004',
      { texto: 'Entrega actualizada' },
      {
        file,
        institutionId: '00000000-0000-4000-8000-000000000001',
        courseId: '00000000-0000-4000-8000-000000000002',
        userId: '00000000-0000-4000-8000-000000000003',
        previousFilePath: oldReference,
      },
    );

    expect(result).toEqual({ ok: true, data: 'delivery-1' });
    expect(storageBucket.upload).toHaveBeenCalledWith(
      expect.stringMatching(/^00000000-0000-4000-8000-000000000001\/00000000-0000-4000-8000-000000000002\/00000000-0000-4000-8000-000000000003\/00000000-0000-4000-8000-000000000004\/[0-9a-f-]+-resolucion_final\.pdf$/i),
      file,
      { contentType: 'application/pdf', upsert: false },
    );
    expect(supabaseMock.rpc).toHaveBeenCalledWith('sp_registrar_entrega', expect.objectContaining({
      p_archivo: expect.stringMatching(/^storage:\/\/entregas\//),
    }));
    expect(storageBucket.remove).toHaveBeenCalledWith(['00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002/00000000-0000-4000-8000-000000000003/00000000-0000-4000-8000-000000000004/old.pdf']);
  });

  it('removes a newly uploaded file if the delivery RPC fails', async () => {
    supabaseMock.rpc.mockResolvedValue({ data: null, error: { message: 'No se pudo registrar la entrega.' } });

    const result = await activityService.submit(
      '00000000-0000-4000-8000-000000000004',
      { texto: 'Mi respuesta' },
      {
        file: { name: 'respuesta.png', type: 'image/png', size: 30 },
        institutionId: '00000000-0000-4000-8000-000000000001',
        courseId: '00000000-0000-4000-8000-000000000002',
        userId: '00000000-0000-4000-8000-000000000003',
      },
    );

    expect(result).toEqual({ ok: false, error: 'No se pudo registrar la entrega.' });
    expect(storageBucket.remove).toHaveBeenCalledOnce();
  });
});
