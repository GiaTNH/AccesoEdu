import { beforeEach, describe, expect, it, vi } from 'vitest';

const supabaseMock = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('../../../lib/supabase', () => ({ supabase: supabaseMock }));

import { enrollmentService, listEnrollmentStates } from './enrollmentService';

describe('listEnrollmentStates', () => {
  let query;

  beforeEach(() => {
    query = {
      select: vi.fn(),
      in: vi.fn(),
    };
    query.select.mockReturnValue(query);
    supabaseMock.from.mockReturnValue(query);
  });

  it('defaults legacy enrollment rows to active when the state column is missing', async () => {
    query.in.mockResolvedValue({
      data: null,
      error: {
        code: '42703',
        message: 'column inscripciones.estado does not exist',
      },
    });

    const result = await listEnrollmentStates(['enrollment-1']);

    expect(result.ok).toBe(true);
    expect(result.data.get('enrollment-1')).toBe('activa');
  });

  it('preserves active and withdrawn enrollment states when available', async () => {
    query.in.mockResolvedValue({
      data: [
        { id: 'enrollment-1', estado: 'activa' },
        { id: 'enrollment-2', estado: 'retirada' },
      ],
      error: null,
    });

    const result = await listEnrollmentStates(['enrollment-1', 'enrollment-2']);

    expect(result.data.get('enrollment-1')).toBe('activa');
    expect(result.data.get('enrollment-2')).toBe('retirada');
  });
});

describe('enrollmentService.listByCourse', () => {
  it('selects the student relationship explicitly when enrollments have multiple user foreign keys', async () => {
    const enrollmentsQuery = {
      select: vi.fn(),
      in: vi.fn(),
    };
    const statesQuery = {
      select: vi.fn(),
      in: vi.fn(),
    };
    enrollmentsQuery.select.mockReturnValue(enrollmentsQuery);
    enrollmentsQuery.in.mockResolvedValue({
      data: [{
        id: 'enrollment-1',
        curso_id: 'course-1',
        estudiante_id: 'student-1',
        progreso_pct: 0,
        usuarios: { nombre: 'Estudiante Uno', rol: 'estudiante', activo: true },
      }],
      error: null,
    });
    statesQuery.select.mockReturnValue(statesQuery);
    statesQuery.in.mockResolvedValue({
      data: [{ id: 'enrollment-1', estado: 'activa' }],
      error: null,
    });
    const queries = [enrollmentsQuery, statesQuery];
    supabaseMock.from.mockImplementation(() => queries.shift());

    const result = await enrollmentService.listByCourse('course-1');

    expect(enrollmentsQuery.select).toHaveBeenCalledWith(
      'id,curso_id,estudiante_id,progreso_pct,usuarios!inscripciones_estudiante_id_fkey(nombre,rol,activo)',
    );
    expect(enrollmentsQuery.in).toHaveBeenCalledWith('curso_id', ['course-1']);
    expect(result).toEqual({
      ok: true,
      data: [{
        id: 'enrollment-1',
        curso_id: 'course-1',
        estudiante_id: 'student-1',
        progreso_pct: 0,
        usuarios: { nombre: 'Estudiante Uno', rol: 'estudiante', activo: true },
        estado: 'activa',
      }],
    });
  });
});

describe('enrollmentService.listByCourses', () => {
  it('loads named students for several courses in one query and attaches enrollment states', async () => {
    const enrollmentsQuery = {
      select: vi.fn(),
      in: vi.fn(),
    };
    const statesQuery = {
      select: vi.fn(),
      in: vi.fn(),
    };
    enrollmentsQuery.select.mockReturnValue(enrollmentsQuery);
    enrollmentsQuery.in.mockResolvedValue({
      data: [{
        id: 'enrollment-1',
        curso_id: 'course-1',
        estudiante_id: 'student-1',
        progreso_pct: 0,
        usuarios: { nombre: 'Estudiante Uno', rol: 'estudiante', activo: true },
      }],
      error: null,
    });
    statesQuery.select.mockReturnValue(statesQuery);
    statesQuery.in.mockResolvedValue({
      data: [{ id: 'enrollment-1', estado: 'activa' }],
      error: null,
    });
    const queries = [enrollmentsQuery, statesQuery];
    supabaseMock.from.mockImplementation(() => queries.shift());

    const result = await enrollmentService.listByCourses(['course-1', 'course-2']);

    expect(enrollmentsQuery.in).toHaveBeenCalledWith('curso_id', ['course-1', 'course-2']);
    expect(result.data[0]).toMatchObject({
      curso_id: 'course-1',
      usuarios: { nombre: 'Estudiante Uno' },
      estado: 'activa',
    });
  });
});
