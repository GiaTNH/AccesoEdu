-- Privileged Auth provisioning lives in Edge Functions; these RPCs only
-- create/update application records and never accept passwords or emails.

DROP FUNCTION IF EXISTS public.sp_registrar_institucion(text,text,text,text,text,text);
CREATE OR REPLACE FUNCTION public.sp_registrar_institucion(
  p_nombre TEXT, p_slug TEXT, p_plan TEXT
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_id UUID;
BEGIN
  IF NULLIF(BTRIM(p_nombre), '') IS NULL OR NULLIF(BTRIM(p_slug), '') IS NULL THEN
    RAISE EXCEPTION 'Faltan datos obligatorios.';
  END IF;
  IF p_plan IS NULL OR p_plan NOT IN ('basico','profesional','enterprise') THEN
    RAISE EXCEPTION 'Plan no válido.';
  END IF;
  IF BTRIM(p_slug) !~ '^[A-Za-z0-9][A-Za-z0-9-]{0,78}[A-Za-z0-9]$'
     AND BTRIM(p_slug) !~ '^[A-Za-z0-9]$' THEN
    RAISE EXCEPTION 'El identificador de institución no es válido.';
  END IF;

  INSERT INTO public.instituciones(nombre, slug, plan, max_usuarios)
  VALUES (
    BTRIM(p_nombre), LOWER(BTRIM(p_slug)), p_plan,
    CASE p_plan WHEN 'basico' THEN 30 WHEN 'profesional' THEN 150 ELSE 500 END
  )
  RETURNING id INTO v_id;

  INSERT INTO public.suscripciones(institucion_id, plan, vigencia_desde, vigencia_hasta, estado)
  VALUES (v_id, p_plan, NOW(), NOW() + INTERVAL '1 year', 'activa');
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.sp_registrar_institucion(TEXT,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sp_registrar_institucion(TEXT,TEXT,TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.sp_renovar_suscripcion(
  p_institucion UUID, p_plan TEXT, p_dias INT
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_id UUID;
BEGIN
  IF p_plan IS NULL OR p_plan NOT IN ('basico','profesional','enterprise')
     OR p_dias IS NULL OR p_dias <= 0 THEN
    RAISE EXCEPTION 'Datos no válidos.';
  END IF;
  UPDATE public.suscripciones
  SET plan = p_plan, renovada_en = NOW(),
      vigencia_hasta = GREATEST(COALESCE(vigencia_hasta,NOW()),NOW()) + make_interval(days => p_dias),
      estado = 'activa'
  WHERE institucion_id = p_institucion
  RETURNING id INTO v_id;
  IF v_id IS NULL THEN RAISE EXCEPTION 'La suscripción no existe.'; END IF;
  UPDATE public.instituciones
  SET plan = p_plan,
      max_usuarios = CASE p_plan WHEN 'basico' THEN 30 WHEN 'profesional' THEN 150 ELSE 500 END
  WHERE id = p_institucion;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.sp_renovar_suscripcion(UUID,TEXT,INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sp_renovar_suscripcion(UUID,TEXT,INT) TO service_role;

DROP FUNCTION IF EXISTS public.sp_crear_usuario(TEXT,TEXT,TEXT,UUID,BOOLEAN);
CREATE OR REPLACE FUNCTION public.sp_crear_usuario(
  p_usuario UUID, p_nombre TEXT, p_rol TEXT, p_institucion UUID,
  p_solicitante UUID, p_debe_cambiar BOOLEAN DEFAULT FALSE
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_plan TEXT;
  v_max INT;
  v_cap INT;
  v_count INT;
  v_s public.suscripciones%ROWTYPE;
  v_existing_institution UUID;
BEGIN
  IF p_rol IS NULL OR p_rol NOT IN ('estudiante','docente','admin') THEN
    RAISE EXCEPTION 'Rol no válido.';
  END IF;
  IF NULLIF(BTRIM(p_nombre), '') IS NULL THEN RAISE EXCEPTION 'El nombre es obligatorio.'; END IF;

  SELECT u.institucion_id INTO v_existing_institution
  FROM public.usuarios u WHERE u.id = p_usuario;
  IF FOUND AND v_existing_institution <> p_institucion THEN
    RAISE EXCEPTION 'El usuario ya pertenece a otra institución.';
  END IF;

  PERFORM 1 FROM public.instituciones i
  WHERE i.id = p_institucion AND i.activa = TRUE
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'La institución no existe o no está activa.'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.usuarios actor
    WHERE actor.id = p_solicitante AND actor.institucion_id = p_institucion
      AND actor.rol = 'admin' AND actor.activo = TRUE
  ) THEN
    RAISE EXCEPTION 'Sin permiso.';
  END IF;

  SELECT i.plan, i.max_usuarios INTO v_plan, v_max
  FROM public.instituciones i WHERE i.id = p_institucion;
  SELECT * INTO v_s FROM public.suscripciones s
  WHERE s.institucion_id = p_institucion FOR UPDATE;
  IF NOT FOUND OR v_s.estado NOT IN ('activa','por_vencer')
     OR v_s.vigencia_desde > NOW()
     OR (v_s.vigencia_hasta IS NOT NULL AND v_s.vigencia_hasta <= NOW())
     OR v_s.plan <> v_plan THEN
    RAISE EXCEPTION 'La suscripción no está activa.';
  END IF;

  v_cap := LEAST(v_max, CASE v_s.plan
    WHEN 'basico' THEN 30 WHEN 'profesional' THEN 150 WHEN 'enterprise' THEN 500 ELSE 0
  END);
  SELECT COUNT(*) INTO v_count
  FROM public.usuarios u
  WHERE u.institucion_id = p_institucion AND u.activo = TRUE AND u.id <> p_usuario;
  IF v_count >= v_cap THEN
    RAISE EXCEPTION 'Se alcanzó el máximo de usuarios del plan.';
  END IF;

  INSERT INTO public.usuarios(id, institucion_id, nombre, rol, debe_cambiar_contrasena, activo)
  VALUES(p_usuario, p_institucion, BTRIM(p_nombre), p_rol, COALESCE(p_debe_cambiar,FALSE), TRUE)
  ON CONFLICT (id) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    rol = EXCLUDED.rol,
    debe_cambiar_contrasena = EXCLUDED.debe_cambiar_contrasena,
    activo = TRUE
  WHERE public.usuarios.institucion_id = p_institucion;

  IF NOT FOUND THEN RAISE EXCEPTION 'No se pudo asignar el perfil a la institución.'; END IF;
  INSERT INTO public.preferencias_accesibilidad(usuario_id) VALUES(p_usuario)
  ON CONFLICT (usuario_id) DO NOTHING;
  RETURN p_usuario;
END;
$$;
REVOKE ALL ON FUNCTION public.sp_crear_usuario(UUID,TEXT,TEXT,UUID,UUID,BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sp_crear_usuario(UUID,TEXT,TEXT,UUID,UUID,BOOLEAN) TO service_role;

CREATE OR REPLACE FUNCTION public.sp_guardar_perfil_accesibilidad(p_usuario UUID, p_json JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS DISTINCT FROM p_usuario THEN
    RAISE EXCEPTION 'Solo puedes guardar tu propio perfil.';
  END IF;
  INSERT INTO public.preferencias_accesibilidad(
    usuario_id, tamano_fuente_pct, familia_tipografica, contraste, tema,
    alto_contraste, subtitulos, subtitulos_tamano_pct, reducir_animaciones,
    lector_pantalla, guia_voz, interlineado, espaciado_letras,
    espaciado_palabras, espaciado_parrafos, ancho_linea_em, cursor_grande,
    resaltar_enlaces, regla_lectura, lectura_sin_distracciones, velocidad_audio,
    velocidad_voz, reproduccion_automatica
  )
  VALUES(
    p_usuario,
    COALESCE((p_json->>'tamano_fuente_pct')::INT,100),
    COALESCE(p_json->>'familia_tipografica','interfaz'),
    COALESCE(p_json->>'contraste','normal'),
    COALESCE(p_json->>'tema','automatico'),
    COALESCE((p_json->>'alto_contraste')::BOOLEAN,FALSE),
    COALESCE((p_json->>'subtitulos')::BOOLEAN,TRUE),
    COALESCE((p_json->>'subtitulos_tamano_pct')::SMALLINT,100),
    COALESCE((p_json->>'reducir_animaciones')::BOOLEAN,FALSE),
    COALESCE((p_json->>'lector_pantalla')::BOOLEAN,FALSE),
    COALESCE((p_json->>'guia_voz')::BOOLEAN,FALSE),
    COALESCE((p_json->>'interlineado')::NUMERIC,1.5),
    COALESCE((p_json->>'espaciado_letras')::NUMERIC,0),
    COALESCE((p_json->>'espaciado_palabras')::NUMERIC,0),
    COALESCE((p_json->>'espaciado_parrafos')::NUMERIC,2),
    COALESCE((p_json->>'ancho_linea_em')::SMALLINT,72),
    COALESCE((p_json->>'cursor_grande')::BOOLEAN,FALSE),
    COALESCE((p_json->>'resaltar_enlaces')::BOOLEAN,FALSE),
    COALESCE((p_json->>'regla_lectura')::BOOLEAN,FALSE),
    COALESCE((p_json->>'lectura_sin_distracciones')::BOOLEAN,FALSE),
    COALESCE((p_json->>'velocidad_audio')::NUMERIC,1),
    COALESCE((p_json->>'velocidad_voz')::NUMERIC,1),
    COALESCE((p_json->>'reproduccion_automatica')::BOOLEAN,FALSE)
  )
  ON CONFLICT (usuario_id) DO UPDATE SET
    tamano_fuente_pct=EXCLUDED.tamano_fuente_pct,
    familia_tipografica=EXCLUDED.familia_tipografica,
    contraste=EXCLUDED.contraste, tema=EXCLUDED.tema,
    alto_contraste=EXCLUDED.alto_contraste, subtitulos=EXCLUDED.subtitulos,
    subtitulos_tamano_pct=EXCLUDED.subtitulos_tamano_pct,
    reducir_animaciones=EXCLUDED.reducir_animaciones,
    lector_pantalla=EXCLUDED.lector_pantalla, guia_voz=EXCLUDED.guia_voz,
    interlineado=EXCLUDED.interlineado,
    espaciado_letras=EXCLUDED.espaciado_letras,
    espaciado_palabras=EXCLUDED.espaciado_palabras,
    espaciado_parrafos=EXCLUDED.espaciado_parrafos,
    ancho_linea_em=EXCLUDED.ancho_linea_em,
    cursor_grande=EXCLUDED.cursor_grande,
    resaltar_enlaces=EXCLUDED.resaltar_enlaces,
    regla_lectura=EXCLUDED.regla_lectura,
    lectura_sin_distracciones=EXCLUDED.lectura_sin_distracciones,
    velocidad_audio=EXCLUDED.velocidad_audio,
    velocidad_voz=EXCLUDED.velocidad_voz,
    reproduccion_automatica=EXCLUDED.reproduccion_automatica,
    actualizado_en=NOW();
END;
$$;
REVOKE ALL ON FUNCTION public.sp_guardar_perfil_accesibilidad(UUID,JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sp_guardar_perfil_accesibilidad(UUID,JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.sp_registrar_contenido(
  p_contenido UUID, p_tipo TEXT, p_texto_alternativo TEXT,
  p_subtitulos TEXT, p_transcripcion TEXT
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_curso UUID;
BEGIN
  SELECT public.curso_de_leccion(c.leccion_id)
  INTO v_curso
  FROM public.contenidos c WHERE c.id = p_contenido;
  IF NOT FOUND OR NOT public.puede_gestionar_curso(v_curso) THEN
    RAISE EXCEPTION 'Sin permiso.';
  END IF;
  IF p_tipo IS NULL OR p_tipo NOT IN ('texto','imagen','audio','video','documento') THEN
    RAISE EXCEPTION 'Tipo de contenido no válido.';
  END IF;
  IF p_tipo = 'imagen' AND (
    BTRIM(COALESCE(p_texto_alternativo,'')) = ''
    OR length(BTRIM(p_texto_alternativo)) < 5
    OR LOWER(BTRIM(p_texto_alternativo)) IN ('imagen','foto','picture','nombre_archivo')
  ) THEN
    RAISE EXCEPTION 'El texto alternativo no cumple los requisitos.';
  END IF;
  IF p_tipo IN ('audio','video')
     AND BTRIM(COALESCE(p_subtitulos,'')) = ''
     AND BTRIM(COALESCE(p_transcripcion,'')) = '' THEN
    RAISE EXCEPTION 'Audio o video requieren subtítulos o transcripción.';
  END IF;
  UPDATE public.contenidos
  SET tipo=p_tipo, texto_alternativo=NULLIF(p_texto_alternativo,''),
      subtitulos_url=NULLIF(p_subtitulos,''), transcripcion=NULLIF(p_transcripcion,''),
      publicado=TRUE
  WHERE id=p_contenido;
  RETURN p_contenido;
END;
$$;
REVOKE ALL ON FUNCTION public.sp_registrar_contenido(UUID,TEXT,TEXT,TEXT,TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sp_registrar_contenido(UUID,TEXT,TEXT,TEXT,TEXT) TO authenticated;
