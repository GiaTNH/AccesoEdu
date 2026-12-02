# Auditoría inicial de AccesoEdu

**Fecha:** 2026-12-02  
**Alcance:** Fase 0 del prompt de mejora integral. Revisión estática del árbol de trabajo disponible (`src/`, `database/`, configuración y documentación). No se modificaron funcionalidades ni se inspeccionó `.env`.

## Resumen ejecutivo

AccesoEdu es una SPA de React y Vite con autenticación Supabase, autorización por rol en rutas, contextos de estado y un esquema PostgreSQL con RLS. La estructura ya ofrece pantallas para los tres roles y elementos iniciales de accesibilidad, pero gran parte del contenido, los cursos y las operaciones administrativas son demostrativos y no persistentes. La capa de acceso a datos está repartida entre contextos y páginas, y el layout compartido aún se monta dentro de cada pantalla. No se puede considerar listo para producción: las políticas actuales presentan riesgos de aislamiento entre instituciones, las ayudas RLS pueden entrar en recursión y no hay políticas de Storage ni pruebas automatizadas. La compilación funciona; el linter termina con advertencias.

## Alcance, método y limitaciones

- Se revisaron las páginas, componentes, contextos, estilos, configuración de Vite/Vercel, esquema PostgreSQL, migración disponible y esquema MySQL heredado.
- La evaluación de accesibilidad es una revisión estática del código y los estilos. No equivale a una ejecución con axe, Lighthouse, teclado real, NVDA, JAWS o VoiceOver.
- No se ejecutó ninguna consulta contra un proyecto Supabase. Los riesgos de RLS descritos deben verificarse en una instancia de prueba con dos instituciones.
- El árbol de trabajo ya contenía cambios locales en varios archivos, incluida la migración existente. Se dejaron intactos y se auditó el contenido presente, no una versión limpia de Git.
- `.env` no se abrió. Se comprobó que `.gitignore` excluye `.env` y `.env.*` y permite `.env.example`. Este último solo contiene nombres de variables y valores ilustrativos.
- No se revisó el historial de Git ni se certificó que no haya habido secretos en commits anteriores.

## Arquitectura observada

| Capa | Estado real |
|---|---|
| Presentación | React 19 con JSX, React Router 7, CSS plano y componentes de `src/components/`. Las rutas se declaran en `src/App.jsx`; las páginas se importan de forma estática. |
| Estado y lógica de UI | Contextos `AuthContext`, `AccessibilityContext`, `NotifContext`, `ProgressContext` y `SpeechNavContext`. Manejan sesión, preferencias, avisos, avance y una narración de foco propia. |
| Acceso a datos | Cliente `@supabase/supabase-js` en `src/lib/supabase.js`. Las consultas se ejecutan directamente en contextos y también en `Registro.jsx`; no hay servicios ni módulos por dominio. |
| Persistencia | Supabase Auth y PostgreSQL. `database/accesoedu_postgres.sql` define 12 tablas, índices, funciones auxiliares, políticas RLS y datos semilla de instituciones. Hay una migración para crear el perfil de estudiante desde el trigger de Auth. |
| Datos de demostración | Varios paneles y flujos usan arreglos locales constantes y estado React; no son datos sincronizados con PostgreSQL. En desarrollo hay autenticación mock. |
| Despliegue | `vercel.json` aplica una reescritura SPA hacia `index.html`. Vite crea chunks manuales, pero no hay carga diferida por ruta. |

### Mapa de carpetas actual

```text
src/
  App.jsx, main.jsx, *.css       Entrada, rutas y estilos globales
  assets/                        Recursos de plantilla e imagen
  components/                   Layout, navegación, reproductores y progreso
  context/                       Estado global y acceso directo a Supabase
  lib/                           Cliente Supabase y detección del modo backend
  pages/                         Login, registro, paneles, cursos y actividades
database/
  accesoedu_postgres.sql         Esquema PostgreSQL de referencia actual
  accesoedu.sql                  Esquema antiguo MySQL/XAMPP y datos de muestra
  migrations/                    Trigger de perfil de estudiante
public/
  favicon.svg, icons.svg, media/ Subtítulos y recursos públicos
```

No existen aún `docs/`, `src/services/`, `src/features/`, `database/seed.sql`, workflows de CI ni configuración de pruebas.

