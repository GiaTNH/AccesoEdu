import { describe, expect, it } from 'vitest';
import { getCourseTheme } from './courseTheme';

describe('getCourseTheme', () => {
  it('uses the selected category even when the course title suggests another subject', () => {
    expect(getCourseTheme({ titulo: 'Historia del Perú', categoria: 'Arte' })).toBe('art');
    expect(getCourseTheme({ titulo: 'Historia del Perú', categoria: 'Ciencias naturales' })).toBe('science');
  });

  it('uses the title only when the course has no category', () => {
    expect(getCourseTheme({ titulo: 'Historia del Perú', categoria: '' })).toBe('history');
  });

  it('keeps social sciences distinct from natural sciences', () => {
    expect(getCourseTheme({ titulo: 'Historia del Perú', categoria: 'Ciencias sociales' })).toBe('history');
    expect(getCourseTheme({ titulo: 'Biología', categoria: 'Ciencias naturales' })).toBe('science');
  });
});
