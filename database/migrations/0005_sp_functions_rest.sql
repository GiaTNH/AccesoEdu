-- AccesoEdu 0005: funciones transaccionales restantes

CREATE OR REPLACE FUNCTION public.sp_inscribir_estudiante(p_curso uuid,p_estudiante uuid DEFAULT auth.uid())
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_id uuid; v_inst uuid;
BEGIN
  SELECT institucion_id INTO v_inst FROM public.cursos WHERE id=p_curso AND estado='publicado';
  IF v_inst IS NULL THEN RAISE EXCEPTION 'El curso no existe o no está publicado.'; END IF;
  IF p_estudiante<>auth.uid() OR v_inst<>public.mi_institucion_id() THEN RAISE EXCEPTION 'Sin permiso.'; END IF;
  INSERT INTO public.inscripciones(estudiante_id,curso_id,progreso_pct) VALUES(p_estudiante,p_curso,0)
  ON CONFLICT(estudiante_id,curso_id) DO NOTHING RETURNING id INTO v_id;
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION public.sp_actualizar_progreso(p_inscripcion uuid,p_progreso int)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_estudiante uuid; v_inst uuid;
BEGIN
  IF p_progreso<0 OR p_progreso>100 THEN RAISE EXCEPTION 'Progreso no válido.'; END IF;
  SELECT i.estudiante_id,c.institucion_id INTO v_estudiante,v_inst
  FROM public.inscripciones i JOIN public.cursos c ON c.id=i.curso_id WHERE i.id=p_inscripcion;
  IF v_estudiante<>auth.uid() OR v_inst<>public.mi_institucion_id() THEN RAISE EXCEPTION 'Sin permiso.'; END IF;
  UPDATE public.inscripciones SET progreso_pct=p_progreso WHERE id=p_inscripcion;
END $$;

CREATE OR REPLACE FUNCTION public.sp_registrar_entrega(p_actividad uuid,p_respuestas jsonb,p_archivo text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_id uuid; v_inst uuid;
BEGIN
  SELECT c.institucion_id INTO v_inst FROM public.actividades a JOIN public.cursos c ON c.id=a.curso_id WHERE a.id=p_actividad;
  IF v_inst<>public.mi_institucion_id() THEN RAISE EXCEPTION 'Sin permiso.'; END IF;
  INSERT INTO public.entregas(actividad_id,estudiante_id,respuestas,archivo_url,estado,enviada_en)
  VALUES(p_actividad,auth.uid(),p_respuestas,NULLIF(p_archivo,''),'enviada',NOW())
  ON CONFLICT(actividad_id,estudiante_id) DO UPDATE SET respuestas=EXCLUDED.respuestas,archivo_url=EXCLUDED.archivo_url,estado='enviada',enviada_en=NOW()
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION public.sp_calificar_entrega(p_entrega uuid,p_nota numeric,p_comentario text,p_audio text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_estudiante uuid; v_inst uuid;
BEGIN
  SELECT e.estudiante_id,c.institucion_id INTO v_estudiante,v_inst
  FROM public.entregas e JOIN public.actividades a ON a.id=e.actividad_id JOIN public.cursos c ON c.id=a.curso_id
  WHERE e.id=p_entrega;
  IF v_inst<>public.mi_institucion_id() OR public.mi_rol() NOT IN ('docente','admin') THEN RAISE EXCEPTION 'Sin permiso.'; END IF;
  IF p_nota<0 OR p_nota>100 THEN RAISE EXCEPTION 'Nota no válida.'; END IF;
  UPDATE public.entregas SET nota=p_nota,comentario=NULLIF(p_comentario,''),comentario_audio_url=NULLIF(p_audio,''),estado='calificada',calificada_en=NOW() WHERE id=p_entrega;
  INSERT INTO public.notificaciones(usuario_id,texto,tipo) VALUES(v_estudiante,'Tu entrega fue calificada.','calificacion');
END $$;
