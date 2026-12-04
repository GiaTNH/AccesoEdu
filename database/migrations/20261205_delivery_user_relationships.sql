-- Keep PostgREST embeds working on older databases where these foreign keys
-- were missing or calificado_por existed before its reference was added.
ALTER TABLE public.entregas
  ADD COLUMN IF NOT EXISTS calificado_por UUID;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.entregas'::regclass
      AND conname = 'entregas_estudiante_id_fkey'
  ) THEN
    ALTER TABLE public.entregas
      ADD CONSTRAINT entregas_estudiante_id_fkey
      FOREIGN KEY (estudiante_id)
      REFERENCES public.usuarios(id)
      ON DELETE CASCADE
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.entregas'::regclass
      AND conname = 'entregas_calificado_por_fkey'
  ) THEN
    ALTER TABLE public.entregas
      ADD CONSTRAINT entregas_calificado_por_fkey
      FOREIGN KEY (calificado_por)
      REFERENCES public.usuarios(id)
      ON DELETE SET NULL
      NOT VALID;
  END IF;
END;
$migration$;

NOTIFY pgrst, 'reload schema';
