GRANT SELECT ON TABLE public.preferencias_accesibilidad TO service_role;
GRANT UPDATE (
  tamano_fuente_pct, contraste, subtitulos, reducir_animaciones, guia_voz,
  cursor_grande, resaltar_enlaces, regla_lectura, lectura_sin_distracciones,
  actualizado_en
) ON public.preferencias_accesibilidad TO service_role;
