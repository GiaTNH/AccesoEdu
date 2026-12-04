export const SUBMISSION_STORAGE_PREFIX = 'storage://entregas/';
export const MAX_SUBMISSION_FILE_SIZE = 10 * 1024 * 1024;
export const SUBMISSION_FILE_ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp';

const ALLOWED_SUBMISSION_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

export function validateSubmissionFile(file) {
  if (!file || typeof file !== 'object') return 'Selecciona un archivo para entregar.';
  if (!ALLOWED_SUBMISSION_TYPES.has(file.type)) {
    return 'El archivo debe ser PDF, JPG, PNG o WebP.';
  }
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > MAX_SUBMISSION_FILE_SIZE) {
    return 'El archivo debe pesar como máximo 10 MB y no estar vacío.';
  }
  return '';
}

export function getSubmissionStoragePath(reference) {
  if (typeof reference !== 'string' || !reference.startsWith(SUBMISSION_STORAGE_PREFIX)) return '';
  const path = reference.slice(SUBMISSION_STORAGE_PREFIX.length);
  const parts = path.split('/');
  if (
    parts.length !== 5
    || parts.slice(0, 4).some(part => !UUID_PATTERN.test(part))
    || !parts[4]
    || parts[4] === '.'
    || parts[4] === '..'
  ) return '';
  return path;
}

export function getSubmissionExternalUrl(reference) {
  if (typeof reference !== 'string') return '';
  try {
    const url = new URL(reference);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}
