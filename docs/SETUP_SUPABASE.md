# Configuración manual de Supabase

## Panel de Supabase

1. Crea el proyecto y copia **Project URL** y una clave pública (anon legacy o publishable `sb_publishable_...`) a `.env`.
2. No uses `sb_secret_...`, `service_role` ni ninguna clave secreta en variables `VITE_*`.
3. Ejecuta las migraciones en el SQL Editor, en orden:
   `0001_core_tenant_schema.sql`, `0002_content_activity_schema.sql`, `0003_rls_storage.sql`,
   `0004_sp_functions.sql`, `0005_sp_functions_rest.sql`, y después `seed.sql` solo en entornos de prueba.
4. Configura **Auth → URL Configuration**:
   - Site URL: `http://localhost:5173`
   - Redirect URLs: `http://localhost:5173/**` y la URL de producción de Vercel seguida de `/**`.
5. Configura SMTP propio en **Auth → SMTP Settings** para confirmación e invitación.
6. Crea manualmente el primer administrador en Auth y su fila en `usuarios`, o úsalo únicamente para invocar la Edge Function `crear-usuario` desde el panel.
7. Despliega una Edge Function `crear-usuario`. La función debe leer `SUPABASE_SECRET_KEYS` con clave `default` y usar `SUPABASE_SERVICE_ROLE_KEY` como respaldo.
8. Configura los buckets `contenidos` y `audios-feedback` como privados; las políticas de Storage están en la migración RLS.

El registro público usa `sp_registrar_institucion` para crear institución, suscripción y debe tener implementada la creación Auth del administrador en la Edge Function o un proceso posterior seguro.
