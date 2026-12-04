-- Extend course creation with catalog metadata while keeping optional fields.
DO $migration$
BEGIN
  IF to_regclass('public.periodos') IS NULL THEN
    RAISE EXCEPTION
      'Run 20261203_academic_model.sql before 20261203_course_creation_fields.sql.';
  END IF;
END;
$migration$;

DROP FUNCTION IF EXISTS public.sp_crear_curso(TEXT, TEXT, UUID);

CREATE OR REPLACE FUNCTION public.sp_crear_curso(
  p_titulo TEXT,
  p_descripcion TEXT DEFAULT NULL,
  p_periodo UUID DEFAULT NULL,
  p_categoria TEXT DEFAULT NULL,
  p_duracion TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_inst UUID;
  v_id UUID;
BEGIN
  IF public.mi_rol() <> 'admin' THEN
    RAISE EXCEPTION 'Solo un administrador puede crear cursos.';
  END IF;
  IF NULLIF(BTRIM(p_titulo), '') IS NULL THEN
    RAISE EXCEPTION 'El titulo es obligatorio.';
  END IF;
  IF CHAR_LENGTH(BTRIM(COALESCE(p_categoria, ''))) > 80 THEN
    RAISE EXCEPTION 'La categoria no puede superar 80 caracteres.';
  END IF;
  IF CHAR_LENGTH(BTRIM(COALESCE(p_duracion, ''))) > 30 THEN
    RAISE EXCEPTION 'La duracion no puede superar 30 caracteres.';
  END IF;

  v_inst := public.mi_institucion_id();
  IF p_periodo IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.periodos p
    WHERE p.id = p_periodo AND p.institucion_id = v_inst
  ) THEN
    RAISE EXCEPTION 'El periodo no pertenece a la institucion.';
  END IF;

  INSERT INTO public.cursos(
    institucion_id, docente_id, titulo, descripcion, periodo_id, categoria, duracion_texto
  )
  VALUES (
    v_inst,
    NULL,
    BTRIM(p_titulo),
    NULLIF(BTRIM(COALESCE(p_descripcion, '')), ''),
    p_periodo,
    NULLIF(BTRIM(COALESCE(p_categoria, '')), ''),
    NULLIF(BTRIM(COALESCE(p_duracion, '')), '')
  )
  RETURNING id INTO v_id;

  INSERT INTO public.auditoria(usuario, accion, entidad, entidad_id)
  VALUES (auth.uid(), 'crear_curso', 'curso', v_id);

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.sp_crear_curso(TEXT, TEXT, UUID, TEXT, TEXT)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sp_crear_curso(TEXT, TEXT, UUID, TEXT, TEXT)
TO authenticated;

NOTIFY pgrst, 'reload schema';