## Requerimientos funcionales

| Req. | Estado | Evidencia y observación |
|---|---|---|
| RF01 Registro, login y recuperación | **Parcial** | `pages/Registro.jsx` y `pages/Login.jsx` tienen alta e inicio de sesión; `AuthContext.jsx` usa Supabase Auth. No hay recuperación/restablecimiento de contraseña. El registro depende de una lista fija de instituciones. |
| RF02 Roles y permisos | **Parcial** | `ProtectedRoute.jsx` limita algunas rutas por rol y Sidebar varía por rol. La administración es mayormente mock y las políticas RLS no garantizan actualmente un aislamiento consistente (ver riesgos). |
| RF03 Perfil de accesibilidad | **Parcial** | `Accesibilidad.jsx`, `AccessibilityContext.jsx` y `AccessibilityWelcome.jsx` implementan preferencias de texto, cinco temas, movimiento, subtítulos, guía por voz y una guía de bienvenida. Persistencia local y guardado Supabase; la migración ampliada aún debe aplicarse y probarse en una base aislada. No incluye todos los ajustes, gestión ni sincronización completa solicitados. |
| RF04 Instituciones y plan | **Parcial** | PostgreSQL tiene `instituciones`, `plan` y `max_usuarios`; el formulario usa dos UUID fijos. No hay alta de institución, configuración real de plan ni vigencia/suscripción. |
| RF05 Gestión de usuarios | **Parcial** | `pages/Admin.jsx` permite simular altas, edición y activación en estado local. No lee ni guarda usuarios reales y los datos del panel son de muestra. |
| RF06 Cursos, módulos y lecciones | **Parcial** | Hay páginas de cursos y lecciones, pero sus catálogos y contenidos son constantes. No hay tabla `modulos` ni CRUD persistente de cursos/lecciones. |
| RF07 Carga accesible de contenidos | **Parcial** | `DocenteContenidos.jsx` calcula requisitos y bloquea el botón si faltan campos. No sube a Storage ni publica en PostgreSQL; el alt no se comprueba por calidad y el puntaje solo cuenta campos completados. |
| RF08 Inscripción a cursos | **Falta** | Existe `inscripciones` en SQL y se muestran cursos como inscritos, pero no se encontró un flujo real de catálogo/matrícula que inserte una inscripción. |
| RF09 Contenidos en distintos formatos | **Parcial** | `Leccion.jsx`, `AudioPlayer.jsx` y `VideoPlayer.jsx` ofrecen texto, síntesis de voz, vídeo y VTT de muestra. Los videos apuntan a un dominio externo; no hay Storage, audiodescripción, LSP ni formatos intercambiables en todas las lecciones. |
| RF10 Actividades y evaluaciones | **Parcial** | `Cuestionario.jsx` usa un banco local; incluye teclado básico, pausa y 25 % fijo de tiempo extra. No guarda intentos/respuestas en Supabase ni admite ajustes por estudiante, dictado o revisión completa antes de enviar. |
| RF11 Seguimiento del progreso | **Parcial** | `ProgressContext.jsx` consulta y actualiza `inscripciones` y `progreso_lecciones` si Supabase está activo, pero también inicia con datos mock y las pantallas usan IDs y cursos hardcodeados. No es un flujo de extremo a extremo con cursos reales. |
| RF12 Retroalimentación docente | **Falta** | No se encontró bandeja de entregas, calificación ni comentarios de texto/audio. |
| RF13 Notificaciones | **Parcial** | `NotifContext.jsx` lee, inserta, actualiza y se suscribe a cambios de `notificaciones`; también comienza con datos de muestra. No hay preferencias por tipo, correo ni recordatorios programados. |
| RF14 Reportes exportables | **Falta** | No se encontraron informes, tablas equivalentes ni exportación CSV/PDF. |
| RF15 Gestión de suscripción | **Falta** | Solo existen `plan` y `max_usuarios` en `instituciones` y un panel ilustrativo. No existe ciclo de suscripción, vigencia o gestión de pagos. |
| RF16 Ayuda y soporte | **Falta** | No se encontraron guía/FAQ, reporte de problemas ni declaración de accesibilidad. |

## Requerimientos no funcionales

