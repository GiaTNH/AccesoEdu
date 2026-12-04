-- Allow assigned teachers to read their courses and qualify lesson columns
-- so module/course checks correlate against the lesson row.
CREATE OR REPLACE FUNCTION public.puede_ver_curso(p_curso UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.cursos c
    WHERE c.id = p_curso
      AND c.institucion_id = public.mi_institucion_id()
      AND public.mi_rol() IS NOT NULL
      AND (
        (c.estado = 'publicado' AND c.publicado = TRUE)
        OR public.mi_rol() = 'admin'
        OR (
          public.mi_rol() = 'docente'
          AND (
            c.docente_id = auth.uid()
            OR EXISTS (
              SELECT 1 FROM public.curso_docentes cd
              WHERE cd.curso_id = c.id AND cd.docente_id = auth.uid()
            )
          )
        )
      )
  )
$$;

REVOKE ALL ON FUNCTION public.puede_ver_curso(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.puede_ver_curso(UUID) TO authenticated;

DROP POLICY IF EXISTS lecciones_insert_staff ON public.lecciones;
CREATE POLICY lecciones_insert_staff ON public.lecciones
  FOR INSERT TO authenticated
  WITH CHECK (
    public.puede_gestionar_curso(COALESCE(
      lecciones.curso_id,
      (SELECT m.curso_id FROM public.modulos m WHERE m.id = lecciones.modulo_id)
    ))
    AND (lecciones.curso_id IS NULL OR lecciones.modulo_id IS NULL OR EXISTS (
      SELECT 1
      FROM public.modulos m
      WHERE m.id = lecciones.modulo_id
        AND m.curso_id = lecciones.curso_id
    ))
  );

DROP POLICY IF EXISTS lecciones_update_staff ON public.lecciones;
CREATE POLICY lecciones_update_staff ON public.lecciones
  FOR UPDATE TO authenticated
  USING (public.puede_gestionar_curso(public.curso_de_leccion(id)))
  WITH CHECK (
    public.puede_gestionar_curso(COALESCE(
      lecciones.curso_id,
      (SELECT m.curso_id FROM public.modulos m WHERE m.id = lecciones.modulo_id)
    ))
    AND (lecciones.curso_id IS NULL OR lecciones.modulo_id IS NULL OR EXISTS (
      SELECT 1
      FROM public.modulos m
      WHERE m.id = lecciones.modulo_id
        AND m.curso_id = lecciones.curso_id
    ))
  );
