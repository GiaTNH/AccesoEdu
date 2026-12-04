-- Data needed by course activities and institution calendar management.
DO $migration$
BEGIN
  IF to_regclass('public.actividades') IS NULL OR to_regclass('public.eventos') IS NULL THEN
    RAISE EXCEPTION
      'Run the core academic migrations before 20261203_academic_workflows.sql.';
  END IF;
END;
$migration$;

ALTER TABLE public.actividades
  ADD COLUMN IF NOT EXISTS tipo VARCHAR(20) NOT NULL DEFAULT 'tarea';

ALTER TABLE public.actividades
  DROP CONSTRAINT IF EXISTS actividades_tipo_check;

ALTER TABLE public.actividades
  ADD CONSTRAINT actividades_tipo_check
  CHECK (tipo IN ('tarea', 'evaluacion'));

ALTER TABLE public.cuestionarios
  ADD COLUMN IF NOT EXISTS nota_minima_pct SMALLINT NOT NULL DEFAULT 50;

ALTER TABLE public.cuestionarios
  DROP CONSTRAINT IF EXISTS cuestionarios_nota_minima_pct_check;

ALTER TABLE public.cuestionarios
  ADD CONSTRAINT cuestionarios_nota_minima_pct_check
  CHECK (nota_minima_pct BETWEEN 0 AND 100);

CREATE OR REPLACE FUNCTION public.sp_registrar_intento_cuestionario(
  p_cuestionario UUID,
  p_respuestas JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_curso UUID;
  v_total INT;
  v_correctas INT;
  v_puntaje INT;
  v_minimo INT;
  v_intento UUID;
  v_aprobado BOOLEAN;
BEGIN
  IF public.mi_rol() IS DISTINCT FROM 'estudiante'
     OR p_respuestas IS NULL
     OR jsonb_typeof(p_respuestas) <> 'object' THEN
    RAISE EXCEPTION 'No se pudo registrar la evaluación.';
  END IF;

  SELECT q.curso_id, q.nota_minima_pct
  INTO v_curso, v_minimo
  FROM public.cuestionarios q
  JOIN public.cursos c ON c.id = q.curso_id
  WHERE q.id = p_cuestionario
    AND c.institucion_id = public.mi_institucion_id()
    AND c.estado = 'publicado';
  IF NOT FOUND OR NOT public.puede_ver_curso(v_curso) THEN
    RAISE EXCEPTION 'No tienes acceso a esta evaluación.';
  END IF;

  SELECT COUNT(*),
         COUNT(*) FILTER (WHERE EXISTS (
           SELECT 1
           FROM public.opciones o
           WHERE o.pregunta_id = p.id
             AND o.letra = p_respuestas ->> p.id::TEXT
             AND o.es_correcta = TRUE
         ))
  INTO v_total, v_correctas
  FROM public.preguntas p
  WHERE p.cuestionario_id = p_cuestionario;

  IF v_total = 0 THEN
    RAISE EXCEPTION 'La evaluación todavía no tiene preguntas.';
  END IF;

  v_puntaje := ROUND(v_correctas * 100.0 / v_total)::INT;
  v_aprobado := v_puntaje >= v_minimo;

  INSERT INTO public.intentos_cuestionario(
    estudiante_id, cuestionario_id, puntaje_pct, aprobado, respuestas
  )
  VALUES(auth.uid(), p_cuestionario, v_puntaje, v_aprobado, p_respuestas)
  RETURNING id INTO v_intento;

  RETURN jsonb_build_object(
    'intento_id', v_intento,
    'puntaje_pct', v_puntaje,
    'aprobado', v_aprobado,
    'nota_minima_pct', v_minimo
  );
END;
$$;

REVOKE ALL ON FUNCTION public.sp_registrar_intento_cuestionario(UUID, JSONB)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sp_registrar_intento_cuestionario(UUID, JSONB)
TO authenticated;
REVOKE INSERT ON public.intentos_cuestionario FROM authenticated;
REVOKE INSERT (estudiante_id, cuestionario_id, respuestas)
ON public.intentos_cuestionario FROM authenticated;

CREATE OR REPLACE FUNCTION public.sp_registrar_entrega(
  p_actividad UUID,
  p_respuestas JSONB,
  p_archivo TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id UUID;
BEGIN
  IF public.mi_rol() IS DISTINCT FROM 'estudiante'
     OR p_respuestas IS NULL
     OR jsonb_typeof(p_respuestas) <> 'object'
     OR NOT EXISTS (
       SELECT 1
       FROM public.actividades a
       JOIN public.cursos c ON c.id = a.curso_id
       WHERE a.id = p_actividad
         AND a.publicado = TRUE
         AND c.institucion_id = public.mi_institucion_id()
         AND c.estado = 'publicado'
         AND public.puede_ver_curso(a.curso_id)
     ) THEN
    RAISE EXCEPTION 'No tienes permiso para entregar esta actividad.';
  END IF;

  INSERT INTO public.entregas AS existing_delivery(
    actividad_id, estudiante_id, respuestas, archivo_url, estado, enviada_en
  )
  VALUES(
    p_actividad, auth.uid(), p_respuestas, NULLIF(p_archivo, ''), 'enviada', NOW()
  )
  ON CONFLICT (actividad_id, estudiante_id) DO UPDATE
  SET respuestas = EXCLUDED.respuestas,
      archivo_url = EXCLUDED.archivo_url,
      estado = 'enviada',
      enviada_en = NOW()
  WHERE existing_delivery.estado <> 'calificada'
  RETURNING id INTO v_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Esta entrega ya fue calificada y no puede modificarse.';
  END IF;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.sp_registrar_entrega(UUID, JSONB, TEXT)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sp_registrar_entrega(UUID, JSONB, TEXT)
TO authenticated;

DROP POLICY IF EXISTS eventos_write_staff ON public.eventos;
CREATE POLICY eventos_write_staff ON public.eventos
  FOR ALL TO authenticated
  USING (
    institucion_id = public.mi_institucion_id()
    AND (
      (curso_id IS NULL AND public.mi_rol() = 'admin')
      OR (curso_id IS NOT NULL AND public.puede_gestionar_curso(curso_id))
    )
  )
  WITH CHECK (
    institucion_id = public.mi_institucion_id()
    AND (
      (curso_id IS NULL AND public.mi_rol() = 'admin')
      OR (curso_id IS NOT NULL AND public.puede_gestionar_curso(curso_id))
    )
  );

NOTIFY pgrst, 'reload schema';
