import { describe, expect, it } from 'vitest';
import { describeElement, getAccessibleName } from './accessibleName';

describe('accessibleName', () => {
  it('describes a labelled button and role', () => {
    document.body.innerHTML = '<button aria-label="Guardar cambios"></button>';
    const button = document.querySelector('button');
    expect(getAccessibleName(button)).toBe('Guardar cambios');
    expect(describeElement(button)).toBe('Guardar cambios, botón');
  });

  it('describes a field with label and invalid state', () => {
    document.body.innerHTML = '<label for="email">Correo electrónico</label><input id="email" aria-invalid="true" aria-describedby="email-error" /><span id="email-error">El correo es obligatorio</span>';
    const input = document.querySelector('input');
    expect(describeElement(input)).toBe('Correo electrónico, campo de texto, inválido, El correo es obligatorio');
  });

  it('never exposes password content', () => {
    document.body.innerHTML = '<label for="password">Contraseña</label><input id="password" type="password" value="secreto" />';
    const input = document.querySelector('input');
    expect(describeElement(input)).toBe('Campo de contraseña, siete caracteres');
  });

  it('describes checked checkboxes and selected tabs', () => {
    document.body.innerHTML = '<input type="checkbox" checked aria-label="Recibir avisos" /><div role="tablist"><button role="tab" aria-selected="true">General</button><button role="tab">Perfil</button></div>';
    expect(describeElement(document.querySelector('input'))).toBe('Recibir avisos, casilla, marcado');
    expect(describeElement(document.querySelector('[aria-selected="true"]'))).toBe('General, pestaña, seleccionado, uno de dos');
  });

  it('speaks small numeric labels as Spanish words to separate adjacent values', () => {
    document.body.innerHTML = '<button aria-label="Pregunta 1">Abrir</button>';
    expect(describeElement(document.querySelector('button'))).toBe('Pregunta uno, botón');
  });
});
