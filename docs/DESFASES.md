# Desfases documentados

## PostgreSQL/Supabase frente al informe académico

El informe plantea SQL Server/MySQL y procedimientos `sp_*`. Se conserva Supabase/PostgreSQL porque el proyecto ya usa Auth, PostgreSQL con RLS, Storage y Realtime. Los procedimientos se implementan como funciones PostgreSQL invocadas mediante `supabase.rpc`.

Las funciones son transaccionales, usan `SECURITY DEFINER` con `search_path = ''` y validan rol e institución.

## Sistema legado

`database/accesoedu.sql` es un esquema MySQL/XAMPP heredado y no es fuente de verdad. Mantenerlo como referencia de migración puede confundir; debe marcarse explícitamente como legado y no ejecutarse en Supabase.
