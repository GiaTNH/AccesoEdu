import { describe, expect, it } from 'vitest';
import { getPasswordValidationError, getRoleHomePath } from './authFlow';

describe('password setup flow', () => {
  it('requires a long passphrase and matching confirmation', () => {
    expect(getPasswordValidationError('short', 'short')).toMatch(/al menos 12 caracteres/);
    expect(getPasswordValidationError('una-frase-larga', 'otra-frase-larga')).toBe('Las contraseñas no coinciden.');
    expect(getPasswordValidationError('una-frase-larga', 'una-frase-larga')).toBe('');
  });

  it('routes each account role to its landing page', () => {
    expect(getRoleHomePath('admin')).toBe('/admin');
    expect(getRoleHomePath('docente')).toBe('/docente/contenidos');
    expect(getRoleHomePath('estudiante')).toBe('/dashboard');
  });
});
