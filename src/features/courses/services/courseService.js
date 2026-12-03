import { supabase } from '../../../lib/supabase';

function unavailable() {
  return { ok: false, error: 'El servicio de datos no está configurado.' };
}

export const courseService = {
  async list() {
    if (!supabase) return unavailable();
    const { data, error } = await supabase
      .from('cursos')
      .select(`
        id,titulo,descripcion,icono,color_hex,categoria,duracion_texto,
        estado,publicado,periodo_id,
        inscripciones(id,estudiante_id,estado,progreso_pct),
        curso_docentes(docente_id,rol,usuarios(nombre)),
        modulos(id,titulo,orden,lecciones(id,titulo,orden,tipo,duracion_texto,publicada))
      `)
      .order('titulo');
    return error ? { ok: false, error: error.message } : { ok: true, data: data || [] };
  },

  async get(courseId) {
    if (!supabase) return unavailable();
    const { data, error } = await supabase
      .from('cursos')
      .select(`
        id,titulo,descripcion,estado,publicado,
        modulos(id,titulo,descripcion,orden,
          lecciones(id,titulo,orden,tipo,contenido_texto,archivo_url,
            transcripcion,subtitulos_url,audiodescripcion_url,duracion_texto,publicada))
      `)
      .eq('id', courseId)
      .maybeSingle();
    return error ? { ok: false, error: error.message } : { ok: true, data };
  },

  async create(payload) {
    if (!supabase) return unavailable();
    const { data, error } = await supabase.rpc('sp_crear_curso', {
      p_titulo: payload.title,
      p_descripcion: payload.description || null,
      p_periodo: payload.periodId || null,
    });
    return error ? { ok: false, error: error.message } : { ok: true, data };
  },

  async publish(courseId) {
    if (!supabase) return unavailable();
    const { error } = await supabase.rpc('sp_publicar_curso', { p_curso: courseId });
    return error ? { ok: false, error: error.message } : { ok: true };
  },
};
