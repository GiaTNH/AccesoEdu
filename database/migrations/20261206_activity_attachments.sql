-- Private teacher-provided files are stored in the existing contenidos bucket.
ALTER TABLE public.actividades
  ADD COLUMN IF NOT EXISTS archivo_url TEXT;

NOTIFY pgrst, 'reload schema';
