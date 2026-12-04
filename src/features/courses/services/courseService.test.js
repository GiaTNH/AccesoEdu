import { beforeEach, describe, expect, it, vi } from 'vitest';

const supabaseMock = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));
vi.mock('../../../lib/supabase', () => ({ supabase: supabaseMock }));

import { courseService } from './courseService';

describe('courseService.list', () => {
  let coursesQuery;
  let assignmentsQuery;
  let enrollmentStatusesQuery;

  beforeEach(() => {
    supabaseMock.rpc.mockResolvedValue({ data: 'course-1', error: null });
    coursesQuery = {
      select: vi.fn(),
      order: vi.fn(),
    };
    coursesQuery.select.mockReturnValue(coursesQuery);
    coursesQuery.order.mockResolvedValue({
      data: [{ id: 'course-1', titulo: 'Matemática' }],
      error: null,
    });

    assignmentsQuery = {
      select: vi.fn(),
      in: vi.fn().mockResolvedValue({
        data: [{ curso_id: 'course-1', docente_id: 'teacher-1', rol: 'titular' }],
        error: null,
      }),
    };
    assignmentsQuery.select.mockReturnValue(assignmentsQuery);
    enrollmentStatusesQuery = {
      select: vi.fn(),
      in: vi.fn().mockResolvedValue({ data: [], error: null }),
    };
    enrollmentStatusesQuery.select.mockReturnValue(enrollmentStatusesQuery);
    supabaseMock.from.mockImplementation(table => {
      if (table === 'cursos') return coursesQuery;
      if (table === 'inscripciones') return enrollmentStatusesQuery;
      return assignmentsQuery;
    });
  });

  it('loads teacher assignments separately from courses and attaches them by course id', async () => {
    const result = await courseService.list();

    expect(result).toEqual({
      ok: true,
      data: [{
        id: 'course-1',
        titulo: 'Matemática',
        inscripciones: [],
        curso_docentes: [{ docente_id: 'teacher-1', rol: 'titular' }],
      }],
    });
    expect(coursesQuery.select.mock.calls[0][0]).not.toContain('curso_docentes(');
    expect(coursesQuery.select.mock.calls[0][0]).not.toContain('inscripciones(id,estudiante_id,estado');
    expect(assignmentsQuery.select).toHaveBeenCalledWith('curso_id,docente_id,rol');
    expect(assignmentsQuery.in).toHaveBeenCalledWith('curso_id', ['course-1']);
  });

  it('treats legacy enrollment rows as active when the status column is not deployed', async () => {
    coursesQuery.order.mockResolvedValue({
      data: [{
        id: 'course-1',
        titulo: 'Matemática',
        inscripciones: [{ id: 'enrollment-1', estudiante_id: 'student-1', progreso_pct: 0 }],
      }],
      error: null,
    });
    enrollmentStatusesQuery.in.mockResolvedValue({
      data: null,
      error: {
        code: '42703',
        message: 'column inscripciones_1.estado does not exist',
      },
    });

    const result = await courseService.list();

    expect(result.ok).toBe(true);
    expect(result.data[0].inscripciones[0].estado).toBe('activa');
  });

  it('sends category and estimated duration to the course creation RPC', async () => {
    const result = await courseService.create({
      title: 'Ciencias Naturales',
      description: 'Introducción a los ecosistemas.',
      category: 'Ciencias naturales',
      duration: '8 semanas',
    });

    expect(result).toEqual({ ok: true, data: 'course-1' });
    expect(supabaseMock.rpc).toHaveBeenCalledWith('sp_crear_curso', {
      p_titulo: 'Ciencias Naturales',
      p_descripcion: 'Introducción a los ecosistemas.',
      p_periodo: null,
      p_categoria: 'Ciencias naturales',
      p_duracion: '8 semanas',
    });
  });

  it('updates editable course metadata by course id', async () => {
    const updateQuery = {
      update: vi.fn(),
      select: vi.fn(),
      eq: vi.fn().mockResolvedValue({ error: null }),
    };
    updateQuery.update.mockReturnValue(updateQuery);
    updateQuery.select.mockReturnValue(updateQuery);
    updateQuery.eq.mockReturnValue(updateQuery);
    updateQuery.maybeSingle = vi.fn().mockResolvedValue({ data: { id: 'course-1' }, error: null });
    supabaseMock.from.mockReturnValue(updateQuery);

    const result = await courseService.update('course-1', {
      title: ' Ciencias ',
      description: ' Aprende ciencias. ',
      category: ' Ciencias ',
      duration: ' 8 semanas ',
    });

    expect(result).toEqual({ ok: true });
    expect(supabaseMock.from).toHaveBeenCalledWith('cursos');
    expect(updateQuery.update).toHaveBeenCalledWith({
      titulo: 'Ciencias',
      descripcion: 'Aprende ciencias.',
      categoria: 'Ciencias',
      duracion_texto: '8 semanas',
    });
    expect(updateQuery.select).toHaveBeenCalledWith('id');
    expect(updateQuery.eq).toHaveBeenCalledWith('id', 'course-1');
  });
});
