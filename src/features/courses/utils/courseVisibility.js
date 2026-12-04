export function getVisibleCoursesForUser(courses, user) {
  if (!user) return [];
  if (user.rol === 'estudiante') {
    return courses.filter(course =>
      course.estado === 'publicado'
      && course.inscripciones?.some(enrollment =>
        enrollment.estudiante_id === user.id && enrollment.estado === 'activa'
      )
    );
  }
  if (user.rol === 'docente') {
    return courses.filter(course =>
      course.docente_id === user.id
      || course.curso_docentes?.some(assignment => assignment.docente_id === user.id)
    );
  }
  return courses;
}
