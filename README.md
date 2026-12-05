# AccesoEdu

Plataforma React educativa accesible con Supabase.

## Desarrollo

```sh
npm install
cp .env.example .env
npm run dev
```

Rellena `.env` únicamente con la URL y una clave pública de Supabase. Nunca uses una clave secreta o `service_role` en `VITE_*`.

## Build y pruebas

```sh
npm run build
npm run lint
npm test
npx playwright install
npm run test:e2e
```

## Transcripción de videos

Los videos subidos pueden transcribirse desde el navegador del docente. La primera vez se descarga el modelo Whisper Tiny desde Hugging Face; el audio se procesa localmente y no se envía a ese servicio. El navegador necesita conexión para descargar el modelo y los archivos WebAssembly. El docente puede corregir el texto y los subtítulos antes de publicar; ambos se guardan en el almacenamiento privado de Supabase. Para YouTube, la transcripción se pega manualmente si el video ofrece “Mostrar transcripción”.

## Base de datos

Ejecuta las migraciones en el SQL Editor de Supabase en orden:

1. `database/migrations/0001_core_tenant_schema.sql`
2. `database/migrations/0002_content_activity_schema.sql`
3. `database/migrations/0002a_legacy_schema_compatibility.sql`
4. `database/migrations/0002b_pending_auth_provisioning.sql`
5. `database/migrations/0003_rls_storage.sql`
6. `database/migrations/0004_sp_functions.sql`
7. `database/migrations/0005_sp_functions_rest.sql`
8. `database/migrations/20261202_accessibility_preferences.sql`
9. `database/migrations/20261203_academic_model.sql`
10. `database/migrations/20261203_profile_avatars.sql`
11. `database/migrations/20261203_course_creation_fields.sql`
12. `database/migrations/20261203_academic_workflows.sql`
13. `database/migrations/20261203_submission_storage.sql`
14. `database/migrations/20261204_grade_attribution.sql`
15. `database/migrations/20261205_delivery_user_relationships.sql`
16. `database/migrations/20261206_activity_attachments.sql`
17. `database/migrations/20261207_lecciones_rls_correlation.sql`
18. `database/migrations/20261208_initial_accessibility_profiles.sql`
19. `database/migrations/20261209_service_role_accessibility_permissions.sql`
20. `database/migrations/20261210_quiz_single_attempt.sql`

`database/seed.sql` solo corresponde a entornos de prueba; después de todas las migraciones, agrega contenido académico y eventos de demostración sin crear usuarios ni matrículas ficticias. Consulta `docs/SETUP_SUPABASE.md`.
No ejecutes `20261126_student_signup_profile_trigger.sql`: fue sustituida por `0002b_pending_auth_provisioning.sql`.
Las funciones `registrar-institucion` y `crear-usuario` son Supabase Edge Functions; sus credenciales se mantienen en el entorno server-side, nunca en el navegador.

## Despliegue

Despliega en Vercel con las variables públicas `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Configura redirects de Auth y el proyecto Supabase según `docs/SETUP_SUPABASE.md`.
