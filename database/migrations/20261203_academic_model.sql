-- AccesoEdu 20261203: academic assignments, periods, grading and audit
-- Idempotent migration. Run after 0005_sp_functions_rest.sql.

CREATE TABLE IF NOT EXISTS public.periodos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institucion_id UUID NOT NULL REFERENCES public.instituciones(id) ON DELETE CASCADE,
  nombre VARCHAR(120) NOT NULL,
  inicio DATE NOT NULL,
  fin DATE NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (fin >= inicio)
);
CREATE UNIQUE INDEX IF NOT EXISTS periodos_un_nombre_por_institucion
  ON public.periodos(institucion_id, nombre);

CREATE TABLE IF NOT EXISTS public.curso_docentes (
  curso_id UUID NOT NULL REFERENCES public.cursos(id) ON DELETE CASCADE,
  docente_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  rol VARCHAR(20) NOT NULL DEFAULT 'titular'
    CHECK (rol IN ('titular','auxiliar')),
  asignado_por UUID REFERENCES public.usuarios(id),
  asignado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (curso_id, docente_id)
);

ALTER TABLE public.cursos
  ALTER COLUMN docente_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS periodo_id UUID REFERENCES public.periodos(id);

ALTER TABLE public.inscripciones
  ADD COLUMN IF NOT EXISTS estado VARCHAR(20) NOT NULL DEFAULT 'activa'
    CHECK (estado IN ('activa','retirada','completada')),
  ADD COLUMN IF NOT EXISTS matriculado_por UUID REFERENCES public.usuarios(id),
  ADD COLUMN IF NOT EXISTS periodo_id UUID REFERENCES public.periodos(id);

ALTER TABLE public.actividades
  ADD COLUMN IF NOT EXISTS peso_pct NUMERIC(5,2) NOT NULL DEFAULT 0
    CHECK (peso_pct >= 0 AND peso_pct <= 100);

CREATE TABLE IF NOT EXISTS public.escalas_calificacion (
  institucion_id UUID PRIMARY KEY REFERENCES public.instituciones(id) ON DELETE CASCADE,
  nota_min NUMERIC(7,2) NOT NULL DEFAULT 0,
  nota_max NUMERIC(7,2) NOT NULL DEFAULT 20,
  CHECK (nota_max > nota_min)
);

INSERT INTO public.escalas_calificacion(institucion_id)
SELECT id FROM public.instituciones
ON CONFLICT (institucion_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.materiales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  curso_id UUID NOT NULL REFERENCES public.cursos(id) ON DELETE CASCADE,
  leccion_id UUID REFERENCES public.lecciones(id) ON DELETE CASCADE,
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN (
    'texto','imagen','audio','video','documento','youtube','enlace'
  )),
  titulo VARCHAR(200) NOT NULL,
  descripcion TEXT,
  url TEXT,
  ruta_storage TEXT,
  texto_alternativo TEXT,
  subtitulos_url TEXT,
  transcripcion TEXT,
  publicado BOOLEAN NOT NULL DEFAULT FALSE,
  creado_por UUID REFERENCES public.usuarios(id),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.anuncios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  curso_id UUID NOT NULL REFERENCES public.cursos(id) ON DELETE CASCADE,
  autor UUID NOT NULL REFERENCES public.usuarios(id),
  titulo VARCHAR(200) NOT NULL,
  cuerpo TEXT NOT NULL,
  fecha TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.eventos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institucion_id UUID NOT NULL REFERENCES public.instituciones(id) ON DELETE CASCADE,
  curso_id UUID REFERENCES public.cursos(id) ON DELETE CASCADE,
  actividad_id UUID REFERENCES public.actividades(id) ON DELETE CASCADE,
  titulo VARCHAR(200) NOT NULL,
  fecha_limite TIMESTAMPTZ NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.auditoria (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario UUID NOT NULL REFERENCES public.usuarios(id),
  accion VARCHAR(80) NOT NULL,
  entidad VARCHAR(80) NOT NULL,
  entidad_id UUID,
  fecha TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.contenidos DROP CONSTRAINT IF EXISTS contenidos_tipo_check;
ALTER TABLE public.contenidos
  ALTER COLUMN tipo TYPE VARCHAR(20),
  ADD CONSTRAINT contenidos_tipo_check CHECK (
    tipo IN ('texto','imagen','audio','video','documento','youtube','enlace')
  );

ALTER TABLE public.lecciones DROP CONSTRAINT IF EXISTS lecciones_tipo_check;
ALTER TABLE public.lecciones
  ADD CONSTRAINT lecciones_tipo_check CHECK (
    tipo IN ('texto','imagen','audio','video','documento','youtube','enlace')
  );

-- Migrate the legacy single titular assignment.
INSERT INTO public.curso_docentes(curso_id, docente_id, rol, asignado_por, asignado_en)
SELECT c.id, c.docente_id, 'titular', c.docente_id, c.creado_en
FROM public.cursos c
WHERE c.docente_id IS NOT NULL
ON CONFLICT (curso_id, docente_id) DO UPDATE SET rol = 'titular';

-- Keep publication as a lifecycle invariant.
CREATE OR REPLACE FUNCTION public.validar_publicacion_curso()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  IF NEW.estado = 'publicado' AND NEW.publicado THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.curso_docentes cd
      WHERE cd.curso_id = NEW.id AND cd.rol = 'titular'
    ) THEN
      RAISE EXCEPTION 'Un curso publicado debe tener al menos un docente titular.';
    END IF;
  END IF;
  IF NEW.estado = 'archivado' THEN
    NEW.publicado := FALSE;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_validar_publicacion_curso ON public.cursos;
