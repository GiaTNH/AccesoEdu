-- Tenant isolation for every application table and private Storage bucket.

CREATE OR REPLACE FUNCTION public.mi_institucion_id()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT u.institucion_id FROM public.usuarios u
  JOIN public.instituciones i ON i.id = u.institucion_id
  WHERE u.id = auth.uid() AND u.activo = TRUE AND i.activa = TRUE LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.mi_rol()
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT u.rol FROM public.usuarios u
  JOIN public.instituciones i ON i.id = u.institucion_id
  WHERE u.id = auth.uid() AND u.activo = TRUE AND i.activa = TRUE LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.puede_ver_curso(p_curso UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.cursos c
    WHERE c.id = p_curso AND c.institucion_id = public.mi_institucion_id()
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

CREATE OR REPLACE FUNCTION public.puede_gestionar_curso(p_curso UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.cursos c
    WHERE c.id = p_curso AND c.institucion_id = public.mi_institucion_id()
      AND (public.mi_rol() = 'admin' OR (public.mi_rol() = 'docente' AND c.docente_id = auth.uid()))
  )
$$;

CREATE OR REPLACE FUNCTION public.curso_de_leccion(p_leccion UUID)
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(l.curso_id, m.curso_id)
  FROM public.lecciones l
  LEFT JOIN public.modulos m ON m.id = l.modulo_id
  JOIN public.cursos c ON c.id = COALESCE(l.curso_id, m.curso_id)
  WHERE l.id = p_leccion AND c.institucion_id = public.mi_institucion_id()
$$;

REVOKE ALL ON FUNCTION public.mi_institucion_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mi_rol() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.puede_ver_curso(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.puede_gestionar_curso(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.curso_de_leccion(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mi_institucion_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.mi_rol() TO authenticated;
GRANT EXECUTE ON FUNCTION public.puede_ver_curso(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.puede_gestionar_curso(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.curso_de_leccion(UUID) TO authenticated;

ALTER TABLE public.instituciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suscripciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preferencias_accesibilidad ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cursos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modulos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lecciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contenidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inscripciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progreso_lecciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cuestionarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preguntas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tiempos_extra ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.actividades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entregas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comentarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notificaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reportes_soporte ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consentimientos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intentos_cuestionario ENABLE ROW LEVEL SECURITY;

-- Remove earlier policies, including policies from the legacy SQL snapshot.
DO $$
DECLARE p RECORD;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = ANY (ARRAY[
        'instituciones','suscripciones','usuarios','preferencias_accesibilidad',
        'cursos','modulos','lecciones','contenidos','inscripciones',
        'progreso_lecciones','cuestionarios','preguntas','opciones',
        'tiempos_extra','actividades','entregas','comentarios','notificaciones',
        'reportes_soporte','consentimientos','intentos_cuestionario'
      ])
  LOOP
    EXECUTE format('DROP POLICY %I ON %I.%I', p.policyname, p.schemaname, p.tablename);
  END LOOP;
END;
$$;

REVOKE ALL ON TABLE
  public.instituciones, public.suscripciones, public.usuarios,
  public.preferencias_accesibilidad, public.cursos, public.modulos,
  public.lecciones, public.contenidos, public.inscripciones,
  public.progreso_lecciones, public.cuestionarios, public.preguntas,
  public.opciones, public.tiempos_extra, public.actividades, public.entregas,
  public.comentarios, public.notificaciones, public.reportes_soporte,
  public.consentimientos, public.intentos_cuestionario
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
  public.instituciones, public.suscripciones, public.usuarios,
  public.preferencias_accesibilidad, public.cursos, public.modulos,
  public.lecciones, public.contenidos, public.inscripciones,
  public.progreso_lecciones, public.cuestionarios, public.preguntas,
  public.opciones, public.tiempos_extra, public.actividades, public.entregas,
  public.comentarios, public.notificaciones, public.reportes_soporte,
  public.consentimientos, public.intentos_cuestionario
TO authenticated;

GRANT SELECT ON TABLE public.usuarios TO service_role;
GRANT DELETE ON TABLE public.instituciones TO service_role;
GRANT UPDATE (rol, activo, debe_cambiar_contrasena)
ON public.usuarios TO service_role;
GRANT SELECT ON TABLE public.preferencias_accesibilidad TO service_role;
GRANT UPDATE (
  tamano_fuente_pct, contraste, subtitulos, reducir_animaciones, guia_voz,
  cursor_grande, resaltar_enlaces, regla_lectura, lectura_sin_distracciones,
  actualizado_en
) ON public.preferencias_accesibilidad TO service_role;

GRANT UPDATE (nombre, avatar_url, tipo_discapacidad, consentimiento_discapacidad)
ON public.usuarios TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.preferencias_accesibilidad TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.cursos, public.modulos, public.lecciones,
  public.contenidos, public.cuestionarios, public.preguntas, public.opciones,
  public.tiempos_extra, public.actividades TO authenticated;
GRANT INSERT ON public.inscripciones, public.progreso_lecciones,
  public.comentarios, public.reportes_soporte, public.consentimientos,
  public.intentos_cuestionario TO authenticated;
GRANT UPDATE (completada, completada_en) ON public.progreso_lecciones TO authenticated;
GRANT UPDATE (estudiante_id, leccion_id, completada, completada_en)
ON public.progreso_lecciones TO authenticated;
GRANT UPDATE (progreso_pct) ON public.inscripciones TO authenticated;
GRANT UPDATE (leida) ON public.notificaciones TO authenticated;
GRANT INSERT ON public.notificaciones TO authenticated;
GRANT UPDATE ON public.reportes_soporte TO authenticated;
REVOKE INSERT ON public.intentos_cuestionario FROM authenticated;
GRANT INSERT (estudiante_id, cuestionario_id, respuestas)
ON public.intentos_cuestionario TO authenticated;

CREATE POLICY instituciones_read_tenant ON public.instituciones
  FOR SELECT TO authenticated USING (id = public.mi_institucion_id());
CREATE POLICY suscripciones_read_tenant ON public.suscripciones
  FOR SELECT TO authenticated USING (institucion_id = public.mi_institucion_id());

CREATE POLICY usuarios_read_tenant ON public.usuarios
  FOR SELECT TO authenticated USING (institucion_id = public.mi_institucion_id());
CREATE POLICY usuarios_update_profile ON public.usuarios
  FOR UPDATE TO authenticated
  USING (institucion_id = public.mi_institucion_id() AND (id = auth.uid() OR public.mi_rol() = 'admin'))
  WITH CHECK (institucion_id = public.mi_institucion_id());

CREATE POLICY preferencias_own ON public.preferencias_accesibilidad
  FOR SELECT TO authenticated
  USING (usuario_id = auth.uid() AND public.mi_institucion_id() IS NOT NULL)
;
CREATE POLICY preferencias_insert_own ON public.preferencias_accesibilidad
  FOR INSERT TO authenticated
  WITH CHECK (usuario_id = auth.uid() AND public.mi_institucion_id() IS NOT NULL);
CREATE POLICY preferencias_update_own ON public.preferencias_accesibilidad
  FOR UPDATE TO authenticated
  USING (usuario_id = auth.uid() AND public.mi_institucion_id() IS NOT NULL)
  WITH CHECK (usuario_id = auth.uid() AND public.mi_institucion_id() IS NOT NULL);
CREATE POLICY preferencias_delete_own ON public.preferencias_accesibilidad
  FOR DELETE TO authenticated
  USING (usuario_id = auth.uid() AND public.mi_institucion_id() IS NOT NULL);

CREATE POLICY cursos_read_tenant ON public.cursos
  FOR SELECT TO authenticated USING (public.puede_ver_curso(id));
CREATE POLICY cursos_insert_staff ON public.cursos
  FOR INSERT TO authenticated
  WITH CHECK (
    institucion_id = public.mi_institucion_id()
    AND docente_id = auth.uid()
    AND public.mi_rol() IN ('docente','admin')
  );
CREATE POLICY cursos_update_staff ON public.cursos
  FOR UPDATE TO authenticated
  USING (public.puede_gestionar_curso(id))
  WITH CHECK (institucion_id = public.mi_institucion_id() AND public.puede_gestionar_curso(id));
CREATE POLICY cursos_delete_staff ON public.cursos
  FOR DELETE TO authenticated USING (public.puede_gestionar_curso(id));

CREATE POLICY modulos_read_tenant ON public.modulos
  FOR SELECT TO authenticated USING (public.puede_ver_curso(curso_id));
CREATE POLICY modulos_insert_staff ON public.modulos
  FOR INSERT TO authenticated
  WITH CHECK (public.puede_gestionar_curso(curso_id));
CREATE POLICY modulos_update_staff ON public.modulos
  FOR UPDATE TO authenticated
  USING (public.puede_gestionar_curso(curso_id))
  WITH CHECK (public.puede_gestionar_curso(curso_id));
CREATE POLICY modulos_delete_staff ON public.modulos
  FOR DELETE TO authenticated
  USING (public.puede_gestionar_curso(curso_id));

CREATE POLICY lecciones_read_tenant ON public.lecciones
  FOR SELECT TO authenticated
  USING (public.puede_ver_curso(public.curso_de_leccion(id)));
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
CREATE POLICY lecciones_delete_staff ON public.lecciones
  FOR DELETE TO authenticated
  USING (public.puede_gestionar_curso(public.curso_de_leccion(id)));

CREATE POLICY contenidos_insert_staff ON public.contenidos
  FOR INSERT TO authenticated
  WITH CHECK (public.puede_gestionar_curso(public.curso_de_leccion(leccion_id)));
CREATE POLICY contenidos_update_staff ON public.contenidos
  FOR UPDATE TO authenticated
  USING (public.puede_gestionar_curso(public.curso_de_leccion(leccion_id)))
  WITH CHECK (public.puede_gestionar_curso(public.curso_de_leccion(leccion_id)));
CREATE POLICY contenidos_delete_staff ON public.contenidos
  FOR DELETE TO authenticated
  USING (public.puede_gestionar_curso(public.curso_de_leccion(leccion_id)));

CREATE POLICY progreso_insert_self ON public.progreso_lecciones
  FOR INSERT TO authenticated
  WITH CHECK (
    estudiante_id = auth.uid() AND public.mi_rol() = 'estudiante'
    AND EXISTS (
      SELECT 1 FROM public.inscripciones i
      WHERE i.estudiante_id = auth.uid()
        AND i.curso_id = public.curso_de_leccion(leccion_id)
        AND public.puede_ver_curso(i.curso_id)
    )
  );
CREATE POLICY progreso_update_self ON public.progreso_lecciones
  FOR UPDATE TO authenticated
  USING (
    estudiante_id = auth.uid() AND public.mi_rol() = 'estudiante'
    AND EXISTS (
      SELECT 1 FROM public.inscripciones i
      WHERE i.estudiante_id = auth.uid()
        AND i.curso_id = public.curso_de_leccion(leccion_id)
        AND public.puede_ver_curso(i.curso_id)
    )
  )
  WITH CHECK (
    estudiante_id = auth.uid() AND public.mi_rol() = 'estudiante'
    AND EXISTS (
      SELECT 1 FROM public.inscripciones i
      WHERE i.estudiante_id = auth.uid()
        AND i.curso_id = public.curso_de_leccion(leccion_id)
        AND public.puede_ver_curso(i.curso_id)
    )
  );
CREATE POLICY progreso_delete_self ON public.progreso_lecciones
  FOR DELETE TO authenticated
  USING (
    estudiante_id = auth.uid() AND public.mi_rol() = 'estudiante'
    AND EXISTS (
      SELECT 1 FROM public.inscripciones i
      WHERE i.estudiante_id = auth.uid()
        AND i.curso_id = public.curso_de_leccion(leccion_id)
        AND public.puede_ver_curso(i.curso_id)
    )
  );

CREATE POLICY contenidos_read_tenant ON public.contenidos
  FOR SELECT TO authenticated
  USING (public.puede_ver_curso(public.curso_de_leccion(leccion_id)));

CREATE POLICY inscripciones_read_participant ON public.inscripciones
  FOR SELECT TO authenticated
  USING (
    (estudiante_id = auth.uid() AND public.puede_ver_curso(curso_id))
    OR public.puede_gestionar_curso(curso_id)
  );
CREATE POLICY inscripciones_create_self ON public.inscripciones
  FOR INSERT TO authenticated
  WITH CHECK (
    estudiante_id = auth.uid() AND public.mi_rol() = 'estudiante'
    AND EXISTS (
      SELECT 1 FROM public.cursos c
      WHERE c.id = curso_id AND c.institucion_id = public.mi_institucion_id()
        AND c.estado = 'publicado' AND c.publicado = TRUE
    )
  );
CREATE POLICY inscripciones_update_self ON public.inscripciones
  FOR UPDATE TO authenticated
  USING (
    estudiante_id = auth.uid() AND public.mi_rol() = 'estudiante'
    AND public.puede_ver_curso(curso_id)
  )
  WITH CHECK (
    estudiante_id = auth.uid() AND public.mi_rol() = 'estudiante'
    AND public.puede_ver_curso(curso_id)
  );

CREATE POLICY progreso_read_participant ON public.progreso_lecciones
  FOR SELECT TO authenticated
  USING (
    (estudiante_id = auth.uid()
      AND public.puede_ver_curso(public.curso_de_leccion(leccion_id)))
    OR EXISTS (
      SELECT 1 FROM public.inscripciones i
      WHERE i.estudiante_id = progreso_lecciones.estudiante_id
        AND public.puede_gestionar_curso(i.curso_id)
        AND EXISTS (SELECT 1 FROM public.lecciones l WHERE l.id = progreso_lecciones.leccion_id
          AND public.curso_de_leccion(l.id) = i.curso_id)
    )
  );
CREATE POLICY cuestionarios_read_tenant ON public.cuestionarios
  FOR SELECT TO authenticated
  USING (
    public.puede_ver_curso(curso_id)
    AND EXISTS (
      SELECT 1 FROM public.cursos c
      WHERE c.id = cuestionarios.curso_id
        AND (c.estado = 'publicado' OR public.puede_gestionar_curso(c.id))
    )
  );
CREATE POLICY cuestionarios_insert_staff ON public.cuestionarios
  FOR INSERT TO authenticated WITH CHECK (public.puede_gestionar_curso(curso_id));
CREATE POLICY cuestionarios_update_staff ON public.cuestionarios
  FOR UPDATE TO authenticated
  USING (public.puede_gestionar_curso(curso_id))
  WITH CHECK (public.puede_gestionar_curso(curso_id));
CREATE POLICY cuestionarios_delete_staff ON public.cuestionarios
  FOR DELETE TO authenticated USING (public.puede_gestionar_curso(curso_id));

CREATE POLICY preguntas_read_tenant ON public.preguntas
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.cuestionarios q
      JOIN public.cursos c ON c.id = q.curso_id
      WHERE q.id = preguntas.cuestionario_id
        AND public.puede_ver_curso(c.id)
        AND (c.estado = 'publicado' OR public.puede_gestionar_curso(c.id))
    )
  );
CREATE POLICY preguntas_insert_staff ON public.preguntas
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.cuestionarios q
    WHERE q.id = preguntas.cuestionario_id AND public.puede_gestionar_curso(q.curso_id)
  ));
CREATE POLICY preguntas_update_staff ON public.preguntas
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.cuestionarios q
    WHERE q.id = preguntas.cuestionario_id AND public.puede_gestionar_curso(q.curso_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.cuestionarios q
    WHERE q.id = preguntas.cuestionario_id AND public.puede_gestionar_curso(q.curso_id)
  ));
CREATE POLICY preguntas_delete_staff ON public.preguntas
  FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.cuestionarios q
    WHERE q.id = preguntas.cuestionario_id AND public.puede_gestionar_curso(q.curso_id)
  ));

