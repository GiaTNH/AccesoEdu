import { describe, expect, it } from 'vitest';
import { getVisibleCoursesForUser } from './courseVisibility';

const courses = [
  {
    id: 'course-1',
    docente_id: 'teacher-1',
    estado: 'publicado',
    inscripciones: [{ estudiante_id: 'student-1', estado: 'activa' }],
    curso_docentes: [],
  },
  {
    id: 'course-2',
    docente_id: 'teacher-2',
    estado: 'publicado',
    inscripciones: [{ estudiante_id: 'student-2', estado: 'activa' }],
    curso_docentes: [{ docente_id: 'teacher-1' }],
  },
  {
    id: 'course-3',
    docente_id: 'teacher-2',
    estado: 'publicado',
    inscripciones: [],
    curso_docentes: [],
  },
];

describe('getVisibleCoursesForUser', () => {
  it('shows students only published courses with an active enrollment', () => {
    expect(getVisibleCoursesForUser(courses, { id: 'student-1', rol: 'estudiante' }))
      .toEqual([courses[0]]);
  });

  it('shows teachers only courses assigned directly or through course assignments', () => {
    expect(getVisibleCoursesForUser(courses, { id: 'teacher-1', rol: 'docente' }))
      .toEqual([courses[0], courses[1]]);
  });

  it('returns an empty list for a student without enrollments', () => {
    expect(getVisibleCoursesForUser(courses, { id: 'student-3', rol: 'estudiante' }))
      .toEqual([]);
  });
});
