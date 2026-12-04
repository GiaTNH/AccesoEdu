export const INITIAL_ACCESSIBILITY_PROFILES = Object.freeze([
  {
    value: 'standard',
    label: 'Sin ajustes iniciales',
    description: 'El alumno podrá configurar sus preferencias después.',
  },
  {
    value: 'external-reader',
    label: 'Compatible con lector externo',
    description: 'No activa voz duplicada; reduce animaciones y distracciones.',
  },
  {
    value: 'accesoedu-voice',
    label: 'Guía por voz de AccesoEdu',
    description: 'Activa la guía de voz integrada, que no reemplaza NVDA, JAWS, VoiceOver ni TalkBack.',
  },
]);