CREATE POLICY opciones_read_tenant ON public.opciones
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.preguntas p
    JOIN public.cuestionarios q ON q.id = p.cuestionario_id
    JOIN public.cursos c ON c.id = q.curso_id
    WHERE p.id = opciones.pregunta_id AND public.puede_ver_curso(c.id)
      AND (c.estado = 'publicado' OR public.puede_gestionar_curso(c.id))
  ));
CREATE POLICY opciones_insert_staff ON public.opciones
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.preguntas p
    JOIN public.cuestionarios q ON q.id = p.cuestionario_id
    WHERE p.id = opciones.pregunta_id AND public.puede_gestionar_curso(q.curso_id)
  ));
CREATE POLICY opciones_update_staff ON public.opciones
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.preguntas p
    JOIN public.cuestionarios q ON q.id = p.cuestionario_id
    WHERE p.id = opciones.pregunta_id AND public.puede_gestionar_curso(q.curso_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.preguntas p
    JOIN public.cuestionarios q ON q.id = p.cuestionario_id
    WHERE p.id = opciones.pregunta_id AND public.puede_gestionar_curso(q.curso_id)
  ));
CREATE POLICY opciones_delete_staff ON public.opciones
  FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.preguntas p
    JOIN public.cuestionarios q ON q.id = p.cuestionario_id
    WHERE p.id = opciones.pregunta_id AND public.puede_gestionar_curso(q.curso_id)
  ));