| Req. | Estado | Evidencia y observación |
|---|---|---|
| RNF01 WCAG 2.2 AA | **Parcial / no verificado** | Hay etiquetas, landmarks parciales, estados ARIA y estilos de foco, pero persisten patrones de interacción personalizados y no hay resultados axe ni pruebas manuales. |
| RNF02 NVDA, JAWS, VoiceOver y ampliadores | **No verificado** | No hay evidencia de pruebas ni guía de compatibilidad. La narración propia no sustituye a estas tecnologías. |
| RNF03 Teclado, orden y foco visible | **Parcial** | `index.css` tiene `:focus-visible` global de 3 px y enlace de salto. Menú móvil y diálogo de administración contienen/devuelven el foco; notificaciones usan Escape y controles nativos. Tarjetas de curso y carga usan enlaces/botones nativos; pestañas, slider de video y opciones del cuestionario tienen navegación por teclado. Persisten otros flujos por revisar. |
| RNF04 Lenguaje claro | **Parcial** | La interfaz está principalmente en español, pero no se ha evaluado lectura fácil ni consistencia terminológica. |
| RNF05 Zoom al 200 % | **No verificado** | El tamaño de fuente usa una escala global y hay algunos breakpoints. No hay prueba a 200 %; varias cuadrículas tienen columnas inline fijas y el sidebar escritorio es fijo. |
| RNF06 Carga menor a 3 s | **No verificado** | No hay medición Lighthouse/telemetría ni presupuesto. Las páginas no usan `React.lazy`; se carga una fuente externa. |
| RNF07 | **No especificado** | El resumen de requisitos recibido no define RNF07. |
| RNF08 Seguridad | **Parcial, no apto para producción** | Se usa Supabase Auth y se habilita RLS en las tablas declaradas; hay brechas de aislamiento y datos demo incluidos en el bundle de producción. No se encontraron pruebas de políticas. |
| RNF09 Privacidad de datos sensibles | **Falta** | No se solicitan tipos de discapacidad ni consentimiento, pero tampoco existe gestión/eliminación de datos ni documentación de privacidad solicitada. |
| RNF10 Multi-tenencia | **En riesgo alto** | El esquema tiene `institucion_id`, pero algunas políticas no vinculan las operaciones de docentes/admin a la institución. Los helpers de RLS consultan `usuarios`, tabla protegida por políticas que a su vez invocan esos helpers. No hay prueba con dos tenants. |
| RNF11 | **No especificado** | No está definido en el resumen de requisitos recibido. |
| RNF12 Navegadores y responsive | **Parcial / no verificado** | Se probó reflow puntual a 320 CSS px en inicio de sesión, paneles de estudiante/docente/dirección y perfil de accesibilidad; los paneles y el perfil también se comprobaron con texto al 200 %. No se han probado todas las rutas, navegadores ni zoom del navegador. |
| RNF13 Modularidad | **Parcial** | Hay separación por páginas, componentes y contextos; las consultas y responsabilidades de dominio siguen mezcladas y no existe la capa de servicios/features descrita. |
| RNF14 Respaldos | **No especificado / falta evidencia** | El apartado de despliegue menciona respaldos como RNF14, pero no se define en el resumen de RNF ni hay guía o procedimiento en el repo. |

## Accesibilidad: hallazgos observados

