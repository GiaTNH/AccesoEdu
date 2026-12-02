// Patrón: Chain of Responsibility — Encadena validaciones accesibles antes de publicar contenido.
export class ContentValidationChain {
  constructor(handlers) {
    this.handlers = handlers;
  }

  validate(content) {
    const errors = [];
    for (const handler of this.handlers) {
      handler(content, errors);
    }
    return { ok: errors.length === 0, errors };
  }
}
