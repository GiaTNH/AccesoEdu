-- Authenticated-user operations. Table writes are intentionally mediated by
-- these tenant-aware functions where a row-level check alone is insufficient.

CREATE OR REPLACE FUNCTION public.sp_inscribir_estudiante(
  p_curso UUID, p_estudiante UUID DEFAULT auth.uid()
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_id UUID;
BEGIN
  IF p_estudiante IS DISTINCT FROM auth.uid()
     OR public.mi_rol() <> 'estudiante' THEN
    RAISE EXCEPTION 'Sin permiso.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.cursos c
    WHERE c.id=p_curso AND c.institucion_id=public.mi_institucion_id()
      AND c.estado='publicado' AND c.publicado=TRUE
  ) THEN
    RAISE EXCEPTION 'El curso no existe o no está publicado.';
  END IF;
  INSERT INTO public.inscripciones(estudiante_id,curso_id,progreso_pct)
  VALUES(p_estudiante,p_curso,0)
  ON CONFLICT(estudiante_id,curso_id) DO UPDATE SET curso_id=EXCLUDED.curso_id
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.sp_inscribir_estudiante(UUID,UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sp_inscribir_estudiante(UUID,UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.sp_actualizar_progreso(p_inscripcion UUID,p_progreso INT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF p_progreso IS NULL OR p_progreso < 0 OR p_progreso > 100 THEN
    RAISE EXCEPTION 'Progreso no válido.';
  END IF;
  UPDATE public.inscripciones i
  SET progreso_pct=p_progreso
  WHERE i.id=p_inscripcion AND i.estudiante_id=auth.uid()
    AND public.mi_rol()='estudiante'
    AND EXISTS (
      SELECT 1 FROM public.cursos c
      WHERE c.id=i.curso_id AND c.institucion_id=public.mi_institucion_id()
    );
  IF NOT FOUND THEN RAISE EXCEPTION 'Sin permiso.'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.sp_actualizar_progreso(UUID,INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sp_actualizar_progreso(UUID,INT) TO authenticated;

CREATE OR REPLACE FUNCTION public.sp_registrar_entrega(
  p_actividad UUID, p_respuestas JSONB, p_archivo TEXT DEFAULT NULL
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_id UUID;
BEGIN
  IF public.mi_rol() <> 'estudiante' OR NOT EXISTS (
    SELECT 1 FROM public.actividades a
    JOIN public.cursos c ON c.id=a.curso_id
    WHERE a.id=p_actividad AND a.publicado=TRUE
      AND c.institucion_id=public.mi_institucion_id() AND c.estado='publicado'
      AND EXISTS (
        SELECT 1 FROM public.inscripciones i
        WHERE i.curso_id=a.curso_id AND i.estudiante_id=auth.uid()
      )
  ) THEN
    RAISE EXCEPTION 'Sin permiso o la actividad no está publicada.';
  END IF;
  INSERT INTO public.entregas(actividad_id,estudiante_id,respuestas,archivo_url,estado,enviada_en)
  VALUES(p_actividad,auth.uid(),COALESCE(p_respuestas,'{}'::jsonb),NULLIF(p_archivo,''),'enviada',NOW())
  ON CONFLICT(actividad_id,estudiante_id) DO UPDATE
  SET respuestas=EXCLUDED.respuestas, archivo_url=EXCLUDED.archivo_url,
      estado='enviada', enviada_en=NOW()
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.sp_registrar_entrega(UUID,JSONB,TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sp_registrar_entrega(UUID,JSONB,TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.sp_calificar_entrega(
  p_entrega UUID, p_nota NUMERIC, p_comentario TEXT, p_audio TEXT DEFAULT NULL
)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_estudiante UUID;
BEGIN
  IF p_nota IS NULL OR p_nota < 0 OR p_nota > 100 THEN
    RAISE EXCEPTION 'Nota no válida.';
  END IF;
  SELECT e.estudiante_id INTO v_estudiante
  FROM public.entregas e
  JOIN public.actividades a ON a.id=e.actividad_id
  WHERE e.id=p_entrega AND public.puede_gestionar_curso(a.curso_id)
  FOR UPDATE OF e;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sin permiso.'; END IF;
  UPDATE public.entregas
  SET nota=p_nota, comentario=NULLIF(p_comentario,''),
      comentario_audio_url=NULLIF(p_audio,''), estado='calificada', calificada_en=NOW()
  WHERE id=p_entrega;
  INSERT INTO public.notificaciones(usuario_id,texto,tipo)
  VALUES(v_estudiante,'Tu entrega fue calificada.','calificacion');
END;
$$;
REVOKE ALL ON FUNCTION public.sp_calificar_entrega(UUID,NUMERIC,TEXT,TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sp_calificar_entrega(UUID,NUMERIC,TEXT,TEXT) TO authenticated;
