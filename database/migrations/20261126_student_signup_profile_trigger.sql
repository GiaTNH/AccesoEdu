-- Ejecutar en Supabase SQL Editor si accesoedu_postgres.sql ya fue aplicado.
-- Cada registro público crea un perfil de estudiante; nunca acepta el rol del cliente.

CREATE OR REPLACE FUNCTION public.crear_perfil_estudiante()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  nueva_institucion UUID;
  nuevo_nombre TEXT;
BEGIN
  BEGIN
    nueva_institucion := NULLIF(NEW.raw_user_meta_data ->> 'institucion_id', '')::UUID;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'La institución indicada no es válida.';
  END;

  nuevo_nombre := NULLIF(BTRIM(NEW.raw_user_meta_data ->> 'nombre'), '');

  IF nueva_institucion IS NULL OR nuevo_nombre IS NULL THEN
    RAISE EXCEPTION 'Faltan datos de institución o nombre para crear el perfil.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.instituciones
    WHERE id = nueva_institucion AND activa = TRUE
  ) THEN
    RAISE EXCEPTION 'La institución no existe o no está activa.';
  END IF;

  INSERT INTO public.usuarios (id, institucion_id, nombre, rol)
  VALUES (NEW.id, nueva_institucion, nuevo_nombre, 'estudiante');

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.crear_perfil_estudiante() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS al_crear_usuario_auth ON auth.users;
CREATE TRIGGER al_crear_usuario_auth
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.crear_perfil_estudiante();