CREATE POLICY tiempos_extra_read_participant ON public.tiempos_extra
  FOR SELECT TO authenticated
  USING (
    (estudiante_id = auth.uid() AND public.mi_rol() = 'estudiante'
      AND EXISTS (
        SELECT 1 FROM public.cuestionarios q
        WHERE q.id = tiempos_extra.cuestionario_id AND public.puede_ver_curso(q.curso_id)
      ))
    OR EXISTS (
      SELECT 1 FROM public.cuestionarios q
      WHERE q.id = tiempos_extra.cuestionario_id AND public.puede_gestionar_curso(q.curso_id)
    )
  );
CREATE POLICY tiempos_extra_insert_staff ON public.tiempos_extra
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.cuestionarios q
    WHERE q.id = tiempos_extra.cuestionario_id AND public.puede_gestionar_curso(q.curso_id)
  )
    AND EXISTS (SELECT 1 FROM public.usuarios u WHERE u.id = tiempos_extra.estudiante_id
      AND u.institucion_id = public.mi_institucion_id() AND u.rol = 'estudiante')
  );
CREATE POLICY tiempos_extra_update_staff ON public.tiempos_extra
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.cuestionarios q
    WHERE q.id = tiempos_extra.cuestionario_id AND public.puede_gestionar_curso(q.curso_id)
  ))
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.cuestionarios q
      WHERE q.id = tiempos_extra.cuestionario_id AND public.puede_gestionar_curso(q.curso_id)
    )
    AND EXISTS (SELECT 1 FROM public.usuarios u WHERE u.id = tiempos_extra.estudiante_id
      AND u.institucion_id = public.mi_institucion_id() AND u.rol = 'estudiante')
  );
