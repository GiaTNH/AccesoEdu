# PROGRESS

## Fases H–K (encargo 2026-12-03)
- Fase H en curso: tokens visuales accesibles, paneles por rol, splash y cierre accesible de la paleta de comandos; faltan revisión visual completa y pruebas de accesibilidad específicas para declarar la fase completa.
- Fases I–K pendientes de ejecución.
- Base verificada al iniciar: 50 pruebas, build correcto, lint con advertencias; no se verificó Supabase remoto ni la experiencia con lectores reales.

Fase actual: base de datos y aprovisionamiento revisados; Fases 3–6 requieren implementación funcional y validación real

## Hecho
- Migradas rutas a carga diferida y un único AppLayout con Outlet.
- Retirado el bloque de credenciales demo de Login y los datos iniciales mock de progreso/notificaciones.
- Añadidos patrones Adapter, Chain of Responsibility, Prototype, Singleton/EventBus y documentación Mermaid.
- Añadidas Vitest, Testing Library, Playwright y axe-core.
- Añadida documentación README, arquitectura, patrones, accesibilidad y operación.
- Creadas migraciones para esquema, compatibilidad legacy, aprovisionamiento por invitación, RLS, Storage y funciones `sp_*`.
- Creados seed de dos instituciones y test SQL de catálogo RLS.
- El backend real se habilita en desarrollo si hay variables públicas válidas.
- Eliminado el cliente mock embebido y las credenciales mock del contexto de autenticación.
- Actualizado `.env.example` para anon legacy o publishable.
- Añadidos setup, operación y desfases.
- Implementadas Edge Functions de registro institucional e invitación de usuarios; el secreto solo se usa en servidor.
- Añadido trigger que crea el perfil solo a partir de una provisión pendiente creada por el servidor.
- Descompuestas las políticas RLS por operación y acotadas por institución/curso.

## Pendiente
- Confirmar qué migraciones, si alguna, ya se ejecutaron en el proyecto Supabase del usuario antes de dar instrucciones de actualización.
- Ejecutar migraciones en Supabase y probar el flujo de invitación, SMTP y recuperación/configuración de contraseña.
- Desplegar las Edge Functions y configurar su secreto en Supabase.
- Ejecutar pruebas de aislamiento RLS reales con usuarios de dos instituciones; el test local solo comprueba catálogo/políticas.
- Completar los flujos funcionales de RF y las Fases 3–6 del alcance original.

## Fase A — Estado
- Añadida migración `20261203_academic_model.sql`: periodos, asignaciones múltiples, inscripciones con estado, escalas de calificación, materiales YouTube/enlace, anuncios, eventos, auditoría y funciones transaccionales académicas.
- Pendiente ejecutar la migración en Supabase y completar las pruebas RLS reales con usuarios de dos instituciones.

## Fase B — Estado
- Añadida capa Facade por cursos, matrículas, contenidos, actividades, calificaciones, notificaciones y reportes.
- Añadido hook reutilizable de carga con estados accesibles de carga, vacío y error.
- Progreso sustituido por lectura y escritura en `progreso_lecciones` e `inscripciones`.
- Eliminados `COURSES`, `DEMO`, cifras administrativas manuales y nombres académicos simulados de las páginas.
- Dashboard, Mis cursos, Lección y Cuestionario consultan datos reales o muestran estados útiles cuando no existen datos.

## Fase C — Estado parcial
- Añadidas rutas y pantallas de tareas, calificaciones, calendario, notificaciones y ayuda.
- Añadido menú distinto por rol con iconos propios.
- El administrador dispone de creación inicial de cursos en Mis cursos mediante `sp_crear_curso`.
- El docente dispone de validación y vista previa de enlaces de YouTube con `youtube-nocookie.com`.
- Faltan completar asistentes CSV, carga Storage, libro completo y flujos docentes/administrativos avanzados; continúan documentados para siguientes iteraciones.

