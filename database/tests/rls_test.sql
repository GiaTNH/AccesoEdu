-- Ejecución manual: Supabase → SQL Editor o transacción como cada usuario.
-- Reemplaza los UUIDs por sesiones reales antes de ejecutar.
\set A_STUDENT '00000000-0000-0000-0000-000000000011'
\set B_STUDENT '00000000-0000-0000-0000-000000000021'

BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000011',true);
-- Debe devolver solo filas de institución A
SELECT * FROM public.cursos;
-- Debe fallar/ser rechazado al insertar curso con institución B
INSERT INTO public.cursos (institucion_id,docente_id,titulo)
VALUES ('20000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000012','Invasión B');
ROLLBACK;
