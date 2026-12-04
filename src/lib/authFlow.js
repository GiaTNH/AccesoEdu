export const PASSWORD_MIN_LENGTH = 12;

export function getPasswordValidationError(password, confirmation) {
  if (Array.from(password).length < PASSWORD_MIN_LENGTH) {
    return `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  }
  if (password !== confirmation) {
    return 'Las contraseñas no coinciden.';
  }
  return '';
}

export function getRoleHomePath(role) {
  if (role === 'admin') return '/admin';
  if (role === 'docente') return '/docente/contenidos';
  return '/dashboard';
}

export function getAuthRedirect(path) {
  const baseUrl = import.meta.env.VITE_APP_URL || window.location.origin;
  return new URL(path, baseUrl).toString();
}
