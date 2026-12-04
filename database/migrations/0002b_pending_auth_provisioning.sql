-- Auth users may only be created through the trusted provisioning Edge Functions.
CREATE TABLE IF NOT EXISTS public.pending_auth_provisioning (
  id UUID PRIMARY KEY,
  institucion_id UUID NOT NULL REFERENCES public.instituciones(id) ON DELETE CASCADE,
  nombre VARCHAR(100) NOT NULL,
  rol VARCHAR(20) NOT NULL CHECK (rol IN ('estudiante','docente','admin')),
  perfil_accesibilidad VARCHAR(32) NOT NULL DEFAULT 'standard'
    CHECK (perfil_accesibilidad IN ('standard','external-reader','accesoedu-voice')),
  solicitante_id UUID REFERENCES public.usuarios(id) ON DELETE CASCADE,
  primer_admin BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (primer_admin AND rol = 'admin' AND solicitante_id IS NULL)
    OR (NOT primer_admin AND solicitante_id IS NOT NULL)
  )
);

ALTER TABLE public.pending_auth_provisioning ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pending_auth_provisioning FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.pending_auth_provisioning TO service_role;

CREATE OR REPLACE FUNCTION public.crear_perfil_estudiante()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_request UUID;
  v_pending public.pending_auth_provisioning%ROWTYPE;
  v_plan TEXT;
  v_max INT;
  v_cap INT;
  v_count INT;
  v_subscription public.suscripciones%ROWTYPE;
BEGIN
  BEGIN
    v_request := NULLIF(NEW.raw_user_meta_data ->> 'accesoedu_provisioning_id','')::UUID;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'El alta debe originarse desde el proceso de invitación institucional.';
  END;
  IF v_request IS NULL THEN
    RAISE EXCEPTION 'El alta debe originarse desde el proceso de invitación institucional.';
  END IF;

  SELECT * INTO v_pending
  FROM public.pending_auth_provisioning
  WHERE id = v_request AND creado_en > NOW() - INTERVAL '15 minutes'
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'La invitación expiró o no es válida.'; END IF;
  DELETE FROM public.pending_auth_provisioning WHERE id = v_request;

  SELECT i.plan, i.max_usuarios INTO v_plan, v_max
  FROM public.instituciones i
  WHERE i.id = v_pending.institucion_id AND i.activa = TRUE
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'La institución no existe o no está activa.'; END IF;

  SELECT * INTO v_subscription
  FROM public.suscripciones s
  WHERE s.institucion_id = v_pending.institucion_id
  FOR UPDATE;
  IF NOT FOUND OR v_subscription.estado NOT IN ('activa','por_vencer')
     OR v_subscription.vigencia_desde > NOW()
     OR (v_subscription.vigencia_hasta IS NOT NULL AND v_subscription.vigencia_hasta <= NOW())
     OR v_subscription.plan <> v_plan THEN
    RAISE EXCEPTION 'La suscripción no está activa.';
  END IF;

  IF v_pending.primer_admin THEN
    IF EXISTS (SELECT 1 FROM public.usuarios u WHERE u.institucion_id = v_pending.institucion_id) THEN
      RAISE EXCEPTION 'El administrador inicial ya fue creado.';
    END IF;
  ELSIF NOT EXISTS (
    SELECT 1 FROM public.usuarios u
    WHERE u.id = v_pending.solicitante_id
      AND u.institucion_id = v_pending.institucion_id
      AND u.rol = 'admin' AND u.activo = TRUE
  ) THEN
    RAISE EXCEPTION 'El solicitante no es administrador activo de la institución.';
  END IF;

  v_cap := LEAST(v_max, CASE v_plan
    WHEN 'basico' THEN 30 WHEN 'profesional' THEN 150 WHEN 'enterprise' THEN 500 ELSE 0
  END);
  SELECT COUNT(*) INTO v_count FROM public.usuarios u
  WHERE u.institucion_id = v_pending.institucion_id AND u.activo = TRUE;
  IF v_count >= v_cap THEN RAISE EXCEPTION 'Se alcanzó el máximo de usuarios del plan.'; END IF;

  INSERT INTO public.usuarios (id, institucion_id, nombre, rol)
  VALUES (NEW.id, v_pending.institucion_id, v_pending.nombre, v_pending.rol);
  IF v_pending.perfil_accesibilidad = 'external-reader' THEN
    INSERT INTO public.preferencias_accesibilidad (
      usuario_id, reducir_animaciones, resaltar_enlaces, lectura_sin_distracciones
    ) VALUES (NEW.id, TRUE, TRUE, TRUE);
  ELSIF v_pending.perfil_accesibilidad = 'accesoedu-voice' THEN
    INSERT INTO public.preferencias_accesibilidad (
      usuario_id, reducir_animaciones, lector_pantalla, guia_voz, lectura_sin_distracciones
    ) VALUES (NEW.id, TRUE, TRUE, TRUE, TRUE);
  ELSE
    INSERT INTO public.preferencias_accesibilidad (usuario_id) VALUES (NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.crear_perfil_estudiante() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS al_crear_usuario_auth ON auth.users;
CREATE TRIGGER al_crear_usuario_auth
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.crear_perfil_estudiante();
