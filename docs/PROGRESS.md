# PROGRESS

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
- `npm test`: 7 pruebas pasan.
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
