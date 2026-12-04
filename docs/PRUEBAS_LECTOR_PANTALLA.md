# Guion de pruebas manuales con lectores de pantalla

Este documento describe una prueba manual. No declara compatibilidad certificada:
la compatibilidad debe verificarse con cada combinación de navegador y lector.

## Preparación común

1. Inicia sesión con una cuenta de estudiante real.
2. Activa el modo **Ceguera / lector de pantalla** en Perfil de accesibilidad.
3. Confirma que «Guía por voz» queda desactivada y que no se inicia una narración automática.
4. Usa navegación por teclado o gestos del lector, sin depender solo del puntero.
5. Registra capturas de errores, nombre anunciado y navegador usado.

## NVDA + Firefox

1. Abre la página de inicio de sesión con NVDA.
2. Presiona Tab y verifica que el enlace «Saltar al contenido» aparece antes del resto de controles.
3. Inicia sesión y verifica el anuncio del nombre de la página y el foco en su encabezado.
4. Abre un curso publicado y entra a una lección.
5. Revisa texto, video, transcripción, lista de lecciones y navegación anterior/siguiente.
6. Abre una tarea o cuestionario; navega opciones con teclado y confirma selección, guardado y envío.
7. Abre Calificaciones y verifica que la nota, el comentario y el estado tienen equivalente textual.

## NVDA + Chrome

Repite el mismo recorrido anterior. Además:

1. Abre y cierra la paleta con Ctrl+K.
2. Navega las acciones con flechas y selecciona una con Enter.
3. Abre notificaciones y confirma que «sin leer» se anuncia como texto.

## Asistente de voz de AccesoEdu

Prueba el complemento solo si no tienes NVDA/JAWS/VoiceOver activo:

1. Activa la voz desde Accesibilidad o el encabezado.
2. Confirma que el cambio de página dice el título y no repite anuncios.
3. Focaliza el correo y escucha su nombre; focaliza contraseña y confirma que el secreto no se lee.
4. Provoca un error visible y escucha el mensaje una sola vez.
5. Usa Alt+R para leer la página y Escape para detener.
6. No uses esta prueba como certificación de compatibilidad con lectores reales.
4. Verifica que Escape devuelve el foco al disparador.

## VoiceOver + Safari

1. Activa VoiceOver y abre AccesoEdu.
2. Usa VO+U para revisar encabezados, enlaces, listas y campos.
3. Confirma que existe un encabezado h1 único por página y sin saltos arbitrarios.
4. Inicia sesión, abre una lección con video y navega por controles nativos.
5. Verifica la transcripción lateral o el texto alternativo del video.
6. Entrega una tarea; confirma que no se requiere arrastrar archivos.
7. Abre Calificaciones y revisa lectura de tablas o listas.

## TalkBack

1. Con TalkBack activo, inicia sesión.
2. Navega por encabezados y controles con gestos.
3. Abre un curso y una lección.
4. Confirma que el video no inicia automáticamente y que el reproductor tiene nombre.
5. Abre el cuestionario y selecciona respuestas con gestos o teclado externo.
6. Confirma la selección, el autoguardado y la confirmación antes de enviar.
7. Revisa Calificaciones y Calificaciones por actividad.

## Flujo mínimo obligatorio

- Inicio de sesión.
- Apertura de un curso.
- Lectura de una lección con video.
- Entrega de una tarea.
- Consulta de calificaciones.

No marcar una combinación como aprobada hasta que la pruebe una persona.
