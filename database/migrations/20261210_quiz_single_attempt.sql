CREATE OR REPLACE FUNCTION public.prevent_quiz_resubmission()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM 1
  FROM public.cuestionarios
  WHERE id = NEW.cuestionario_id
  FOR UPDATE;

  IF EXISTS (
    SELECT 1
    FROM public.intentos_cuestionario attempt
    WHERE attempt.estudiante_id = NEW.estudiante_id
      AND attempt.cuestionario_id = NEW.cuestionario_id
  ) THEN
    RAISE EXCEPTION 'Este cuestionario ya fue respondido y evaluado.';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_quiz_resubmission()
FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS prevent_quiz_resubmission ON public.intentos_cuestionario;
CREATE TRIGGER prevent_quiz_resubmission
BEFORE INSERT ON public.intentos_cuestionario
FOR EACH ROW
EXECUTE FUNCTION public.prevent_quiz_resubmission();
