import { beforeEach, describe, expect, it, vi } from 'vitest';

const supabaseMock = vi.hoisted(() => ({ from: vi.fn(), storage: { from: vi.fn() } }));
vi.mock('../../../lib/supabase', () => ({ supabase: supabaseMock }));

import { contentService } from './contentService';

describe('contentService.update', () => {
  let query;
  let storageBucket;
  let queryResult;

  beforeEach(() => {
    vi.clearAllMocks();
    query = {
      insert: vi.fn(),
      update: vi.fn(),
      eq: vi.fn(),
      select: vi.fn(),
      maybeSingle: vi.fn(),
      order: vi.fn(),
    };
    queryResult = { data: [], error: null };
    query.then = (resolve, reject) => Promise.resolve(queryResult).then(resolve, reject);
    query.insert.mockResolvedValue({ error: null });
    query.update.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.select.mockReturnValue(query);
    query.order.mockReturnValue(query);
    query.maybeSingle.mockResolvedValue({ data: { id: 'material-1' }, error: null });
    supabaseMock.from.mockReturnValue(query);
    storageBucket = {
      upload: vi.fn().mockResolvedValue({ error: null }),
      remove: vi.fn().mockResolvedValue({ error: null }),
      createSignedUrl: vi.fn().mockImplementation(path => Promise.resolve({
        data: { signedUrl: `https://signed.test/${path}` },
        error: null,
      })),
    };
    supabaseMock.storage.from.mockReturnValue(storageBucket);
  });

  it('updates material metadata and normalizes its URL', async () => {
    const result = await contentService.update('material-1', {
      title: '  Video de clase  ',
      url: 'https://youtu.be/dQw4w9WgXcQ',
      description: 'Una clase grabada.',
      alternativeText: '',
      subtitles: '',
      transcript: '  Texto transcrito.  ',
    });

    expect(result).toEqual({ ok: true });
    expect(supabaseMock.from).toHaveBeenCalledWith('materiales');
    expect(query.update).toHaveBeenCalledWith({
      titulo: 'Video de clase',
      url: 'https://youtu.be/dQw4w9WgXcQ',
      descripcion: 'Una clase grabada.',
      texto_alternativo: null,
      subtitulos_url: null,
      transcripcion: 'Texto transcrito.',
    });
    expect(query.eq).toHaveBeenCalledWith('id', 'material-1');
  });

  it('rejects unsafe URLs before updating a material', async () => {
    const result = await contentService.update('material-1', {
      title: 'Recurso',
      url: 'javascript:alert(1)',
    });

    expect(result).toMatchObject({ ok: false, error: 'El enlace debe usar http o https.' });
    expect(supabaseMock.from).not.toHaveBeenCalled();
  });

  it('stores generated subtitle tracks privately with the uploaded video', async () => {
    const video = new File(['video'], 'lesson.mp4', { type: 'video/mp4' });
    const subtitles = new File(['WEBVTT\n'], 'lesson.vtt', { type: 'text/vtt' });
    const result = await contentService.uploadFile(
      'course-1',
      'institution-1',
      'teacher-1',
      video,
      { type: 'video', transcript: 'Texto transcrito', subtitleFile: subtitles },
    );

    expect(result).toEqual({ ok: true });
    expect(storageBucket.upload).toHaveBeenCalledTimes(2);
    expect(storageBucket.upload).toHaveBeenNthCalledWith(
      2,
      expect.stringMatching(/^institution-1\/course-1\/[0-9a-f-]+-lesson\.vtt$/i),
      subtitles,
      { contentType: 'text/vtt', upsert: false },
    );
    expect(query.insert).toHaveBeenCalledWith(expect.objectContaining({
      subtitulos_url: expect.stringMatching(/^storage:\/\/contenidos\/institution-1\/course-1\/[0-9a-f-]+-lesson\.vtt$/i),
      transcripcion: 'Texto transcrito',
    }));
  });

  it('creates signed URLs for private generated subtitle tracks', async () => {
    queryResult = {
      data: [{
        id: 'material-1',
        ruta_storage: 'institution-1/course-1/lesson.mp4',
        subtitulos_url: 'storage://contenidos/institution-1/course-1/lesson.vtt',
      }],
      error: null,
    };

    const result = await contentService.listByCourse('course-1');

    expect(result.data[0]).toMatchObject({
      signed_url: 'https://signed.test/institution-1/course-1/lesson.mp4',
      subtitulos_signed_url: 'https://signed.test/institution-1/course-1/lesson.vtt',
    });
    expect(storageBucket.createSignedUrl).toHaveBeenNthCalledWith(2, 'institution-1/course-1/lesson.vtt', 3600);
  });
});