CREATE POLICY tiempos_extra_delete_staff ON public.tiempos_extra
  FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.cuestionarios q
    WHERE q.id = tiempos_extra.cuestionario_id AND public.puede_gestionar_curso(q.curso_id)
  ));

CREATE POLICY actividades_read_tenant ON public.actividades
  FOR SELECT TO authenticated
  USING (public.puede_ver_curso(curso_id) AND (publicado OR public.puede_gestionar_curso(curso_id)));
CREATE POLICY actividades_insert_staff ON public.actividades
  FOR INSERT TO authenticated WITH CHECK (public.puede_gestionar_curso(curso_id));
CREATE POLICY actividades_update_staff ON public.actividades
  FOR UPDATE TO authenticated
  USING (public.puede_gestionar_curso(curso_id))
  WITH CHECK (public.puede_gestionar_curso(curso_id));
CREATE POLICY actividades_delete_staff ON public.actividades
  FOR DELETE TO authenticated USING (public.puede_gestionar_curso(curso_id));

CREATE POLICY entregas_read_participant ON public.entregas
  FOR SELECT TO authenticated
  USING (
    (estudiante_id = auth.uid() AND public.mi_rol() = 'estudiante'
      AND EXISTS (
        SELECT 1 FROM public.actividades a
        WHERE a.id = entregas.actividad_id AND public.puede_ver_curso(a.curso_id)
      ))
    OR EXISTS (
      SELECT 1 FROM public.actividades a
      WHERE a.id = entregas.actividad_id AND public.puede_gestionar_curso(a.curso_id)
    )
  );

