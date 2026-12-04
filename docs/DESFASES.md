# Desfases documentados

## PostgreSQL/Supabase frente al informe académico

El informe plantea SQL Server/MySQL y procedimientos `sp_*`. Se conserva Supabase/PostgreSQL porque el proyecto ya usa Auth, PostgreSQL con RLS, Storage y Realtime. Los procedimientos se implementan como funciones PostgreSQL invocadas mediante `supabase.rpc`.

Las funciones son transaccionales, usan `SECURITY DEFINER` con `search_path = ''` y validan rol e institución.

## Sistema legado

`database/accesoedu.sql` es un esquema MySQL/XAMPP heredado y no es fuente de verdad. Mantenerlo como referencia de migración puede confundir; debe marcarse explícitamente como legado y no ejecutarse en Supabase.

## Modelo académico por rol

El administrador, no el docente, crea y administra los cursos del catálogo de su institución. Los docentes reciben asignaciones de uno o varios cursos mediante `curso_docentes`; los estudiantes ven únicamente cursos publicados en los que tienen una inscripción activa.

## Funcionalidades pendientes o externas

- Reportes y suscripción tienen interfaz; los datos reales dependen de migraciones y RLS desplegados.
- CSV e impresión/PDF están disponibles; PDF accesible generado automáticamente requiere validación adicional.
- La voz depende de voces instaladas y puede usar voces remotas según el navegador.
- La demostración y las pruebas con lectores reales siguen siendo una prueba humana.