## Fase D — Estado
- Menús por rol ampliados con etiquetas e iconos distintos.
- Añadida paleta de comandos accesible con Ctrl+K / Cmd+K.
- Añadido buscador superior que abre acciones disponibles según el rol.
- Cambios de ruta anuncian el título y mantienen el foco en el encabezado.

## Fase E — Estado
- Añadidos perfiles rápidos de baja visión, ceguera/lector de pantalla y dislexia.
- El perfil de ceguera desactiva voz propia, simplifica animaciones y desactiva reproducción automática.
- Añadido guion manual `PRUEBAS_LECTOR_PANTALLA.md` para NVDA, VoiceOver y TalkBack.

## Fase F — Estado
- Añadida pantalla de carga inicial con duración cercana a 2.2 segundos, botón Saltar y omisión por sesión.
- La carga se omite con `prefers-reduced-motion`.
- Login conserva diseño dividido, enlaces visibles y control de mostrar/ocultar contraseña.
- Eliminadas cifras demostrativas visibles del formulario de acceso.

## Verificado
- `npm test`: 64 pruebas pasan.
- `npm run build`: pasa.
- `npm run lint`: termina con advertencias existentes de React; sin errores.
- No se ha conectado al proyecto Supabase ni se ha ejecutado SQL remoto.
- No se abrió `.env`.

## Pendiente de prueba manual
- Aislamiento real con dos tenants, SMTP, redirects de Auth e invitación del primer administrador.
- La sintaxis/semántica PostgreSQL debe validarse en una instancia Supabase de prueba antes de usar producción.

## Fase G — Estado
- 15 pruebas unitarias/contrato pasan.
- 5 pruebas Playwright con axe pasan.
- Build de producción y preview pasan.
- Docker no está disponible; las pruebas RLS reales en Supabase quedan pendientes de ejecución manual.
- Quedan pendientes lectores de pantalla reales, SMTP, despliegue de Edge Functions y migraciones remotas.

## Fase H — En curso
- Dashboard rediseñado por rol: indicadores conectados a datos reales, próximas actividades/entregas y cursos en preparación, con estados de carga y error.
- Añadidos tokens de superficies, acentos por rol y paletas de alto contraste/oscuro; el dashboard adapta el movimiento a la preferencia de accesibilidad.
- El splash mantiene su omisión por sesión y por `prefers-reduced-motion`; la animación se limita a opacidad y evita filtros costosos.
- La paleta de comandos cancela el foco pendiente al cerrarse y devuelve el foco al elemento que la abrió.
- Añadida prueba del dashboard de estudiante y corregida la regresión de foco al cerrar la paleta.
- Validación standalone: build correcto, 51/51 pruebas y ruta inicial HTTP 200 (`.tsupgrader/runtime-validation/standalone-result.json`).
- `npm run lint` mantiene 11 advertencias en componentes/contextos existentes; no hay advertencia nueva en el dashboard.
- No se ha completado una revisión visual de todas las pantallas ni una prueba axe específica del dashboard; no se declara H completa.

## Actualización 2026-12-03
- Fase H: dashboard por rol, tokens visuales, splash y navegación accesible implementados; revisión visual humana y Lighthouse remoto permanecen pendientes.
- Fase I: entregas con archivo, constructor de cuestionarios, reportes CSV/imprimir-PDF y suscripción conectados a servicios; importación masiva, consentimiento completo y foro quedan parciales.
- Fase J: agregado el Asistente de voz de AccesoEdu con singleton, cola por frases, estrategias de lectura, descripción de foco, atajos, voces locales/en línea y preferencia por dispositivo. La interfaz conserva funcionamiento con teclado.
- Corrección aplicada: la activación desde un clic o teclado configura el servicio inmediatamente y permite el habla dentro del gesto permitido por el navegador.
- Fase K: 64 pruebas unitarias/contrato pasan, build pasa y `npm run lint` termina sin advertencias.
- Pendiente obligatorio externo: ejecutar migraciones remotas, desplegar Edge Functions, SMTP, RLS real con dos instituciones y prueba humana con NVDA/VoiceOver/TalkBack.