CREATE POLICY comentarios_read_participant ON public.comentarios
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.entregas e
      WHERE e.id = comentarios.entrega_id
        AND ((e.estudiante_id = auth.uid() AND EXISTS (
          SELECT 1 FROM public.actividades a
          WHERE a.id = e.actividad_id AND public.puede_ver_curso(a.curso_id)
        )) OR EXISTS (
          SELECT 1 FROM public.actividades a
          WHERE a.id = e.actividad_id AND public.puede_gestionar_curso(a.curso_id)
        ))
    )
  );
CREATE POLICY comentarios_insert_participant ON public.comentarios
  FOR INSERT TO authenticated
  WITH CHECK (
    autor_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.entregas e
      WHERE e.id = comentarios.entrega_id
        AND ((e.estudiante_id = auth.uid() AND EXISTS (
          SELECT 1 FROM public.actividades a
          WHERE a.id = e.actividad_id AND public.puede_ver_curso(a.curso_id)
        )) OR EXISTS (
          SELECT 1 FROM public.actividades a
          WHERE a.id = e.actividad_id AND public.puede_gestionar_curso(a.curso_id)
        ))
    )
  );

CREATE POLICY notificaciones_read_own ON public.notificaciones
  FOR SELECT TO authenticated USING (usuario_id = auth.uid());
