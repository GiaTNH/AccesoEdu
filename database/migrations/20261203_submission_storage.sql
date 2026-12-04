-- Private student assignment uploads. Run after 20261203_academic_workflows.sql.
INSERT INTO storage.buckets (
  id, name, public, file_size_limit, allowed_mime_types
)
VALUES (
  'entregas',
  'entregas',
  FALSE,
  10485760,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']::text[]
)
ON CONFLICT (id) DO UPDATE
SET name = EXCLUDED.name,
    public = FALSE,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS entregas_archivos_select ON storage.objects;
DROP POLICY IF EXISTS entregas_archivos_insert ON storage.objects;
DROP POLICY IF EXISTS entregas_archivos_delete ON storage.objects;

-- Path: <institution>/<course>/<student>/<activity>/<unique-name>
CREATE POLICY entregas_archivos_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'entregas'
    AND (storage.foldername(name))[1] = public.mi_institucion_id()::text
    AND EXISTS (
      SELECT 1
      FROM public.cursos c
      JOIN public.actividades a ON a.curso_id = c.id
      WHERE c.id::text = (storage.foldername(name))[2]
        AND a.id::text = (storage.foldername(name))[4]
        AND c.institucion_id = public.mi_institucion_id()
        AND (
          public.puede_gestionar_curso(c.id)
          OR (
            (storage.foldername(name))[3] = auth.uid()::text
            AND public.mi_rol() = 'estudiante'
            AND public.puede_ver_curso(c.id)
            AND EXISTS (
              SELECT 1
              FROM public.inscripciones i
              WHERE i.estudiante_id = auth.uid()
                AND i.curso_id = c.id
                AND i.estado = 'activa'
            )
          )
        )
    )
  );

CREATE POLICY entregas_archivos_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'entregas'
    AND (storage.foldername(name))[1] = public.mi_institucion_id()::text
    AND (storage.foldername(name))[3] = auth.uid()::text
    AND public.mi_rol() = 'estudiante'
    AND EXISTS (
      SELECT 1
      FROM public.cursos c
      JOIN public.actividades a ON a.curso_id = c.id
      JOIN public.inscripciones i ON i.curso_id = c.id
      WHERE c.id::text = (storage.foldername(name))[2]
        AND a.id::text = (storage.foldername(name))[4]
        AND c.institucion_id = public.mi_institucion_id()
        AND c.estado = 'publicado'
        AND a.publicado = TRUE
        AND i.estudiante_id = auth.uid()
        AND i.estado = 'activa'
    )
  );

CREATE POLICY entregas_archivos_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'entregas'
    AND (storage.foldername(name))[1] = public.mi_institucion_id()::text
    AND (
      (
        (storage.foldername(name))[3] = auth.uid()::text
        AND public.mi_rol() = 'estudiante'
        AND EXISTS (
          SELECT 1
          FROM public.inscripciones i
          WHERE i.estudiante_id = auth.uid()
            AND i.curso_id::text = (storage.foldername(name))[2]
        )
      )
      OR EXISTS (
        SELECT 1
        FROM public.cursos c
        WHERE c.id::text = (storage.foldername(name))[2]
          AND c.institucion_id = public.mi_institucion_id()
          AND public.puede_gestionar_curso(c.id)
      )
    )
  );
