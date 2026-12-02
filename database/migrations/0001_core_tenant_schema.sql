-- AccesoEdu 0001: esquema multi-tenant versionado
-- Idempotente. Ejecutar una sola vez por proyecto en el SQL Editor.
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS public.instituciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre VARCHAR(150) NOT NULL,
  slug VARCHAR(80) NOT NULL UNIQUE,
  plan VARCHAR(20) NOT NULL DEFAULT 'basico' CHECK (plan IN ('basico','profesional','enterprise')),
  max_usuarios INT NOT NULL DEFAULT 150 CHECK (max_usuarios > 0),
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.usuarios (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  institucion_id UUID NOT NULL REFERENCES public.instituciones(id) ON DELETE CASCADE,
  nombre VARCHAR(100) NOT NULL,
  rol VARCHAR(20) NOT NULL DEFAULT 'estudiante' CHECK (rol IN ('estudiante','docente','admin')),
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  debe_cambiar_contrasena BOOLEAN NOT NULL DEFAULT FALSE,
  avatar_url TEXT,
  tipo_discapacidad VARCHAR(100),
  consentimiento_discapacidad BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.suscripciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institucion_id UUID NOT NULL UNIQUE REFERENCES public.instituciones(id) ON DELETE CASCADE,
  plan VARCHAR(20) NOT NULL CHECK (plan IN ('basico','profesional','enterprise')),
  vigencia_desde TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  vigencia_hasta TIMESTAMPTZ,
  renovada_en TIMESTAMPTZ,
  estado VARCHAR(20) NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa','por_vencer','vencida','cancelada'))
);

CREATE TABLE IF NOT EXISTS public.preferencias_accesibilidad (
  usuario_id UUID PRIMARY KEY REFERENCES public.usuarios(id) ON DELETE CASCADE,
  tamano_fuente_pct INT NOT NULL DEFAULT 100 CHECK (tamano_fuente_pct BETWEEN 100 AND 200),
  familia_tipografica VARCHAR(16) NOT NULL DEFAULT 'interfaz',
  contraste VARCHAR(24) NOT NULL DEFAULT 'normal',
  tema VARCHAR(12) NOT NULL DEFAULT 'automatico' CHECK (tema IN ('claro','oscuro','automatico')),
  alto_contraste BOOLEAN NOT NULL DEFAULT FALSE,
  subtitulos BOOLEAN NOT NULL DEFAULT TRUE,
  subtitulos_tamano_pct SMALLINT NOT NULL DEFAULT 100,
  reducir_animaciones BOOLEAN NOT NULL DEFAULT FALSE,
  lector_pantalla BOOLEAN NOT NULL DEFAULT FALSE,
  guia_voz BOOLEAN NOT NULL DEFAULT FALSE,
  interlineado NUMERIC(3,2) NOT NULL DEFAULT 1.50,
  espaciado_letras NUMERIC(4,2) NOT NULL DEFAULT 0,
  espaciado_palabras NUMERIC(4,2) NOT NULL DEFAULT 0,
  espaciado_parrafos NUMERIC(4,2) NOT NULL DEFAULT 2,
  ancho_linea_em SMALLINT NOT NULL DEFAULT 72,
  cursor_grande BOOLEAN NOT NULL DEFAULT FALSE,
  resaltar_enlaces BOOLEAN NOT NULL DEFAULT FALSE,
  regla_lectura BOOLEAN NOT NULL DEFAULT FALSE,
  lectura_sin_distracciones BOOLEAN NOT NULL DEFAULT FALSE,
  velocidad_audio NUMERIC(3,2) NOT NULL DEFAULT 1,
  velocidad_voz NUMERIC(3,2) NOT NULL DEFAULT 1,
  reproduccion_automatica BOOLEAN NOT NULL DEFAULT FALSE,
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cursos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institucion_id UUID NOT NULL REFERENCES public.instituciones(id) ON DELETE CASCADE,
  docente_id UUID NOT NULL REFERENCES public.usuarios(id),
  titulo VARCHAR(200) NOT NULL,
  descripcion TEXT,
  icono VARCHAR(50) NOT NULL DEFAULT 'BookOpen',
  color_hex VARCHAR(7) NOT NULL DEFAULT '#4B2A78',
  categoria VARCHAR(80),
  duracion_texto VARCHAR(30),
  estado VARCHAR(20) NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','publicado','archivado')),
  publicado BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.modulos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  curso_id UUID NOT NULL REFERENCES public.cursos(id) ON DELETE CASCADE,
  titulo VARCHAR(200) NOT NULL,
  descripcion TEXT,
  orden INT NOT NULL DEFAULT 0,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.lecciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  modulo_id UUID REFERENCES public.modulos(id) ON DELETE CASCADE,
  curso_id UUID REFERENCES public.cursos(id) ON DELETE CASCADE,
  titulo VARCHAR(200) NOT NULL,
  orden INT NOT NULL DEFAULT 0,
  tipo VARCHAR(20) NOT NULL DEFAULT 'texto' CHECK (tipo IN ('texto','imagen','audio','video','documento')),
  contenido_texto TEXT,
  archivo_url TEXT,
  transcripcion TEXT,
  subtitulos_url TEXT,
  audiodescripcion_url TEXT,
  duracion_texto VARCHAR(20),
  publicada BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (modulo_id IS NOT NULL OR curso_id IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.contenidos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  leccion_id UUID NOT NULL REFERENCES public.lecciones(id) ON DELETE CASCADE,
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('texto','imagen','audio','video','documento')),
  ruta_storage TEXT,
  url TEXT,
  texto_alternativo TEXT,
  subtitulos_url TEXT,
  transcripcion TEXT,
  audiodescripcion_url TEXT,
  publicado BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.inscripciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  estudiante_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  curso_id UUID NOT NULL REFERENCES public.cursos(id) ON DELETE CASCADE,
  progreso_pct INT NOT NULL DEFAULT 0 CHECK (progreso_pct BETWEEN 0 AND 100),
  inscrito_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (estudiante_id, curso_id)
);

CREATE TABLE IF NOT EXISTS public.progreso_lecciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  estudiante_id UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  leccion_id UUID NOT NULL REFERENCES public.lecciones(id) ON DELETE CASCADE,
  completada BOOLEAN NOT NULL DEFAULT FALSE,
  completada_en TIMESTAMPTZ,
  UNIQUE (estudiante_id, leccion_id)
);