CREATE POLICY notificaciones_insert_own ON public.notificaciones
  FOR INSERT TO authenticated WITH CHECK (usuario_id = auth.uid());
CREATE POLICY notificaciones_update_own ON public.notificaciones
  FOR UPDATE TO authenticated
  USING (usuario_id = auth.uid())
  WITH CHECK (usuario_id = auth.uid());

CREATE POLICY reportes_read_authorized ON public.reportes_soporte
  FOR SELECT TO authenticated
  USING (
    institucion_id = public.mi_institucion_id()
    AND (usuario_id = auth.uid() OR public.mi_rol() = 'admin')
  );
CREATE POLICY reportes_insert_own ON public.reportes_soporte
  FOR INSERT TO authenticated
  WITH CHECK (
    institucion_id = public.mi_institucion_id()
    AND (usuario_id IS NULL OR usuario_id = auth.uid())
  );
CREATE POLICY reportes_update_admin ON public.reportes_soporte
  FOR UPDATE TO authenticated
  USING (institucion_id = public.mi_institucion_id() AND public.mi_rol() = 'admin')
  WITH CHECK (institucion_id = public.mi_institucion_id() AND public.mi_rol() = 'admin');

CREATE POLICY consentimientos_read_own ON public.consentimientos
  FOR SELECT TO authenticated USING (usuario_id = auth.uid());
CREATE POLICY consentimientos_insert_own ON public.consentimientos
  FOR INSERT TO authenticated WITH CHECK (usuario_id = auth.uid());

CREATE POLICY intentos_read_participant ON public.intentos_cuestionario
  FOR SELECT TO authenticated
  USING (
    (estudiante_id = auth.uid() AND EXISTS (
      SELECT 1 FROM public.cuestionarios q
      WHERE q.id = intentos_cuestionario.cuestionario_id AND public.puede_ver_curso(q.curso_id)
    ))
    OR EXISTS (
      SELECT 1 FROM public.cuestionarios q
      WHERE q.id = intentos_cuestionario.cuestionario_id
        AND public.puede_gestionar_curso(q.curso_id)
    )
  );
CREATE POLICY intentos_insert_self ON public.intentos_cuestionario
  FOR INSERT TO authenticated
  WITH CHECK (
    (estudiante_id = auth.uid() AND EXISTS (
      SELECT 1 FROM public.cuestionarios q
      WHERE q.id = intentos_cuestionario.cuestionario_id
        AND public.puede_ver_curso(q.curso_id)
    )) AND public.mi_rol() = 'estudiante'
    AND EXISTS (
      SELECT 1 FROM public.cuestionarios q
      JOIN public.cursos c ON c.id = q.curso_id
      WHERE q.id = intentos_cuestionario.cuestionario_id
        AND c.institucion_id = public.mi_institucion_id() AND c.estado = 'publicado'
    )
  );

-- Paths: contenidos/<institution UUID>/<course UUID>/...;
-- audios-feedback/<institution UUID>/<course UUID>/<student UUID>/...
INSERT INTO storage.buckets (id, name, public)
VALUES ('contenidos','contenidos',FALSE), ('audios-feedback','audios-feedback',FALSE)
ON CONFLICT (id) DO UPDATE SET public = FALSE;

