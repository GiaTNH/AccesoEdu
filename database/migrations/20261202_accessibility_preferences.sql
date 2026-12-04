-- Apply after database/accesoedu_postgres.sql.
-- Adds the accessibility preferences used by the expanded profile.

ALTER TABLE public.preferencias_accesibilidad
  ADD COLUMN IF NOT EXISTS guia_voz BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS familia_tipografica VARCHAR(16) NOT NULL DEFAULT 'interfaz',
  ADD COLUMN IF NOT EXISTS interlineado NUMERIC(3, 2) NOT NULL DEFAULT 1.50
    CHECK (interlineado BETWEEN 1.00 AND 2.50),
  ADD COLUMN IF NOT EXISTS espaciado_letras NUMERIC(4, 2) NOT NULL DEFAULT 0.00
    CHECK (espaciado_letras BETWEEN 0.00 AND 0.50),
  ADD COLUMN IF NOT EXISTS espaciado_palabras NUMERIC(4, 2) NOT NULL DEFAULT 0.00
    CHECK (espaciado_palabras BETWEEN 0.00 AND 1.00),
  ADD COLUMN IF NOT EXISTS espaciado_parrafos NUMERIC(4, 2) NOT NULL DEFAULT 2.00
    CHECK (espaciado_parrafos BETWEEN 0.00 AND 3.00),
  ADD COLUMN IF NOT EXISTS ancho_linea_em SMALLINT NOT NULL DEFAULT 72
    CHECK (ancho_linea_em BETWEEN 45 AND 120),
  ADD COLUMN IF NOT EXISTS cursor_grande BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS resaltar_enlaces BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS regla_lectura BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS lectura_sin_distracciones BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS subtitulos_tamano_pct SMALLINT NOT NULL DEFAULT 100
    CHECK (subtitulos_tamano_pct BETWEEN 75 AND 200),
  ADD COLUMN IF NOT EXISTS velocidad_audio NUMERIC(3, 2) NOT NULL DEFAULT 1.0
    CHECK (velocidad_audio BETWEEN 0.5 AND 2.0),
  ADD COLUMN IF NOT EXISTS velocidad_voz NUMERIC(3, 2) NOT NULL DEFAULT 1.0
    CHECK (velocidad_voz BETWEEN 0.5 AND 2.0),
  ADD COLUMN IF NOT EXISTS voz_nombre TEXT,
  ADD COLUMN IF NOT EXISTS voz_tono NUMERIC(3, 2) NOT NULL DEFAULT 1.0
    CHECK (voz_tono BETWEEN 0.5 AND 2.0),
  ADD COLUMN IF NOT EXISTS voz_volumen NUMERIC(3, 2) NOT NULL DEFAULT 1.0
    CHECK (voz_volumen BETWEEN 0.2 AND 1.0),
  ADD COLUMN IF NOT EXISTS voz_modo VARCHAR(24) NOT NULL DEFAULT 'navigation',
  ADD COLUMN IF NOT EXISTS voz_local BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS reproduccion_automatica BOOLEAN NOT NULL DEFAULT FALSE;

-- Preserve users who previously enabled the option presented as a screen reader.
UPDATE public.preferencias_accesibilidad
SET guia_voz = TRUE
WHERE lector_pantalla = TRUE AND guia_voz = FALSE;

ALTER TABLE public.preferencias_accesibilidad
  ALTER COLUMN subtitulos SET DEFAULT TRUE,
  ALTER COLUMN contraste TYPE VARCHAR(24);

ALTER TABLE public.preferencias_accesibilidad
  DROP CONSTRAINT IF EXISTS preferencias_accesibilidad_contraste_check;

ALTER TABLE public.preferencias_accesibilidad
  ADD CONSTRAINT preferencias_accesibilidad_contraste_check
  CHECK (contraste IN ('normal', 'alto', 'oscuro', 'alto-amarillo', 'daltonismo'));

ALTER TABLE public.preferencias_accesibilidad
  DROP CONSTRAINT IF EXISTS preferencias_accesibilidad_familia_tipografica_check;

ALTER TABLE public.preferencias_accesibilidad
  ADD CONSTRAINT preferencias_accesibilidad_familia_tipografica_check
  CHECK (familia_tipografica IN ('interfaz', 'sistema', 'arial', 'verdana'));
