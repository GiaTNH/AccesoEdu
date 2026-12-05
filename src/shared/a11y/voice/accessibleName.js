const SMALL_NUMBER_WORDS = [
  'cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve',
  'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete',
  'dieciocho', 'diecinueve', 'veinte',
];

function spokenText(value) {
  return String(value || '').replace(/\b\d+\b/g, number => (
    SMALL_NUMBER_WORDS[Number(number)] || number
  ));
}

export function getAccessibleName(element) {
  if (!element) return '';
  const labelledBy = element.getAttribute?.('aria-labelledby');
  if (labelledBy) {
    const names = labelledBy.split(/\s+/).map(id => document.getElementById(id)?.textContent?.trim()).filter(Boolean);
    if (names.length) return names.join(' ');
  }
  const ariaLabel = element.getAttribute?.('aria-label');
  if (ariaLabel) return ariaLabel.trim();
  if (element.id) {
    const escapedId = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(element.id) : element.id;
    const label = document.querySelector(`label[for="${escapedId}"]`);
    if (label) return label.textContent?.trim() || '';
  }
  if (element.tagName === 'INPUT' && element.type === 'password') return 'Campo de contraseña';
  if (element.tagName === 'IMG') return element.alt?.trim() || '';
  if (element.title) return element.title.trim();
  return element.textContent?.replace(/\s+/g, ' ').trim() || '';
}

export function describeElement(element) {
  if (!element) return '';
  const name = getAccessibleName(element);
  const tag = element.tagName?.toLowerCase();
  const role = element.getAttribute?.('role');
  let spokenRole = role || '';
  if (!spokenRole) {
    if (tag === 'a') spokenRole = 'enlace';
    else if (tag === 'button') spokenRole = 'botón';
    else if (tag === 'input') {
      if (['checkbox', 'radio'].includes(element.type)) spokenRole = element.type === 'checkbox' ? 'casilla' : 'opción';
      else if (element.type === 'password') spokenRole = 'campo de contraseña';
      else spokenRole = 'campo de texto';
    } else if (tag === 'textarea') spokenRole = 'campo de texto';
    else if (tag === 'select') spokenRole = 'lista desplegable';
  }
  if (role === 'tab') spokenRole = 'pestaña';
  if (role === 'option') spokenRole = 'opción';

  const states = [];
  if (element.disabled) states.push('deshabilitado');
  if (element.required || element.getAttribute?.('aria-required') === 'true') states.push('obligatorio');
  if (element.getAttribute?.('aria-invalid') === 'true') states.push('inválido');
  if (element.getAttribute?.('aria-checked') === 'true' || element.checked) states.push('marcado');
  if (element.getAttribute?.('aria-checked') === 'false') states.push('no marcado');
  if (element.getAttribute?.('aria-expanded') === 'true') states.push('expandido');
  if (element.getAttribute?.('aria-expanded') === 'false') states.push('colapsado');
  if (element.getAttribute?.('aria-selected') === 'true') states.push('seleccionado');

  const describedBy = element.getAttribute?.('aria-describedby');
  if (describedBy) {
    const description = describedBy.split(/\s+/).map(id => document.getElementById(id)?.textContent?.trim()).filter(Boolean).join(' ');
    if (description) states.push(description);
  }

  const positionParts = [];
  if (role === 'option' || role === 'radio' || role === 'tab') {
    const list = element.parentElement?.querySelectorAll('[role="option"], [role="radio"], [role="tab"]');
    if (list?.length > 1) {
      const index = Array.from(list).indexOf(element) + 1;
      positionParts.push(`${index} de ${list.length}`);
    }
  }

  const detail = [spokenText(name), spokenRole, spokenText(states.join(', ')), ...positionParts].filter(Boolean).join(', ');
  if (element.type === 'password') {
    const count = element.value?.length || 0;
    return `Campo de contraseña, ${spokenText(count)} caracteres`;
  }
  return spokenText(detail);
}
