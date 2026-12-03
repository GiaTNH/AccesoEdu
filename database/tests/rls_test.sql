-- Local catalog assertions for a database after the documented migrations.
-- This does not seed users or connect to a hosted Supabase project.
DO $$
DECLARE
  table_name TEXT;
  target_tables TEXT[] := ARRAY[
    'instituciones','suscripciones','usuarios','preferencias_accesibilidad',
    'cursos','modulos','lecciones','contenidos','inscripciones',
    'progreso_lecciones','cuestionarios','preguntas','opciones',
    'tiempos_extra','actividades','entregas','comentarios','notificaciones',
    'reportes_soporte','consentimientos','intentos_cuestionario',
    'periodos','curso_docentes','escalas_calificacion','materiales',
    'anuncios','eventos','auditoria'
  ];
  anon_oid OID;
BEGIN
  SELECT oid INTO anon_oid FROM pg_roles WHERE rolname = 'anon';

  FOREACH table_name IN ARRAY target_tables LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = table_name AND c.relrowsecurity
    ) THEN
      RAISE EXCEPTION 'RLS is not enabled for public.%', table_name;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies p
      WHERE p.schemaname = 'public' AND p.tablename = table_name
        AND 'authenticated' = ANY (p.roles)
    ) THEN
      RAISE EXCEPTION 'No authenticated policy exists for public.%', table_name;
    END IF;
    IF EXISTS (
      SELECT 1 FROM pg_policies p
      WHERE p.schemaname = 'public' AND p.tablename = table_name
        AND ('public' = ANY (p.roles) OR 'anon' = ANY (p.roles))
    ) THEN
      RAISE EXCEPTION 'An unauthenticated policy exists for public.%', table_name;
    END IF;
  END LOOP;

  IF anon_oid IS NULL THEN
    RAISE EXCEPTION 'Expected Supabase anon role is missing.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies p
    WHERE p.schemaname = 'storage' AND p.tablename = 'objects'
      AND p.policyname IN (
        'contenidos_storage_select','contenidos_storage_insert',
        'contenidos_storage_update','contenidos_storage_delete',
        'audios_storage_select','audios_storage_insert',
        'audios_storage_update','audios_storage_delete'
      )
      AND ('public' = ANY (p.roles) OR 'anon' = ANY (p.roles))
  ) THEN
    RAISE EXCEPTION 'An unauthenticated Storage policy exists.';
  END IF;

  IF (
    SELECT count(DISTINCT p.proname)
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'sp_crear_curso','sp_asignar_docente','sp_matricular',
        'sp_retirar_estudiante','sp_publicar_curso','sp_calcular_promedio'
      )
  ) <> 6 THEN
    RAISE EXCEPTION 'Missing one or more academic RPC functions.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.contenidos'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%youtube%'
  ) THEN
    RAISE EXCEPTION 'contenidos does not allow YouTube or enlace.';
  END IF;
END;
$$;
