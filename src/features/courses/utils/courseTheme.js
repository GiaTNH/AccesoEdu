const COURSE_THEME_MATCHERS = [
  ['history', /histori|ciencias sociales|sociolog|geograf|c[ií]vica|arqueolog|filosof|antropolog/],
  ['math', /matem|álgebra|geometr|cálculo/],
  ['science', /cien|biolog|quím|física/],
  ['technology', /digital|program|tecnolog|código/],
  ['language', /comunic|idioma|lengua|liter/],
  ['art', /arte|diseño|creativ/],
  ['space', /astronom|univers/],
];

export function getCourseTheme(course) {
  const category = typeof course?.categoria === 'string' ? course.categoria.trim() : '';
  const subject = (category || course?.titulo || '').toLowerCase();
  return COURSE_THEME_MATCHERS.find(([, pattern]) => pattern.test(subject))?.[0] || 'general';
}