- Existe foco global `:focus-visible` de 3 px, enlace de salto y foco programático en encabezados. Esto es una base útil, pero no demuestra foco no obstruido ni una secuencia correcta en todos los flujos.
- Los switches de preferencias ahora usan un input transparente del tamaño del control y muestran el anillo de foco sobre la pista. Se comprobó Tab/Espacio y que “Reducir animaciones” activa la clase CSS y elimina transiciones; no se ha probado con lector de pantalla.
- En el tema amarillo y negro, la pista y el pulgar de los sliders compartían el mismo amarillo. El pulgar ahora usa negro con borde amarillo para distinguir su posición.
- El botón de menú móvil ahora usa icono negro en los temas de contraste alto, oscuro y amarillo/negro, con área mínima de 44×44 px. La comprobación de contraste del icono dio 11.38:1, 7.72:1 y 19.56:1, respectivamente.
- Los switches de preferencias usan pulgar negro en esos mismos temas para que se distinga de las pistas lavanda y amarilla.
- En el tema oscuro, los botones principales ya no usan texto blanco sobre el extremo claro del gradiente; ahora usan fondo lavanda sólido y texto negro.
- Se retiró la capa blanca animada de la navegación activa que ocultaba su icono y etiqueta; el fondo y borde del estado activo siguen definidos por CSS.
- Contraste del panel de acceso: el texto secundario estaba en blanco con opacidad `0.55`–`0.72` sobre un gradiente que llegaba a `#8B5CF6`, por debajo de 4.5:1 para texto normal. Se oscureció el último tramo del gradiente y se aumentó ese texto a `0.9`; el cálculo de peor caso incluyendo el resplandor decorativo da aproximadamente **4.92:1**. En la barra lateral, los valores actuales (`0.82` y `0.78`) dan mínimos estimados de **9.27:1** y **8.52:1**, respectivamente; la observación anterior sobre opacidades `0.4`/`0.3` estaba desactualizada.
- La opción ya se denomina “Guía por voz”, consume `prefs.voiceGuide` y solo habla al solicitar una prueba; no sustituye NVDA/JAWS/VoiceOver. No se ha comprobado el audio simultáneo con lectores de pantalla.
- `AppLayout.jsx` tiene región viva y enfoca `#page-heading`, pero cada página monta su propio `AppLayout`; esto puede reiniciar Sidebar/Topbar y producir anuncios/foco en cada montaje. Hay además anuncios directos desde contexto y componentes; no se ha comprobado duplicación con lector real.
- El diálogo de administración ahora enfoca, contiene y devuelve el foco al activador; las notificaciones enfocan su primer control y cierran con Escape devolviendo el foco al botón. Sus elementos activables usan botones nativos. El menú móvil también contiene el foco y devuelve el foco; los tres flujos se probaron con teclado en navegador.
- El contenido de la barra lateral se declara fuera del componente para evitar desmontar/recrear sus controles en cada render. En móvil se verificó ciclo Shift+Tab/Tab, cierre Escape y retorno al botón.
- Las tarjetas de curso son enlaces nativos y la zona de carga es un botón nativo, con su alternativa de selección de archivos activable desde teclado. El slider de video responde a flechas, Page Up/Down y Home/End; los atajos globales se limitan al reproductor para no interferir con esos controles. Estos cambios no sustituyen una prueba de lector de pantalla.
- Las pestañas de lección usan un solo punto de tabulación y permiten recorrer/activar opciones con flechas izquierda/derecha y saltar con Home/End. En navegador, el slider se probó con el video de muestra (10.03 s): ArrowRight avanzó 5 s; ArrowLeft, Home y PageDown retrocedieron; End llegó al final. No se validó con lector de pantalla.
- `Cuestionario.jsx` usa un grupo de radios con foco itinerante (una sola opción en Tab), flechas y teclas Inicio/Fin; A-D ya no interfiere con otros botones, y Enter sigue la activación nativa del control enfocado. Falta validar el flujo con lector de pantalla. El temporizador cambia de color y también conserva el texto de tiempo restante.
- El resultado del cuestionario mueve el foco al encabezado y agrega la notificación desde un efecto, no durante el render.
- `App.jsx` configura `MotionConfig` con `reducedMotion="always"` cuando la preferencia está activa y `"user"` en caso contrario; CSS también elimina transiciones/animaciones ante la preferencia del sistema y la opción de la app. Framer Motion puede conservar animaciones de opacidad, y no se han probado todas las rutas.
- `DocenteContenidos.jsx` exige texto no vacío, pero acepta texto genérico como alternativa de imagen. El estado de requisitos se comunica principalmente mediante color/íconos y no valida subtítulos, transcripción o calidad real del contenido.
- La validación puntual a 320 CSS px encontró y corrigió desbordamiento decorativo en inicio de sesión, un enlace de salto que no enfocaba su destino y desbordamientos en preferencias/paneles al usar texto al 200 %. Inicio de sesión, paneles de los tres roles y perfil de accesibilidad ya se comprobaron en 320 CSS px; paneles y perfil también pasaron esa comprobación con texto al 200 %. Esto no acredita reflow de toda la aplicación, zoom del navegador, objetivos táctiles ni compatibilidad entre navegadores; siguen pendientes.

