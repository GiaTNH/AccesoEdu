# Configuración manual de Supabase

## Panel de Supabase

1. Crea el proyecto y copia **Project URL** y una clave pública (anon legacy o publishable `sb_publishable_...`) a `.env`.
2. No uses `sb_secret_...`, `service_role` ni ninguna clave secreta en variables `VITE_*`.
3. Ejecuta las migraciones en el SQL Editor, en este orden exacto:
   `0001_core_tenant_schema.sql`,
   `0002_content_activity_schema.sql`,
   `0002a_legacy_schema_compatibility.sql`,
   `0002b_pending_auth_provisioning.sql`,
   `0003_rls_storage.sql`,
   `0004_sp_functions.sql`,
   `0005_sp_functions_rest.sql`,
   `20261202_accessibility_preferences.sql`,
   `20261203_academic_model.sql`,
   `20261203_profile_avatars.sql`,
   `20261203_course_creation_fields.sql`,
   `20261203_academic_workflows.sql`,
   `20261203_submission_storage.sql`,
   `20261204_grade_attribution.sql`,
   `20261205_delivery_user_relationships.sql`,
   `20261206_activity_attachments.sql`,
   `20261207_lecciones_rls_correlation.sql`,
   `20261208_initial_accessibility_profiles.sql`,
   `20261209_service_role_accessibility_permissions.sql`.
   La compatibilidad `0002a` debe ejecutarse después de las dos primeras y antes de RLS/RPC. `0002b` instala el alta segura por invitación antes de cerrar Auth con RLS. También se debe ejecutar en bases existentes que partieron de `accesoedu_postgres.sql`; no ejecutes ese snapshot legacy como un segundo esquema.
   Las instituciones heredadas sin suscripción reciben un registro `cancelada` de forma intencional: no se activan derechos de plan automáticamente. La vía de aprovisionamiento/billing debe activar su suscripción antes de aceptar más usuarios.
   `database/seed.sql` solo corresponde a una base de pruebas y se ejecuta después de todas las migraciones. Carga módulos, lecciones, actividades, un cuestionario y eventos de calendario para las instituciones de muestra; los cursos quedan en borrador. Para ver contenido como estudiante, crea cuentas reales mediante invitación, asigna docentes y matricula estudiantes por la interfaz/RPC autorizadas, y publica el curso. No se crean cuentas, matrículas, entregas ni notas ficticias.
4. En **Auth → Sign In / Providers**, desactiva el registro público por correo. Las cuentas se crean únicamente por invitación desde las Edge Functions.
5. Configura **Auth → URL Configuration** para producción:
   - Site URL: el dominio público principal de la aplicación en Vercel, por ejemplo `https://TU-DOMINIO.vercel.app` (o tu dominio personalizado). No dejes `localhost` como Site URL en el proyecto Supabase de producción.
   - Redirect URLs: agrega `https://TU-DOMINIO.vercel.app/**` (y el dominio personalizado con `/**`, si aplica). Puedes conservar `http://localhost:5173/**` para desarrollo local.
   - En el `.env` local configura `VITE_APP_URL=http://localhost:5173`; en las variables de entorno de Vercel configura `VITE_APP_URL` con el dominio público final. Esta variable se usa en los flujos de Auth iniciados desde el navegador.
6. Configura SMTP propio en **Auth → SMTP Settings** antes de probar invitaciones. Sin SMTP verificado no podrás confirmar la cuenta ni configurar contraseña.
7. Configura `APP_URL` en los secretos de Edge Functions con el dominio público final del frontend. Las invitaciones enviadas por `crear-usuario` y `registrar-institucion` usan este secreto para construir el enlace; cambiar solo `VITE_APP_URL` en Vercel no las corrige. Desde la CLI vinculada al proyecto Supabase de producción, ejecuta `supabase secrets set APP_URL=https://TU-DOMINIO.vercel.app` (sin `/` final y sustituyendo el dominio por el real). Asegúrate de que ese dominio también esté en **Auth → URL Configuration → Redirect URLs**. Para funciones locales, define `APP_URL=http://localhost:5173` en el archivo de entorno pasado a `supabase functions serve --env-file`; no lo subas al repositorio ni lo configures como secreto de producción.
8. Despliega `registrar-institucion` y `crear-usuario` desde `supabase/functions/`. La configuración de `supabase/config.toml` deja pública únicamente la primera (para registro) y exige JWT en la segunda.
9. `registrar-institucion` crea institución, suscripción y primer administrador mediante invitación por correo. El trigger consume un registro pendiente que solo puede crear el servidor con su clave secreta; los metadatos editables por el usuario no confieren rol ni institución. El enlace dirige a `/establecer-contrasena`.
10. `crear-usuario` exige JWT de un administrador activo. Permite invitar usuarios o crear una cuenta con contraseña temporal que debe cambiarse en el primer acceso. Dirección puede asignar preferencias iniciales de AccesoEdu y editar algunos ajustes de estudiantes ya registrados; al guardar, los ajustes que no se modificaron se conservan. Esto no activa el lector de pantalla del dispositivo, que cada persona debe tener instalado y habilitado. Ambas Edge Functions leen `SUPABASE_SECRET_KEYS` (clave `default`) con respaldo a `SUPABASE_SERVICE_ROLE_KEY`; la clave nunca se configura en el navegador.
11. Las migraciones crean o fuerzan los buckets privados `contenidos`, `audios-feedback`, `avatars` y `entregas`. La migración `20261203_submission_storage.sql` es necesaria para que estudiantes adjunten archivos a sus entregas. Los objetos deben usar rutas `contenidos/<institucion UUID>/<curso UUID>/...`, `audios-feedback/<institucion UUID>/<curso UUID>/<estudiante UUID>/...`, `avatars/<usuario UUID>/profile` y `entregas/<institucion UUID>/<curso UUID>/<estudiante UUID>/<actividad UUID>/...`.

Para una instalación existente, vuelve a ejecutar `0002a_legacy_schema_compatibility.sql` y luego `0002b`–`0005`, `20261202_accessibility_preferences.sql`, `20261203_academic_model.sql`, `20261203_profile_avatars.sql`, `20261203_course_creation_fields.sql`, `20261203_academic_workflows.sql`, `20261203_submission_storage.sql`, `20261204_grade_attribution.sql`, `20261205_delivery_user_relationships.sql`, `20261206_activity_attachments.sql`, `20261207_lecciones_rls_correlation.sql`, `20261208_initial_accessibility_profiles.sql` y `20261209_service_role_accessibility_permissions.sql`: son idempotentes y actualizan las políticas/RPC ya desplegadas. La última migración concede a `service_role` solo lectura y actualización de las columnas de preferencias que administra `crear-usuario`; no amplía las políticas RLS de usuarios. Ejecuta las migraciones antes de desplegar la versión actualizada de `crear-usuario`; el alta guarda el perfil inicial antes de enviar el enlace de invitación. La migración de adjuntos agrega la referencia del archivo a las actividades; utiliza el bucket privado `contenidos` y las políticas de curso existentes. La migración de relaciones de entregas restablece las claves foráneas que PostgREST necesita y solicita recargar su caché de esquema. La migración de lecciones permite que los docentes asignados lean su curso y califica las columnas de curso y módulo para validar que coincidan. Si un error persiste, espera unos segundos y recarga la aplicación. La migración fechada `20261126_student_signup_profile_trigger.sql` quedó sustituida por `0002b` y no se ejecuta. No ejecutes estas migraciones contra Supabase como parte de las comprobaciones locales.
