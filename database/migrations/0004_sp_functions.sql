-- AccesoEdu 0004: funciones transaccionales sp_* equivalentes a procedimientos del informe

CREATE OR REPLACE FUNCTION public.sp_registrar_institucion(p_nombre text,p_slug text,p_plan text,p_email_admin text,p_nombre_admin text,p_password_admin text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_id uuid;
BEGIN
  IF BTRIM(p_nombre)='' OR BTRIM(p_slug)='' OR p_email_admin IS NULL OR p_nombre_admin IS NULL THEN
    RAISE EXCEPTION 'Faltan datos obligatorios.';
  END IF;
  IF p_plan NOT IN ('basico','profesional','enterprise') THEN RAISE EXCEPTION 'Plan no válido.'; END IF;
  INSERT INTO public.instituciones(nombre,slug,plan,max_usuarios)
  VALUES (BTRIM(p_nombre),LOWER(BTRIM(p_slug)),p_plan,CASE p_plan WHEN 'basico' THEN 30 WHEN 'profesional' THEN 150 ELSE 500 END)
  RETURNING id INTO v_id;
  INSERT INTO public.suscripciones(institucion_id,plan,vigencia_desde,vigencia_hasta,estado)
  VALUES(v_id,p_plan,NOW(),NOW()+INTERVAL '1 year','activa');
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.sp_registrar_institucion(text,text,text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sp_registrar_institucion(text,text,text,text,text,text) TO anon,authenticated;

CREATE OR REPLACE FUNCTION public.sp_renovar_suscripcion(p_institucion uuid,p_plan text,p_dias int)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_id uuid;
BEGIN
  IF public.mi_rol()<> 'admin' OR public.mi_institucion_id()<>p_institucion THEN RAISE EXCEPTION 'Sin permiso.'; END IF;
  IF p_plan NOT IN ('basico','profesional','enterprise') OR p_dias<=0 THEN RAISE EXCEPTION 'Datos no válidos.'; END IF;
  UPDATE public.suscripciones SET plan=p_plan,renovada_en=NOW(),vigencia_hasta=GREATEST(COALESCE(vigencia_hasta,NOW()),NOW())+make_interval(days=>p_dias),estado='activa'
  WHERE institucion_id=p_institucion RETURNING id INTO v_id;
  UPDATE public.instituciones SET plan=p_plan WHERE id=p_institucion;
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION public.sp_crear_usuario(p_email text,p_nombre text,p_rol text,p_institucion uuid,p_debe_cambiar bool DEFAULT false)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_count int; v_max int; v_s public.suscripciones%ROWTYPE;
BEGIN
  IF public.mi_rol()<> 'admin' OR public.mi_institucion_id()<>p_institucion THEN RAISE EXCEPTION 'Sin permiso.'; END IF;
  IF p_rol NOT IN ('estudiante','docente','admin') THEN RAISE EXCEPTION 'Rol no válido.'; END IF;
  SELECT * INTO v_s FROM public.suscripciones WHERE institucion_id=p_institucion;
  IF v_s.vigencia_hasta IS NOT NULL AND v_s.vigencia_hasta<NOW() THEN RAISE EXCEPTION 'La suscripción está vencida.'; END IF;
  SELECT max_usuarios INTO v_max FROM public.instituciones WHERE id=p_institucion;
  SELECT COUNT(*) INTO v_count FROM public.usuarios WHERE institucion_id=p_institucion AND activo=TRUE;
  IF v_count>=v_max THEN RAISE EXCEPTION 'Se alcanzó el máximo de usuarios del plan.'; END IF;
  -- El usuario Auth debe crearlo la Edge Function; esta función reserva el perfil una vez conocido su UUID.
  RAISE EXCEPTION 'Usar desde la Edge Function crear-usuario con el UUID generado.';
END $$;

CREATE OR REPLACE FUNCTION public.sp_guardar_perfil_accesibilidad(p_usuario uuid,p_json jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
BEGIN
  IF auth.uid()<>p_usuario THEN RAISE EXCEPTION 'Solo puedes guardar tu propio perfil.'; END IF;
  INSERT INTO public.preferencias_accesibilidad(usuario_id,tamano_fuente_pct,familia_tipografica,contraste,tema,alto_contraste,subtitulos,subtitulos_tamano_pct,reducir_animaciones,guia_voz,interlineado,espaciado_letras,espaciado_palabras,espaciado_parrafos,ancho_linea_em,cursor_grande,resaltar_enlaces,regla_lectura,lectura_sin_distracciones,velocidad_audio,velocidad_voz,reproduccion_automatica)
  VALUES(p_usuario,(p_json->>'tamano_fuente_pct')::int,(p_json->>'familia_tipografica'),(p_json->>'contraste'),(p_json->>'tema'),(p_json->>'alto_contraste')::boolean,(p_json->>'subtitulos')::boolean,(p_json->>'subtitulos_tamano_pct')::int,(p_json->>'reducir_animaciones')::boolean,(p_json->>'guia_voz')::boolean,(p_json->>'interlineado')::numeric,(p_json->>'espaciado_letras')::numeric,(p_json->>'espaciado_palabras')::numeric,(p_json->>'espaciado_parrafos')::numeric,(p_json->>'ancho_linea_em')::int,(p_json->>'cursor_grande')::boolean,(p_json->>'resaltar_enlaces')::boolean,(p_json->>'regla_lectura')::boolean,(p_json->>'lectura_sin_distracciones')::boolean,(p_json->>'velocidad_audio')::numeric,(p_json->>'velocidad_voz')::numeric,(p_json->>'reproduccion_automatica')::boolean)
  ON CONFLICT(usuario_id) DO UPDATE SET tamano_fuente_pct=EXCLUDED.tamano_fuente_pct,familia_tipografica=EXCLUDED.familia_tipografica,contraste=EXCLUDED.contraste,tema=EXCLUDED.tema,alto_contraste=EXCLUDED.alto_contraste,subtitulos=EXCLUDED.subtitulos,subtitulos_tamano_pct=EXCLUDED.subtitulos_tamano_pct,reducir_animaciones=EXCLUDED.reducir_animaciones,guia_voz=EXCLUDED.guia_voz,interlineado=EXCLUDED.interlineado,espaciado_letras=EXCLUDED.espaciado_letras,espaciado_palabras=EXCLUDED.espaciado_palabras,espaciado_parrafos=EXCLUDED.espaciado_parrafos,ancho_linea_em=EXCLUDED.ancho_linea_em,cursor_grande=EXCLUDED.cursor_grande,resaltar_enlaces=EXCLUDED.resaltar_enlaces,regla_lectura=EXCLUDED.regla_lectura,lectura_sin_distracciones=EXCLUDED.lectura_sin_distracciones,velocidad_audio=EXCLUDED.velocidad_audio,velocidad_voz=EXCLUDED.velocidad_voz,reproduccion_automatica=EXCLUDED.reproduccion_automatica,actualizado_en=NOW();
END $$;

CREATE OR REPLACE FUNCTION public.sp_registrar_contenido(p_contenido uuid,p_tipo text,p_texto_alternativo text,p_subtitulos text,p_transcripcion text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_leccion uuid; v_curso uuid; v_inst uuid;
BEGIN
  SELECT l.id,COALESCE(l.curso_id,m.curso_id) INTO v_leccion,v_curso
  FROM public.contenidos c JOIN public.lecciones l ON l.id=c.leccion_id
  LEFT JOIN public.modulos m ON m.id=l.modulo_id WHERE c.id=p_contenido;
  SELECT institucion_id INTO v_inst FROM public.cursos WHERE id=v_curso;
  IF v_inst<>public.mi_institucion_id() OR public.mi_rol() NOT IN ('docente','admin') THEN RAISE EXCEPTION 'Sin permiso.'; END IF;
  IF p_tipo IN ('imagen') AND (BTRIM(COALESCE(p_texto_alternativo,''))='' OR length(BTRIM(p_texto_alternativo))<5 OR LOWER(BTRIM(p_texto_alternativo)) IN ('imagen','foto','picture','nombre_archivo')) THEN RAISE EXCEPTION 'El texto alternativo no cumple los requisitos.'; END IF;
  IF p_tipo IN ('audio','video') AND (BTRIM(COALESCE(p_subtitulos,''))='' AND BTRIM(COALESCE(p_transcripcion,''))='') THEN RAISE EXCEPTION 'Audio o video requieren subtítulos o transcripción.'; END IF;
  UPDATE public.contenidos SET tipo=p_tipo,texto_alternativo=p_texto_alternativo,subtitulos_url=NULLIF(p_subtitulos,''),transcripcion=NULLIF(p_transcripcion,''),publicado=TRUE WHERE id=p_contenido;
  RETURN p_contenido;
END $$;
