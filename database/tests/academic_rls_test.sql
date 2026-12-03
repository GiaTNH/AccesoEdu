-- Real role isolation scenario for hosted Supabase.
-- Run with psql as postgres after provisioning two auth users and profiles.
-- The script rolls back all fixtures.

BEGIN;

INSERT INTO auth.users(id, aud, role, email)
VALUES
  ('51000000-0000-0000-0000-000000000001','authenticated','authenticated','admin-a@example.test'),
  ('51000000-0000-0000-0000-000000000002','authenticated','authenticated','docente-a@example.test'),
  ('51000000-0000-0000-0000-000000000003','authenticated','authenticated','estudiante-a@example.test'),
  ('51000000-0000-0000-0000-000000000004','authenticated','authenticated','estudiante-b@example.test'),
  ('52000000-0000-0000-0000-000000000001','authenticated','authenticated','admin-b@example.test'),
  ('52000000-0000-0000-0000-000000000002','authenticated','authenticated','docente-b@example.test'),
  ('52000000-0000-0000-0000-000000000003','authenticated','authenticated','estudiante-b2@example.test')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.instituciones(id,nombre,slug,plan,max_usuarios)
VALUES
  ('61000000-0000-0000-0000-000000000001','Prueba A','prueba-a','enterprise',150),
  ('62000000-0000-0000-0000-000000000001','Prueba B','prueba-b','profesional',50)
ON CONFLICT (id) DO UPDATE SET nombre=EXCLUDED.nombre;

INSERT INTO public.usuarios(id,institucion_id,nombre,rol,activo) VALUES
  ('51000000-0000-0000-0000-000000000001','61000000-0000-0000-0000-000000000001','Directora A','admin',TRUE),
  ('51000000-0000-0000-0000-000000000002','61000000-0000-0000-0000-000000000001','Docente A','docente',TRUE),
  ('51000000-0000-0000-0000-000000000003','61000000-0000-0000-0000-000000000001','Estudiante A','estudiante',TRUE),
  ('51000000-0000-0000-0000-000000000004','61000000-0000-0000-0000-000000000001','Estudiante A2','estudiante',TRUE),
  ('52000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001','Director B','admin',TRUE),
  ('52000000-0000-0000-0000-000000000002','62000000-0000-0000-0000-000000000001','Docente B','docente',TRUE),
  ('52000000-0000-0000-0000-000000000003','62000000-0000-0000-0000-000000000001','Estudiante B','estudiante',TRUE)
ON CONFLICT (id) DO UPDATE SET institucion_id=EXCLUDED.institucion_id,rol=EXCLUDED.rol;

INSERT INTO public.cursos(id,institucion_id,docente_id,titulo,descripcion,estado,publicado)
VALUES
  ('71000000-0000-0000-0000-000000000001','61000000-0000-0000-0000-000000000001','51000000-0000-0000-0000-000000000002','Curso A1','Prueba', 'publicado',TRUE),
  ('71000000-0000-0000-0000-000000000002','61000000-0000-0000-0000-000000000001','51000000-0000-0000-0000-000000000002','Curso A2','Prueba', 'publicado',TRUE),
  ('72000000-0000-0000-0000-000000000001','62000000-0000-0000-0000-000000000001','52000000-0000-0000-0000-000000000002','Curso B1','Prueba', 'publicado',TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.curso_docentes(curso_id,docente_id,rol,asignado_por)
VALUES
  ('71000000-0000-0000-0000-000000000001','51000000-0000-0000-0000-000000000002','titular','51000000-0000-0000-0000-000000000001'),
  ('71000000-0000-0000-0000-000000000002','51000000-0000-0000-0000-000000000002','titular','51000000-0000-0000-0000-000000000001'),
  ('72000000-0000-0000-0000-000000000001','52000000-0000-0000-0000-000000000002','titular','52000000-0000-0000-0000-000000000001')
ON CONFLICT (curso_id,docente_id) DO NOTHING;

INSERT INTO public.inscripciones(estudiante_id,curso_id,estado)
VALUES
  ('51000000-0000-0000-0000-000000000003','71000000-0000-0000-0000-000000000001','activa'),
  ('51000000-0000-0000-0000-000000000004','71000000-0000-0000-0000-000000000002','activa'),
  ('52000000-0000-0000-0000-000000000003','72000000-0000-0000-0000-000000000001','activa')
ON CONFLICT (estudiante_id,curso_id) DO UPDATE SET estado='activa';

SET LOCAL ROLE authenticated;

-- Student A sees only its active course, and never student B or tenant B.
SELECT set_config('request.jwt.claim.sub','51000000-0000-0000-0000-000000000003',true);
DO $$
BEGIN
  IF (SELECT count(*) FROM public.cursos) <> 1 THEN
    RAISE EXCEPTION 'Student isolation failed: got % courses', (SELECT count(*) FROM public.cursos);
  END IF;
END;
$$;

-- Assigned teacher sees only assigned courses in its own institution.
SELECT set_config('request.jwt.claim.sub','51000000-0000-0000-0000-000000000002',true);
DO $$
BEGIN
  IF (SELECT count(*) FROM public.cursos) <> 2 THEN
    RAISE EXCEPTION 'Teacher isolation failed.';
  END IF;
END;
$$;

-- Admin sees only the courses of institution A.
SELECT set_config('request.jwt.claim.sub','51000000-0000-0000-0000-000000000001',true);
DO $$
BEGIN
  IF (SELECT count(*) FROM public.cursos) <> 2 THEN
    RAISE EXCEPTION 'Admin tenant isolation failed.';
  END IF;
END;
$$;

ROLLBACK;