## Base de datos, RLS y modelo de datos

El esquema de referencia PostgreSQL define: `instituciones`, `usuarios`, `preferencias_accesibilidad`, `cursos`, `inscripciones`, `lecciones`, `progreso_lecciones`, `cuestionarios`, `preguntas`, `opciones`, `intentos_cuestionario` y `notificaciones`.

Faltan del modelo requerido: `suscripciones`, `modulos`, metadatos/recursos de `contenidos` (incluyendo alt y Storage), actividades/entregas/calificaciones/comentarios, preferencias ampliadas de accesibilidad, y atributos adicionales de estudiante/docente sujetos a consentimiento. La tabla `lecciones` guarda `archivo_url`, transcripción y VTT, pero el esquema no modela variantes, audiodescripción, LSP ni requisitos obligatorios antes de publicar. No existe configuración de buckets o políticas de `storage.objects`.

### Riesgos de RLS que requieren prueba prioritaria

1. **Posible recursión de políticas:** `mi_institucion_id()` y `mi_rol()` son funciones SQL invocadoras que consultan `usuarios`. La política `usuarios_select` evalúa `mi_institucion_id()`, y esa consulta vuelve a quedar sujeta a la política. Se debe probar en Supabase y rediseñar los helpers antes de depender de ellos.
2. **Lectura entre instituciones:** las políticas `inscripciones_select`, `progreso_select` e `intentos_select` permiten acceso a cualquier fila cuando el rol es `docente` o `admin`, sin verificar la institución del curso/estudiante. Un rol institucional podría ver registros de otro tenant si las filas son alcanzables.
3. **Escritura de lecciones:** `lecciones_write` permite `FOR ALL` cuando la persona es docente propietaria del curso **o** tiene rol `admin`; la rama admin no limita `institucion_id`. Revisar lectura, inserción, actualización y borrado por separado y limitar cada operación al tenant.
4. **Inscripciones:** `inscripciones_insert` valida que `estudiante_id = auth.uid()`, pero no demuestra que el curso pertenezca a la institución del estudiante ni que esté publicado. `inscripciones_update` también permite todos los docentes/admin sin limitar tenant.
5. **Cobertura incompleta:** `instituciones` tiene RLS habilitado sin políticas explícitas; algunas tablas tienen solo SELECT, no hay reglas de Storage, y faltan políticas de escritura para múltiples casos. La ausencia de políticas deniega accesos, pero puede romper flujos y no sustituye una política completa.
6. **Aplicación de esquema:** las tablas e índices usan `IF NOT EXISTS`, pero `CREATE POLICY` no es idempotente. El esquema base no está organizado como migraciones versionadas; la migración disponible presupone que el esquema ya se aplicó.

Estos hallazgos son estáticos. No deben describirse como una explotación confirmada; se requiere prueba de políticas en una instancia aislada y con al menos dos instituciones.

## Desfases documento ↔ código

- **PostgreSQL vs. MySQL:** el esquema principal usado por Supabase es `database/accesoedu_postgres.sql`. `database/accesoedu.sql` sigue siendo una copia antigua para MySQL/XAMPP, con IDs enteros, credenciales/hash de ejemplo y diferencias de tablas. Debe declararse como legado o retirarse en una fase aprobada; no se tomó como fuente de verdad.
- **Procedimientos `sp_*`:** la solicitud menciona equivalencias para `sp_*`, pero no proporciona nombres ni definiciones en el material disponible. Tampoco se encontraron procedimientos `sp_*` en los SQL del repositorio. La función PostgreSQL `crear_perfil_estudiante()` implementa la creación de perfil por trigger; `mi_institucion_id()` y `mi_rol()` son helpers RLS. El resto de operaciones que sí se ven son consultas Supabase desde JS, no equivalentes directos de procedimientos almacenados. No es posible hacer un mapeo uno a uno hasta recibir la lista del documento original.
- **Modelo de datos:** el código y el esquema actual no cubren suscripciones, módulos, contenidos enriquecidos, entregas o feedback; varios campos de negocio solo existen como datos mock.
- **Datos de ejemplo:** instituciones aparecen tanto en SQL como en `Registro.jsx`; cursos y evaluaciones tienen constantes locales. Los videos de `Leccion.jsx` usan URL externa, no Supabase Storage.
- **Autenticación:** Auth es de Supabase en producción, pero el mock con usuarios y contraseñas en texto claro está declarado en `AuthContext.jsx`. Una búsqueda del bundle generado tras `npm run build` encontró datos de las cuentas demo en `dist/assets/index-*.js`; por tanto, el requisito de aislarlos del bundle de producción no está satisfecho.
- **Perfil:** la consulta de perfil de Auth no incorpora el correo de `auth.users`, aunque `Perfil.jsx` intenta mostrar `user.email`; en cuentas reales ese valor no queda cargado por la ruta observada.
- **Estructura:** no existen servicios/features y cada vista compone su propio `AppLayout`, en vez de compartirlo como layout padre de rutas.
- **Documentación y entrega:** `README.md` conserva la plantilla de React/Vite. No hay documentos de desfases, accesibilidad o despliegue, ni scripts de seed, pruebas o CI.
- **Requisitos inconsistentes:** RNF07 y RNF11 no aparecen definidos en el resumen recibido. RNF14 aparece asociado a respaldos en el apartado de despliegue, aunque no está definido en la lista de RNF.

