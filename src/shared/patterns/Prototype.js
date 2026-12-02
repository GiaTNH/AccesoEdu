// Patrón: Prototype — Crea copias profundas independientes de plantillas y cuestionarios.
export function deepClone(value) {
  return structuredClone(value);
}