DROP POLICY IF EXISTS contenidos_storage_select ON storage.objects;
DROP POLICY IF EXISTS contenidos_storage_insert ON storage.objects;
DROP POLICY IF EXISTS contenidos_storage_update ON storage.objects;
DROP POLICY IF EXISTS contenidos_storage_delete ON storage.objects;
DROP POLICY IF EXISTS audios_storage_all ON storage.objects;
DROP POLICY IF EXISTS audios_storage_select ON storage.objects;
DROP POLICY IF EXISTS audios_storage_insert ON storage.objects;
DROP POLICY IF EXISTS audios_storage_update ON storage.objects;
DROP POLICY IF EXISTS audios_storage_delete ON storage.objects;

CREATE POLICY contenidos_storage_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'contenidos'
    AND (storage.foldername(name))[1] = public.mi_institucion_id()::text
    AND public.puede_ver_curso(((storage.foldername(name))[2])::uuid)
  );
CREATE POLICY contenidos_storage_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'contenidos'
    AND (storage.foldername(name))[1] = public.mi_institucion_id()::text
    AND public.puede_gestionar_curso(((storage.foldername(name))[2])::uuid)
  );
CREATE POLICY contenidos_storage_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'contenidos'
    AND (storage.foldername(name))[1] = public.mi_institucion_id()::text
    AND public.puede_gestionar_curso(((storage.foldername(name))[2])::uuid)
  )
  WITH CHECK (
    bucket_id = 'contenidos'
    AND (storage.foldername(name))[1] = public.mi_institucion_id()::text
    AND public.puede_gestionar_curso(((storage.foldername(name))[2])::uuid)
  );
CREATE POLICY contenidos_storage_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'contenidos'
    AND (storage.foldername(name))[1] = public.mi_institucion_id()::text
    AND public.puede_gestionar_curso(((storage.foldername(name))[2])::uuid)
  );

CREATE POLICY audios_storage_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'audios-feedback'
    AND (storage.foldername(name))[1] = public.mi_institucion_id()::text
    AND (
      public.puede_gestionar_curso(((storage.foldername(name))[2])::uuid)
      OR (
        (storage.foldername(name))[3] = auth.uid()::text
        AND EXISTS (
          SELECT 1 FROM public.inscripciones i
          WHERE i.estudiante_id = auth.uid()
            AND i.curso_id = ((storage.foldername(name))[2])::uuid
        )
      )
    )
  );
CREATE POLICY audios_storage_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'audios-feedback'
    AND (storage.foldername(name))[1] = public.mi_institucion_id()::text
    AND public.puede_gestionar_curso(((storage.foldername(name))[2])::uuid)
    AND (storage.foldername(name))[3] IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.inscripciones i
      WHERE i.estudiante_id = ((storage.foldername(name))[3])::uuid
        AND i.curso_id = ((storage.foldername(name))[2])::uuid
    )
  );
CREATE POLICY audios_storage_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'audios-feedback'
    AND (storage.foldername(name))[1] = public.mi_institucion_id()::text
    AND public.puede_gestionar_curso(((storage.foldername(name))[2])::uuid)
    AND EXISTS (
      SELECT 1 FROM public.inscripciones i
      WHERE i.estudiante_id = ((storage.foldername(name))[3])::uuid
        AND i.curso_id = ((storage.foldername(name))[2])::uuid
    )
  )
  WITH CHECK (
    bucket_id = 'audios-feedback'
    AND (storage.foldername(name))[1] = public.mi_institucion_id()::text
    AND public.puede_gestionar_curso(((storage.foldername(name))[2])::uuid)
    AND EXISTS (
      SELECT 1 FROM public.inscripciones i
      WHERE i.estudiante_id = ((storage.foldername(name))[3])::uuid
        AND i.curso_id = ((storage.foldername(name))[2])::uuid
    )
  );
CREATE POLICY audios_storage_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'audios-feedback'
    AND (storage.foldername(name))[1] = public.mi_institucion_id()::text
    AND public.puede_gestionar_curso(((storage.foldername(name))[2])::uuid)
    AND EXISTS (
      SELECT 1 FROM public.inscripciones i
      WHERE i.estudiante_id = ((storage.foldername(name))[3])::uuid
        AND i.curso_id = ((storage.foldername(name))[2])::uuid
    )
  );
