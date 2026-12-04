-- Record which assigned teacher last graded a delivery for institutional review.
ALTER TABLE public.entregas
  ADD COLUMN IF NOT EXISTS calificado_por UUID REFERENCES public.usuarios(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.sp_calificar_entrega(
  p_entrega UUID, p_nota NUMERIC, p_comentario TEXT, p_audio TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_estudiante UUID;
  v_institucion UUID;
  v_nota_min NUMERIC;
  v_nota_max NUMERIC;
BEGIN
  SELECT e.estudiante_id, c.institucion_id
  INTO v_estudiante, v_institucion
  FROM public.entregas e
  JOIN public.actividades a ON a.id = e.actividad_id
  JOIN public.cursos c ON c.id = a.curso_id
  WHERE e.id = p_entrega
    AND public.puede_gestionar_curso(a.curso_id)
  FOR UPDATE OF e;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sin permiso.'; END IF;

  SELECT s.nota_min, s.nota_max
  INTO v_nota_min, v_nota_max
  FROM public.escalas_calificacion s
  WHERE s.institucion_id = v_institucion;
  IF v_nota_min IS NULL THEN
    v_nota_min := 0;
    v_nota_max := 20;
  END IF;
  IF p_nota IS NULL OR p_nota < v_nota_min OR p_nota > v_nota_max THEN
    RAISE EXCEPTION 'Nota fuera de la escala configurada (%-%)', v_nota_min, v_nota_max;
  END IF;

  UPDATE public.entregas
  SET nota = p_nota,
      comentario = NULLIF(p_comentario, ''),
      comentario_audio_url = NULLIF(p_audio, ''),
      estado = 'calificada',
      calificada_en = NOW(),
      calificado_por = auth.uid()
  WHERE id = p_entrega;

  INSERT INTO public.notificaciones(usuario_id, texto, tipo)
  VALUES(v_estudiante, 'Tu entrega fue calificada.', 'calificacion');
END;
$$;

REVOKE ALL ON FUNCTION public.sp_calificar_entrega(UUID, NUMERIC, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sp_calificar_entrega(UUID, NUMERIC, TEXT, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