CREATE TRIGGER trg_validar_publicacion_curso
BEFORE INSERT OR UPDATE ON public.cursos
FOR EACH ROW EXECUTE FUNCTION public.validar_publicacion_curso();

CREATE OR REPLACE FUNCTION public.puede_ver_curso(p_curso UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.cursos c
    WHERE c.id = p_curso
      AND c.institucion_id = public.mi_institucion_id()
      AND public.mi_rol() IS NOT NULL
      AND (
        public.mi_rol() = 'admin'
        OR (
          public.mi_rol() = 'docente'
          AND EXISTS (
            SELECT 1 FROM public.curso_docentes cd
            WHERE cd.curso_id = c.id AND cd.docente_id = auth.uid()
          )
        )
        OR (
          public.mi_rol() = 'estudiante'
          AND c.estado = 'publicado'
          AND c.publicado = TRUE
          AND EXISTS (
            SELECT 1 FROM public.inscripciones i
            WHERE i.curso_id = c.id
              AND i.estudiante_id = auth.uid()
              AND i.estado = 'activa'
          )
        )
      )
  )
$$;

CREATE OR REPLACE FUNCTION public.puede_gestionar_curso(p_curso UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.cursos c
    WHERE c.id = p_curso
      AND c.institucion_id = public.mi_institucion_id()
      AND (
        public.mi_rol() = 'admin'
        OR (
          public.mi_rol() = 'docente'
          AND EXISTS (
            SELECT 1 FROM public.curso_docentes cd
            WHERE cd.curso_id = c.id AND cd.docente_id = auth.uid()
          )
        )
      )
  )
$$;

