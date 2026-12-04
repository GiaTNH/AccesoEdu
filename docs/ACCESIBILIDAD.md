# Accesibilidad

## Estado de evidencia

| Criterio | Estado | Evidencia |
|---|---|---|
| 1.1 Alternativas de texto | Parcial | Validación de contenido en la UI y RPC |
| 1.3 Adaptación | Parcial | Preferencias ampliadas y reflow existente |
| 1.4 Distinguible | Parcial | Tema claro/oscuro y alto contraste pendientes de auditoría completa |
| 2.1 Teclado | Revisado en código | Controles nativos y foco visible |
| 2.2 Tiempo suficiente | Parcial | Temporizador y pausa existentes; falta persistencia completa |
| 2.4 Navegación | Revisado en código | Enlace de salto, encabezados y foco |
| 3.3 Identificación y ayuda | Parcial | Errores visibles; recuperación y soporte pendientes |
| 4.1 Compatible | Parcial | Prueba axe automatizada creada |

## Pruebas manuales pendientes

- Ejecutar login, navegación y formularios con NVDA, JAWS y VoiceOver.
- Repetir flujos a 200 % de zoom en Chrome, Firefox, Edge y Safari.
- Verificar foco no obstruido y navegación con Tab/Shift+Tab/Escape.
- Confirmar que las preferencias se aplican sin parpadeo al iniciar sesión.
- Validar anuncios de notificaciones sin mover el foco.

## Asistente de voz de AccesoEdu

El asistente usa Web Speech API y está desactivado por defecto. Es un complemento opcional:
no sustituye NVDA, JAWS, VoiceOver ni TalkBack y no se declara compatibilidad con lectores reales.

- Activa o desactiva «Voz: activada/desactivada» en el encabezado o desde Accesibilidad.
- Atajos: Alt+H ayuda, Alt+R leer página y Escape detener.
- Las contraseñas no se describen con su contenido ni se envían a la voz.
- Algunas voces pueden ser remotas. La configuración permite preferir voces locales.
- Si el navegador no ofrece `speechSynthesis`, la interfaz y el teclado siguen utilizables.
