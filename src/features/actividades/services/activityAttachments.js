export const ACTIVITY_ATTACHMENT_PREFIX = 'storage://contenidos/';
export const ACTIVITY_ATTACHMENT_ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.webp';
export const MAX_ACTIVITY_ATTACHMENT_SIZE = 10 * 1024 * 1024;

const MIME_BY_EXTENSION = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validateActivityAttachment(file) {
  if (!file || typeof file !== 'object') return 'Selecciona un archivo para adjuntar.';
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > MAX_ACTIVITY_ATTACHMENT_SIZE) {
    return 'El archivo debe pesar como máximo 10 MB y no estar vacío.';
  }
  const extension = String(file.name || '').split('.').pop().toLowerCase();
  const expectedType = MIME_BY_EXTENSION[extension];
  if (!expectedType) return 'Adjunta un PDF, documento de Office o imagen JPG, PNG o WebP.';
  if (file.type && file.type !== expectedType && file.type !== 'application/octet-stream') {
    return 'El tipo del archivo no coincide con su extensión.';
  }
  return '';
}

export function getActivityAttachmentPath(reference) {
  if (typeof reference !== 'string' || !reference.startsWith(ACTIVITY_ATTACHMENT_PREFIX)) return '';
  const path = reference.slice(ACTIVITY_ATTACHMENT_PREFIX.length);
  const parts = path.split('/');
  if (
    parts.length !== 5
    || !UUID_PATTERN.test(parts[0])
    || !UUID_PATTERN.test(parts[1])
    || parts[2] !== 'actividades'
    || !UUID_PATTERN.test(parts[3])
    || !parts[4]
    || parts[4] === '.'
    || parts[4] === '..'
  ) return '';
  return path;
}