CREATE OR REPLACE FUNCTION public.sp_crear_curso(
  p_titulo TEXT,
  p_descripcion TEXT DEFAULT NULL,
  p_periodo UUID DEFAULT NULL
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_inst UUID;
  v_id UUID;
BEGIN
  IF public.mi_rol() <> 'admin' THEN RAISE EXCEPTION 'Solo un administrador puede crear cursos.'; END IF;
  IF NULLIF(BTRIM(p_titulo),'') IS NULL THEN RAISE EXCEPTION 'El titulo es obligatorio.'; END IF;
  v_inst := public.mi_institucion_id();
  IF p_periodo IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.periodos p WHERE p.id = p_periodo AND p.institucion_id = v_inst
  ) THEN RAISE EXCEPTION 'El periodo no pertenece a la institucion.'; END IF;
  INSERT INTO public.cursos(institucion_id, docente_id, titulo, descripcion, periodo_id)
  VALUES(v_inst, NULL, BTRIM(p_titulo), NULLIF(BTRIM(COALESCE(p_descripcion,'')),''), p_periodo)
  RETURNING id INTO v_id;
  INSERT INTO public.auditoria(usuario, accion, entidad, entidad_id)
  VALUES(auth.uid(), 'crear_curso', 'curso', v_id);
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.sp_asignar_docente(
  p_curso UUID,
  p_docente UUID,
  p_rol TEXT DEFAULT 'titular'
)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_inst UUID;
BEGIN
  IF public.mi_rol() <> 'admin' THEN RAISE EXCEPTION 'Solo un administrador puede asignar docentes.'; END IF;
  IF p_rol NOT IN ('titular','auxiliar') THEN RAISE EXCEPTION 'Rol de asignacion no valido.'; END IF;
  v_inst := public.mi_institucion_id();
  IF NOT EXISTS (
    SELECT 1 FROM public.cursos c
    WHERE c.id = p_curso AND c.institucion_id = v_inst
  ) THEN RAISE EXCEPTION 'El curso no pertenece a la institucion.'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.usuarios u
    WHERE u.id = p_docente AND u.institucion_id = v_inst
      AND u.rol = 'docente' AND u.activo = TRUE
  ) THEN RAISE EXCEPTION 'El docente no pertenece a la institucion.'; END IF;
  INSERT INTO public.curso_docentes(curso_id, docente_id, rol, asignado_por)
  VALUES(p_curso, p_docente, p_rol, auth.uid())
  ON CONFLICT (curso_id, docente_id) DO UPDATE SET rol = EXCLUDED.rol, asignado_por = EXCLUDED.asignado_por;
  UPDATE public.cursos c SET docente_id = p_docente
  WHERE c.id = p_curso AND p_rol = 'titular' AND c.docente_id IS NULL;
  INSERT INTO public.notificaciones(usuario_id, texto, tipo)
  VALUES(p_docente, 'Fuiste asignado a un curso.', 'asignacion');
  INSERT INTO public.auditoria(usuario, accion, entidad, entidad_id)
  VALUES(auth.uid(), 'asignar_docente', 'curso', p_curso);
END;
$$;

CREATE OR REPLACE FUNCTION public.sp_matricular(
  p_curso UUID,
  p_estudiantes UUID[]
)
RETURNS INT LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_inst UUID;
  v_count INT := 0;
  v_estudiante UUID;
  v_max INT;
  v_actual INT;
