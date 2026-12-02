-- ============================================================
-- AccesoEdu — PostgreSQL / Supabase
-- Ejecutar en: Supabase → SQL Editor → New query
-- ============================================================

-- ── EXTENSIONES ──────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── INSTITUCIONES ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS instituciones (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre      VARCHAR(150) NOT NULL,
  slug        VARCHAR(80)  NOT NULL UNIQUE,
  plan        VARCHAR(20)  NOT NULL DEFAULT 'basico' CHECK (plan IN ('basico','profesional','enterprise')),
  max_usuarios INT         NOT NULL DEFAULT 150,
  activa      BOOLEAN      NOT NULL DEFAULT TRUE,
  creado_en   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ── USUARIOS (extiende auth.users de Supabase) ───────────────
-- Supabase Auth maneja email/password. Esta tabla guarda el perfil.
CREATE TABLE IF NOT EXISTS usuarios (
  id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  institucion_id  UUID        NOT NULL REFERENCES instituciones(id) ON DELETE CASCADE,
  nombre          VARCHAR(100) NOT NULL,
  rol             VARCHAR(20)  NOT NULL DEFAULT 'estudiante' CHECK (rol IN ('estudiante','docente','admin')),
  avatar_url      TEXT,
  activo          BOOLEAN      NOT NULL DEFAULT TRUE,
  creado_en       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Crear perfiles al registrarse. El rol nunca se toma desde datos enviados por el cliente.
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

-- ── PREFERENCIAS DE ACCESIBILIDAD ────────────────────────────
CREATE TABLE IF NOT EXISTS preferencias_accesibilidad (
  usuario_id          UUID PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
  tamano_fuente_pct   INT     NOT NULL DEFAULT 100 CHECK (tamano_fuente_pct BETWEEN 100 AND 200),
  contraste           VARCHAR(10) NOT NULL DEFAULT 'normal' CHECK (contraste IN ('normal','alto','oscuro')),
  subtitulos          BOOLEAN NOT NULL DEFAULT FALSE,
  reducir_animaciones BOOLEAN NOT NULL DEFAULT FALSE,
  lector_pantalla     BOOLEAN NOT NULL DEFAULT FALSE,
  actualizado_en      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── CURSOS ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cursos (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  institucion_id  UUID        NOT NULL REFERENCES instituciones(id) ON DELETE CASCADE,
  docente_id      UUID        NOT NULL REFERENCES usuarios(id),
  titulo          VARCHAR(200) NOT NULL,
  descripcion     TEXT,
  icono           VARCHAR(50)  NOT NULL DEFAULT 'BookOpen',
  color_hex       VARCHAR(7)   NOT NULL DEFAULT '#4B2A78',
  categoria       VARCHAR(80),
  duracion_texto  VARCHAR(30),
  publicado       BOOLEAN      NOT NULL DEFAULT FALSE,
  creado_en       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ── INSCRIPCIONES ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS inscripciones (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  estudiante_id   UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  curso_id        UUID NOT NULL REFERENCES cursos(id)   ON DELETE CASCADE,
  progreso_pct    INT  NOT NULL DEFAULT 0 CHECK (progreso_pct BETWEEN 0 AND 100),
  inscrito_en     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (estudiante_id, curso_id)
);

-- ── LECCIONES ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS lecciones (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  curso_id        UUID        NOT NULL REFERENCES cursos(id) ON DELETE CASCADE,
  titulo          VARCHAR(200) NOT NULL,
  orden           INT          NOT NULL DEFAULT 0,
  tipo            VARCHAR(10)  NOT NULL DEFAULT 'texto' CHECK (tipo IN ('texto','audio','video')),
  contenido_texto TEXT,
  archivo_url     TEXT,
  transcripcion   TEXT,
  subtitulos_url  TEXT,
  duracion_texto  VARCHAR(20),
  creado_en       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ── PROGRESO POR LECCIÓN ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS progreso_lecciones (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  estudiante_id   UUID NOT NULL REFERENCES usuarios(id)  ON DELETE CASCADE,
  leccion_id      UUID NOT NULL REFERENCES lecciones(id) ON DELETE CASCADE,
  completada      BOOLEAN     NOT NULL DEFAULT FALSE,
  completada_en   TIMESTAMPTZ,
  UNIQUE (estudiante_id, leccion_id)
);

-- ── CUESTIONARIOS ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cuestionarios (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  curso_id        UUID        NOT NULL REFERENCES cursos(id) ON DELETE CASCADE,
  titulo          VARCHAR(200) NOT NULL,
  tiempo_extra_pct INT         NOT NULL DEFAULT 25
);

-- ── PREGUNTAS ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS preguntas (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cuestionario_id UUID NOT NULL REFERENCES cuestionarios(id) ON DELETE CASCADE,
  enunciado       TEXT NOT NULL,
  orden           INT  NOT NULL DEFAULT 0
);

-- ── OPCIONES DE RESPUESTA ────────────────────────────────────
CREATE TABLE IF NOT EXISTS opciones (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pregunta_id UUID    NOT NULL REFERENCES preguntas(id) ON DELETE CASCADE,
  letra       CHAR(1) NOT NULL,
  texto       TEXT    NOT NULL,
  es_correcta BOOLEAN NOT NULL DEFAULT FALSE
);

-- ── INTENTOS DE CUESTIONARIO ─────────────────────────────────
CREATE TABLE IF NOT EXISTS intentos_cuestionario (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  estudiante_id   UUID NOT NULL REFERENCES usuarios(id)      ON DELETE CASCADE,
  cuestionario_id UUID NOT NULL REFERENCES cuestionarios(id) ON DELETE CASCADE,
  puntaje_pct     INT  NOT NULL DEFAULT 0,
  aprobado        BOOLEAN NOT NULL DEFAULT FALSE,
  respuestas      JSONB,
  realizado_en    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── NOTIFICACIONES ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notificaciones (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  usuario_id  UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  texto       TEXT NOT NULL,
  leida       BOOLEAN     NOT NULL DEFAULT FALSE,
  creado_en   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── ÍNDICES ──────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_usuarios_institucion   ON usuarios(institucion_id);
CREATE INDEX IF NOT EXISTS idx_cursos_institucion     ON cursos(institucion_id);
CREATE INDEX IF NOT EXISTS idx_inscripciones_est      ON inscripciones(estudiante_id);
CREATE INDEX IF NOT EXISTS idx_lecciones_curso        ON lecciones(curso_id, orden);
CREATE INDEX IF NOT EXISTS idx_progreso_est           ON progreso_lecciones(estudiante_id);
CREATE INDEX IF NOT EXISTS idx_notif_usuario          ON notificaciones(usuario_id, leida);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================

ALTER TABLE instituciones              ENABLE ROW LEVEL SECURITY;
ALTER TABLE usuarios                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE preferencias_accesibilidad ENABLE ROW LEVEL SECURITY;
ALTER TABLE cursos                     ENABLE ROW LEVEL SECURITY;
ALTER TABLE inscripciones              ENABLE ROW LEVEL SECURITY;
ALTER TABLE lecciones                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE progreso_lecciones         ENABLE ROW LEVEL SECURITY;
ALTER TABLE cuestionarios              ENABLE ROW LEVEL SECURITY;
ALTER TABLE preguntas                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE opciones                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE intentos_cuestionario      ENABLE ROW LEVEL SECURITY;
ALTER TABLE notificaciones             ENABLE ROW LEVEL SECURITY;

-- Función auxiliar: obtener institucion_id del usuario autenticado
CREATE OR REPLACE FUNCTION mi_institucion_id()
RETURNS UUID LANGUAGE sql STABLE AS $$
  SELECT institucion_id FROM usuarios WHERE id = auth.uid()
$$;

-- Función auxiliar: obtener rol del usuario autenticado
CREATE OR REPLACE FUNCTION mi_rol()
RETURNS TEXT LANGUAGE sql STABLE AS $$
  SELECT rol FROM usuarios WHERE id = auth.uid()
$$;

-- ── POLÍTICAS: usuarios ──────────────────────────────────────
-- Cada usuario ve solo los de su institución
CREATE POLICY "usuarios_select" ON usuarios FOR SELECT
  USING (institucion_id = mi_institucion_id());

-- Solo admin puede insertar/actualizar usuarios de su institución
CREATE POLICY "usuarios_insert" ON usuarios FOR INSERT
  WITH CHECK (institucion_id = mi_institucion_id() AND mi_rol() = 'admin');

CREATE POLICY "usuarios_update" ON usuarios FOR UPDATE
  USING (institucion_id = mi_institucion_id() AND mi_rol() = 'admin');

-- ── POLÍTICAS: preferencias_accesibilidad ───────────────────
CREATE POLICY "prefs_select" ON preferencias_accesibilidad FOR SELECT
  USING (usuario_id = auth.uid());

CREATE POLICY "prefs_upsert" ON preferencias_accesibilidad FOR ALL
  USING (usuario_id = auth.uid())
  WITH CHECK (usuario_id = auth.uid());

-- ── POLÍTICAS: cursos ────────────────────────────────────────
CREATE POLICY "cursos_select" ON cursos FOR SELECT
  USING (institucion_id = mi_institucion_id() AND (publicado = TRUE OR docente_id = auth.uid() OR mi_rol() IN ('admin','docente')));

CREATE POLICY "cursos_insert" ON cursos FOR INSERT
  WITH CHECK (institucion_id = mi_institucion_id() AND mi_rol() IN ('docente','admin'));

CREATE POLICY "cursos_update" ON cursos FOR UPDATE
  USING (institucion_id = mi_institucion_id() AND (docente_id = auth.uid() OR mi_rol() = 'admin'));

-- ── POLÍTICAS: inscripciones ─────────────────────────────────
CREATE POLICY "inscripciones_select" ON inscripciones FOR SELECT
  USING (estudiante_id = auth.uid() OR mi_rol() IN ('docente','admin'));

CREATE POLICY "inscripciones_insert" ON inscripciones FOR INSERT
  WITH CHECK (estudiante_id = auth.uid());

CREATE POLICY "inscripciones_update" ON inscripciones FOR UPDATE
  USING (estudiante_id = auth.uid() OR mi_rol() IN ('docente','admin'));

-- ── POLÍTICAS: lecciones ─────────────────────────────────────
CREATE POLICY "lecciones_select" ON lecciones FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM cursos c
      WHERE c.id = lecciones.curso_id
        AND c.institucion_id = mi_institucion_id()
    )
  );

CREATE POLICY "lecciones_write" ON lecciones FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM cursos c
      WHERE c.id = lecciones.curso_id
        AND (c.docente_id = auth.uid() OR mi_rol() = 'admin')
    )
  );

-- ── POLÍTICAS: progreso_lecciones ───────────────────────────
CREATE POLICY "progreso_select" ON progreso_lecciones FOR SELECT
  USING (estudiante_id = auth.uid() OR mi_rol() IN ('docente','admin'));

CREATE POLICY "progreso_upsert" ON progreso_lecciones FOR ALL
  USING (estudiante_id = auth.uid())
  WITH CHECK (estudiante_id = auth.uid());

-- ── POLÍTICAS: cuestionarios / preguntas / opciones ─────────
CREATE POLICY "cuest_select" ON cuestionarios FOR SELECT
  USING (EXISTS (SELECT 1 FROM cursos c WHERE c.id = cuestionarios.curso_id AND c.institucion_id = mi_institucion_id()));

CREATE POLICY "preguntas_select" ON preguntas FOR SELECT
  USING (EXISTS (SELECT 1 FROM cuestionarios q JOIN cursos c ON c.id = q.curso_id WHERE q.id = preguntas.cuestionario_id AND c.institucion_id = mi_institucion_id()));

CREATE POLICY "opciones_select" ON opciones FOR SELECT
  USING (EXISTS (SELECT 1 FROM preguntas p JOIN cuestionarios q ON q.id = p.cuestionario_id JOIN cursos c ON c.id = q.curso_id WHERE p.id = opciones.pregunta_id AND c.institucion_id = mi_institucion_id()));

-- ── POLÍTICAS: intentos ──────────────────────────────────────
CREATE POLICY "intentos_select" ON intentos_cuestionario FOR SELECT
  USING (estudiante_id = auth.uid() OR mi_rol() IN ('docente','admin'));

CREATE POLICY "intentos_insert" ON intentos_cuestionario FOR INSERT
  WITH CHECK (estudiante_id = auth.uid());

-- ── POLÍTICAS: notificaciones ────────────────────────────────
CREATE POLICY "notif_select" ON notificaciones FOR SELECT
  USING (usuario_id = auth.uid());

CREATE POLICY "notif_update" ON notificaciones FOR UPDATE
  USING (usuario_id = auth.uid());

-- ============================================================
-- DATOS DE EJEMPLO
-- ============================================================

INSERT INTO instituciones (id, nombre, slug, plan, max_usuarios) VALUES
  ('00000000-0000-0000-0000-000000000001', 'Universidad Nacional', 'uni-nacional', 'enterprise', 150),
  ('00000000-0000-0000-0000-000000000002', 'Instituto Tecnológico', 'inst-tec', 'profesional', 50)
ON CONFLICT DO NOTHING;

-- NOTA: Los usuarios se crean primero en Supabase Auth (Dashboard → Authentication → Users)
-- y luego se insertan aquí con el mismo UUID que Supabase Auth asigna.
-- Ejemplo (reemplaza los UUIDs con los reales de tu proyecto):
--
-- INSERT INTO usuarios (id, institucion_id, nombre, rol) VALUES
--   ('<uuid-de-auth>', '00000000-0000-0000-0000-000000000001', 'Ana García López', 'estudiante'),
--   ('<uuid-de-auth>', '00000000-0000-0000-0000-000000000001', 'Prof. Carlos Mendoza', 'docente'),
--   ('<uuid-de-auth>', '00000000-0000-0000-0000-000000000001', 'Admin Sistema', 'admin');
