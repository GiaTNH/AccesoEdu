-- AccesoEdu 0002: evaluaciones, entregas, soporte y consentimiento

CREATE TABLE IF NOT EXISTS public.cuestionarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  curso_id UUID NOT NULL REFERENCES public.cursos(id) ON DELETE CASCADE,
  titulo VARCHAR(200) NOT NULL,
  tiempo_limite_minutos INT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.preguntas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cuestionario_id UUID NOT NULL REFERENCES public.cuestionarios(id) ON DELETE CASCADE,
  enunciado TEXT NOT NULL,
  tipo VARCHAR(20) NOT NULL DEFAULT 'opcion_unica' CHECK (tipo IN ('opcion_unica','multiple','verdadero_falso','texto')),
  orden INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.opciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pregunta_id UUID NOT NULL REFERENCES public.preguntas(id) ON DELETE CASCADE,
  letra VARCHAR(4),
  texto TEXT NOT NULL,
  es_correcta BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS public.tiempos_extra (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  estudiante_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  cuestionario_id UUID NOT NULL REFERENCES public.cuestionarios(id) ON DELETE CASCADE,
  minutos_extra INT NOT NULL CHECK (minutos_extra >= 0),
  UNIQUE (estudiante_id, cuestionario_id)
);

CREATE TABLE IF NOT EXISTS public.actividades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  curso_id UUID NOT NULL REFERENCES public.cursos(id) ON DELETE CASCADE,
  titulo VARCHAR(200) NOT NULL,
  instrucciones TEXT,
  fecha_limite TIMESTAMPTZ,
  publicado BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.entregas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actividad_id UUID NOT NULL REFERENCES public.actividades(id) ON DELETE CASCADE,
  estudiante_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  respuestas JSONB NOT NULL DEFAULT '{}'::jsonb,
  archivo_url TEXT,
  estado VARCHAR(20) NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','enviada','calificada')),
  nota NUMERIC(5,2),
  comentario TEXT,
  comentario_audio_url TEXT,
  enviada_en TIMESTAMPTZ,
  calificada_en TIMESTAMPTZ,
  UNIQUE (actividad_id, estudiante_id)
);

CREATE TABLE IF NOT EXISTS public.comentarios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entrega_id UUID NOT NULL REFERENCES public.entregas(id) ON DELETE CASCADE,
  autor_id UUID NOT NULL REFERENCES public.usuarios(id),
  texto TEXT,
  audio_url TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (BTRIM(COALESCE(texto,'')) <> '' OR audio_url IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.notificaciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  texto TEXT NOT NULL,
  tipo VARCHAR(40) NOT NULL DEFAULT 'general',
  leida BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reportes_soporte (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institucion_id UUID NOT NULL REFERENCES public.instituciones(id) ON DELETE CASCADE,
  usuario_id UUID REFERENCES public.usuarios(id) ON DELETE SET NULL,
  tipo VARCHAR(30) NOT NULL DEFAULT 'accesibilidad',
  asunto VARCHAR(200) NOT NULL,
  descripcion TEXT NOT NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'abierto' CHECK (estado IN ('abierto','en_proceso','resuelto','cerrado')),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.consentimientos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  tipo VARCHAR(50) NOT NULL,
  otorgado BOOLEAN NOT NULL DEFAULT FALSE,
  version VARCHAR(20) NOT NULL,
  registrado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revocado_en TIMESTAMPTZ,
  UNIQUE (usuario_id, tipo, version)
);