BEGIN
  IF public.mi_rol() <> 'admin' THEN RAISE EXCEPTION 'Solo un administrador puede matricular.'; END IF;
  v_inst := public.mi_institucion_id();
  IF NOT EXISTS (
    SELECT 1 FROM public.cursos c WHERE c.id = p_curso AND c.institucion_id = v_inst
  ) THEN RAISE EXCEPTION 'El curso no pertenece a la institucion.'; END IF;
  SELECT max_usuarios INTO v_max FROM public.instituciones WHERE id = v_inst;
  SELECT COUNT(*) INTO v_actual FROM public.usuarios
  WHERE institucion_id = v_inst AND activo = TRUE;
  FOREACH v_estudiante IN ARRAY COALESCE(p_estudiantes, ARRAY[]::UUID[]) LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.usuarios u
      WHERE u.id = v_estudiante AND u.institucion_id = v_inst
        AND u.rol = 'estudiante' AND u.activo = TRUE
    ) THEN CONTINUE; END IF;
    IF EXISTS (
      SELECT 1 FROM public.inscripciones i
      WHERE i.curso_id = p_curso
        AND i.estudiante_id = v_estudiante
        AND i.estado = 'activa'
    ) THEN CONTINUE; END IF;
    INSERT INTO public.inscripciones(
      estudiante_id, curso_id, estado, matriculado_por, periodo_id
    )
    SELECT v_estudiante, p_curso, 'activa', auth.uid(),
      (SELECT periodo_id FROM public.cursos WHERE id = p_curso)
    ON CONFLICT (estudiante_id, curso_id) DO UPDATE
      SET estado = CASE
        WHEN public.inscripciones.estado = 'retirada' THEN 'activa'
        ELSE public.inscripciones.estado
      END,
      matriculado_por = EXCLUDED.matriculado_por,
      periodo_id = EXCLUDED.periodo_id;
    IF FOUND THEN
      v_count := v_count + 1;
      INSERT INTO public.notificaciones(usuario_id, texto, tipo)
      VALUES(v_estudiante, 'Fuiste matriculado en un curso.', 'matricula');
    END IF;
  END LOOP;
  INSERT INTO public.auditoria(usuario, accion, entidad, entidad_id)
  VALUES(auth.uid(), 'matricular_estudiantes', 'curso', p_curso);
  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.sp_retirar_estudiante(
  p_curso UUID,
  p_estudiante UUID
)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF public.mi_rol() <> 'admin' THEN RAISE EXCEPTION 'Solo un administrador puede retirar estudiantes.'; END IF;
  UPDATE public.inscripciones i
  SET estado = 'retirada'
  WHERE i.curso_id = p_curso
    AND i.estudiante_id = p_estudiante
    AND EXISTS (
      SELECT 1 FROM public.cursos c
      WHERE c.id = p_curso AND c.institucion_id = public.mi_institucion_id()
    );
  IF NOT FOUND THEN RAISE EXCEPTION 'Matricula no encontrada.'; END IF;
  INSERT INTO public.notificaciones(usuario_id, texto, tipo)
  VALUES(p_estudiante, 'Tu matricula fue retirada.', 'matricula');
  INSERT INTO public.auditoria(usuario, accion, entidad, entidad_id)
  VALUES(auth.uid(), 'retirar_estudiante', 'curso', p_curso);
END;
$$;

CREATE OR REPLACE FUNCTION public.sp_publicar_curso(p_curso UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_titular BOOLEAN;
BEGIN
  IF NOT public.puede_gestionar_curso(p_curso) THEN RAISE EXCEPTION 'Sin permiso.'; END IF;
  SELECT EXISTS (
    SELECT 1 FROM public.curso_docentes cd
    WHERE cd.curso_id = p_curso AND cd.rol = 'titular'
  ) INTO v_titular;
  IF NOT v_titular THEN
    RAISE EXCEPTION 'El curso no puede publicarse sin al menos un docente titular.';
  END IF;
  UPDATE public.cursos
  SET estado = 'publicado', publicado = TRUE
  WHERE id = p_curso;
  INSERT INTO public.auditoria(usuario, accion, entidad, entidad_id)
  VALUES(auth.uid(), 'publicar_curso', 'curso', p_curso);
END;
$$;

CREATE OR REPLACE FUNCTION public.sp_calcular_promedio(
  p_estudiante UUID,
  p_curso UUID
)
RETURNS NUMERIC LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_min NUMERIC;
  v_total NUMERIC := 0;
  v_peso NUMERIC := 0;
  v_inst UUID;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.cursos c
    WHERE c.id = p_curso AND c.institucion_id = public.mi_institucion_id()
  ) THEN RAISE EXCEPTION 'Sin permiso.'; END IF;
  IF public.mi_rol() = 'estudiante' AND p_estudiante <> auth.uid()
  THEN RAISE EXCEPTION 'Solo puedes consultar tu propio promedio.'; END IF;
  IF public.mi_rol() = 'docente' AND NOT public.puede_gestionar_curso(p_curso)
  THEN RAISE EXCEPTION 'Sin permiso.'; END IF;
  SELECT c.institucion_id INTO v_inst FROM public.cursos c WHERE c.id = p_curso;
  SELECT COALESCE(SUM(a.peso_pct * e.nota) / NULLIF(SUM(a.peso_pct),0),0)
  INTO v_total
  FROM public.entregas e
  JOIN public.actividades a ON a.id = e.actividad_id
  WHERE e.estudiante_id = p_estudiante
    AND e.estado = 'calificada'
    AND a.curso_id = p_curso
    AND e.nota IS NOT NULL
    AND a.peso_pct > 0;
  SELECT SUM(peso_pct) INTO v_peso
  FROM public.actividades
  WHERE curso_id = p_curso AND publicado = TRUE;
  IF COALESCE(v_peso,0) <> 100 THEN
    RAISE EXCEPTION 'Los pesos publicados del curso deben sumar 100 %%.';
  END IF;
  RETURN ROUND(COALESCE(v_total,0),2);