## Riesgos y prioridades

| Prioridad | Riesgo | Evidencia / razón |
|---|---|---|
| **Crítico** | Aislamiento multi-tenant sin demostrar y políticas con alcance potencialmente transversal | Helpers RLS posiblemente recursivos; varias políticas para roles docentes/admin no filtran institución. Bloquea cualquier despliegue con datos reales. |
| **Alto** | Usuarios/contraseñas mock presentes en el bundle de producción | Confirmado mediante búsqueda de cadenas en el bundle generado. Aunque sean cuentas demo, incumple el aislamiento requerido y expone credenciales de demostración. |
| **Alto** | Funcionalidad principal no está conectada a datos reales | Cursos, lecciones, preguntas, gestión de usuarios y contenidos son constantes o estado local; RF06–RF12 incompletos. |
| **Alto** | Sin validación automatizada de accesibilidad o flujos | No hay tests, axe, Playwright, cobertura de teclado ni evidencia de tecnologías asistivas. |
| **Alto** | Persistencia y errores silenciosos en operaciones | Varias consultas Supabase ignoran `error` o no presentan un estado de fallo al usuario; su resultado no está validado con backend real. |
| **Alto** | Efecto secundario en render al cerrar un cuestionario | La notificación de resultado se agrega durante el render de la pantalla de resultado; en modo demo puede generar actualizaciones repetidas. |
| **Medio** | Riesgo de contraste y reflow | Hay texto de baja opacidad en la navegación y cuadrículas/layouts con anchos o columnas rígidas. La prueba puntual de 320 CSS px y texto al 200 % cubrió login, paneles y perfil, no toda la aplicación ni el zoom del navegador. |
| **Medio** | Anuncios de voz duplicados y estado desincronizado | La guía propia se presenta como lector de pantalla y lee una clave local distinta a la usada por preferencias. |
| **Medio** | Deuda de arquitectura/documentación | Acceso directo a Supabase, layout repetido y README genérico dificultan cambios seguros y despliegue reproducible. |
| **Bajo** | Residuos de plantilla | `src/App.css` contiene selectores de plantilla y existen `react.svg`, `vite.svg` y `hero.png`; se debe confirmar uso antes de eliminar recursos. |

## Validación de Fase 0

Comandos ejecutados sobre el árbol actual, antes de añadir este informe:

- `npm run lint`: termina con código 0, sin errores, con **18 advertencias** (reglas de Fast Refresh, estado en efectos, componentes declarados durante render, variables importadas sin uso y una dependencia de efecto).
- `npm run build`: termina con código 0. Vite 8.3.5 genera `dist/`; el bundle principal reportado es aproximadamente 129 kB sin gzip, más chunks de motion, Supabase y vendor.
- La búsqueda del bundle confirma que cadenas de usuarios demo se incluyen en el JavaScript de producción.

La auditoría es un entregable documental; no se ejecutaron cambios de código ni migraciones. Las prioridades inmediatas para las fases siguientes son: diseñar y probar RLS tenant-safe, retirar mock credentials del build de producción, conectar el flujo de cursos/contenidos/progreso, y establecer validación de accesibilidad automatizada y manual.