END;
$$;

REVOKE ALL ON FUNCTION public.sp_crear_curso(TEXT,TEXT,UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.sp_asignar_docente(UUID,UUID,TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.sp_matricular(UUID,UUID[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.sp_retirar_estudiante(UUID,UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.sp_publicar_curso(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.sp_calcular_promedio(UUID,UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sp_crear_curso(TEXT,TEXT,UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.sp_asignar_docente(UUID,UUID,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.sp_matricular(UUID,UUID[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.sp_retirar_estudiante(UUID,UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.sp_publicar_curso(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.sp_calcular_promedio(UUID,UUID) TO authenticated;

-- Legacy direct enrollment is disabled: an administrator must manage matriculation.
CREATE OR REPLACE FUNCTION public.sp_inscribir_estudiante(
  p_curso UUID, p_estudiante UUID DEFAULT auth.uid()
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'La matricula la administra el director de la institucion.';
END;
$$;
REVOKE ALL ON FUNCTION public.sp_inscribir_estudiante(UUID,UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sp_inscribir_estudiante(UUID,UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.sp_calificar_entrega(
  p_entrega UUID, p_nota NUMERIC, p_comentario TEXT, p_audio TEXT DEFAULT NULL
)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_estudiante UUID;
  v_inst UUID;
  v_min NUMERIC;
  v_max NUMERIC;
BEGIN
  SELECT e.estudiante_id, c.institucion_id
  INTO v_estudiante, v_inst
  FROM public.entregas e
  JOIN public.actividades a ON a.id = e.actividad_id
  JOIN public.cursos c ON c.id = a.curso_id
  WHERE e.id = p_entrega
    AND public.puede_gestionar_curso(a.curso_id)
  FOR UPDATE OF e;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sin permiso.'; END IF;
  SELECT s.nota_min, s.nota_max
  INTO v_min, v_max
  FROM public.escalas_calificacion s
  WHERE s.institucion_id = (
    SELECT c.institucion_id
    FROM public.entregas e
    JOIN public.actividades a ON a.id = e.actividad_id
    JOIN public.cursos c ON c.id = a.curso_id
    WHERE e.id = p_entrega
  );
  IF v_min IS NULL THEN
    v_min := 0;
    v_max := 20;
  END IF;
  IF p_nota IS NULL OR p_nota < v_min OR p_nota > v_max THEN
    RAISE EXCEPTION 'Nota fuera de la escala configurada (%-%)', v_min, v_max;
  END IF;
  UPDATE public.entregas
  SET nota=p_nota, comentario=NULLIF(p_comentario,''),
      comentario_audio_url=NULLIF(p_audio,''), estado='calificada', calificada_en=NOW()
  WHERE id=p_entrega;
  INSERT INTO public.notificaciones(usuario_id,texto,tipo)
  VALUES(v_estudiante,'Tu entrega fue calificada.','calificacion');
END;
$$;
REVOKE ALL ON FUNCTION public.sp_calificar_entrega(UUID,NUMERIC,TEXT,TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sp_calificar_entrega(UUID,NUMERIC,TEXT,TEXT) TO authenticated;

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
  IF p_tipo IS NULL OR p_tipo NOT IN (
    'texto','imagen','audio','video','documento','youtube','enlace'
  ) THEN RAISE EXCEPTION 'Tipo de contenido no valido.'; END IF;
  IF p_tipo = 'imagen' AND (
    NULLIF(BTRIM(COALESCE(p_texto_alternativo,'')),'') IS NULL
    OR length(BTRIM(p_texto_alternativo)) < 5
  ) THEN RAISE EXCEPTION 'La imagen requiere texto alternativo real.'; END IF;
  IF p_tipo IN ('audio','video','youtube')
     AND NULLIF(BTRIM(COALESCE(p_subtitulos,'')),'') IS NULL
     AND NULLIF(BTRIM(COALESCE(p_transcripcion,'')),'') IS NULL
  THEN RAISE EXCEPTION 'El material requiere subtitulos o transcripcion.'; END IF;
  IF p_tipo = 'enlace' AND NULLIF(BTRIM(COALESCE(p_texto_alternativo,'')),'') IS NULL
  THEN RAISE EXCEPTION 'El enlace requiere una descripcion accesible.'; END IF;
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

-- RLS for the new academic tables.
ALTER TABLE public.periodos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curso_docentes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.escalas_calificacion ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materiales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anuncios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eventos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auditoria ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.periodos, public.curso_docentes, public.escalas_calificacion,
  public.materiales, public.anuncios, public.eventos, public.auditoria
FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE
  public.periodos, public.curso_docentes, public.escalas_calificacion,
  public.materiales, public.anuncios, public.eventos
TO authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE
  public.periodos, public.curso_docentes, public.escalas_calificacion,
  public.materiales, public.anuncios, public.eventos
TO authenticated;
GRANT SELECT, INSERT ON TABLE public.auditoria TO authenticated;

DROP POLICY IF EXISTS cursos_insert_staff ON public.cursos;
DROP POLICY IF EXISTS cursos_insert_admin ON public.cursos;
DROP POLICY IF EXISTS cursos_update_staff ON public.cursos;
DROP POLICY IF EXISTS cursos_delete_staff ON public.cursos;
CREATE POLICY cursos_insert_admin ON public.cursos
  FOR INSERT TO authenticated
  WITH CHECK (
    institucion_id = public.mi_institucion_id()
    AND public.mi_rol() = 'admin'
  );
CREATE POLICY cursos_update_admin ON public.cursos
  FOR UPDATE TO authenticated
  USING (
    institucion_id = public.mi_institucion_id()
    AND public.mi_rol() = 'admin'
  )
  WITH CHECK (
    institucion_id = public.mi_institucion_id()
    AND public.mi_rol() = 'admin'
  );
CREATE POLICY cursos_delete_admin ON public.cursos
  FOR DELETE TO authenticated
  USING (
    institucion_id = public.mi_institucion_id()
    AND public.mi_rol() = 'admin'
  );

DROP POLICY IF EXISTS inscripciones_create_self ON public.inscripciones;
DROP POLICY IF EXISTS inscripciones_create_admin ON public.inscripciones;
CREATE POLICY inscripciones_create_admin ON public.inscripciones
  FOR INSERT TO authenticated
  WITH CHECK (
    public.mi_rol() = 'admin'
    AND EXISTS (
      SELECT 1 FROM public.cursos c
      WHERE c.id = inscripciones.curso_id
        AND c.institucion_id = public.mi_institucion_id()
    )
  );

DROP POLICY IF EXISTS periodos_read_tenant ON public.periodos;
DROP POLICY IF EXISTS periodos_write_admin ON public.periodos;
CREATE POLICY periodos_read_tenant ON public.periodos
  FOR SELECT TO authenticated USING (institucion_id = public.mi_institucion_id());
CREATE POLICY periodos_write_admin ON public.periodos
  FOR ALL TO authenticated
  USING (institucion_id = public.mi_institucion_id() AND public.mi_rol() = 'admin')
  WITH CHECK (institucion_id = public.mi_institucion_id() AND public.mi_rol() = 'admin');

DROP POLICY IF EXISTS curso_docentes_read_tenant ON public.curso_docentes;
DROP POLICY IF EXISTS curso_docentes_write_admin ON public.curso_docentes;
CREATE POLICY curso_docentes_read_tenant ON public.curso_docentes
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.cursos c
      WHERE c.id = curso_docentes.curso_id
        AND c.institucion_id = public.mi_institucion_id()
        AND public.puede_ver_curso(c.id)
    )
  );
CREATE POLICY curso_docentes_write_admin ON public.curso_docentes
  FOR ALL TO authenticated
  USING (
    public.mi_rol() = 'admin'
    AND EXISTS (
      SELECT 1 FROM public.cursos c
      WHERE c.id = curso_docentes.curso_id
        AND c.institucion_id = public.mi_institucion_id()
    )
  )
  WITH CHECK (
    public.mi_rol() = 'admin'
    AND EXISTS (
      SELECT 1 FROM public.cursos c
      WHERE c.id = curso_docentes.curso_id
        AND c.institucion_id = public.mi_institucion_id()
    )
  );

DROP POLICY IF EXISTS escalas_read_tenant ON public.escalas_calificacion;
DROP POLICY IF EXISTS escalas_write_admin ON public.escalas_calificacion;
CREATE POLICY escalas_read_tenant ON public.escalas_calificacion
  FOR SELECT TO authenticated USING (institucion_id = public.mi_institucion_id());
CREATE POLICY escalas_write_admin ON public.escalas_calificacion
  FOR ALL TO authenticated
  USING (institucion_id = public.mi_institucion_id() AND public.mi_rol() = 'admin')
  WITH CHECK (institucion_id = public.mi_institucion_id() AND public.mi_rol() = 'admin');

DROP POLICY IF EXISTS materiales_read_course ON public.materiales;
DROP POLICY IF EXISTS materiales_write_staff ON public.materiales;
CREATE POLICY materiales_read_course ON public.materiales
  FOR SELECT TO authenticated USING (public.puede_ver_curso(curso_id));
CREATE POLICY materiales_write_staff ON public.materiales
  FOR ALL TO authenticated
  USING (public.puede_gestionar_curso(curso_id))
  WITH CHECK (public.puede_gestionar_curso(curso_id));

DROP POLICY IF EXISTS anuncios_read_course ON public.anuncios;
DROP POLICY IF EXISTS anuncios_write_staff ON public.anuncios;
CREATE POLICY anuncios_read_course ON public.anuncios
  FOR SELECT TO authenticated USING (public.puede_ver_curso(curso_id));
CREATE POLICY anuncios_write_staff ON public.anuncios
  FOR ALL TO authenticated
  USING (public.puede_gestionar_curso(curso_id))
  WITH CHECK (public.puede_gestionar_curso(curso_id));

DROP POLICY IF EXISTS eventos_read_tenant ON public.eventos;
DROP POLICY IF EXISTS eventos_write_staff ON public.eventos;
CREATE POLICY eventos_read_tenant ON public.eventos
  FOR SELECT TO authenticated
  USING (
    institucion_id = public.mi_institucion_id()
    AND (curso_id IS NULL OR public.puede_ver_curso(curso_id))
  );
CREATE POLICY eventos_write_staff ON public.eventos
  FOR ALL TO authenticated
  USING (
    institucion_id = public.mi_institucion_id()
    AND (curso_id IS NULL OR public.puede_gestionar_curso(curso_id))
  )
  WITH CHECK (
    institucion_id = public.mi_institucion_id()
    AND (curso_id IS NULL OR public.puede_gestionar_curso(curso_id))
  );

DROP POLICY IF EXISTS auditoria_read_admin ON public.auditoria;
DROP POLICY IF EXISTS auditoria_insert_admin ON public.auditoria;
CREATE POLICY auditoria_read_admin ON public.auditoria
  FOR SELECT TO authenticated
  USING (
    public.mi_rol() = 'admin'
    AND EXISTS (
      SELECT 1 FROM public.usuarios u
      WHERE u.id = auditoria.usuario
        AND u.institucion_id = public.mi_institucion_id()
    )
  );
CREATE POLICY auditoria_insert_admin ON public.auditoria
  FOR INSERT TO authenticated
  WITH CHECK (
    usuario = auth.uid()
    AND public.mi_rol() = 'admin'
  );

NOTIFY pgrst, 'reload schema';
