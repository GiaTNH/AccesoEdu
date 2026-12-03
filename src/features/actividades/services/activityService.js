import { supabase } from '../../../lib/supabase';

export const activityService = {
  async listQuizzes(courseId) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('cuestionarios')
      .select(`
        id,titulo,tiempo_limite_minutos,
        preguntas(id,enunciado,tipo,orden,opciones(id,letra,texto,es_correcta))
      `)
      .eq('curso_id', courseId)
      .order('creado_en', { ascending: true })
      .limit(1);
    return error ? { ok: false, error: error.message } : { ok: true, data: data || [] };
  },
  async listByCourse(courseId) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('actividades')
      .select('id,titulo,instrucciones,fecha_limite,publicado,peso_pct')
      .eq('curso_id', courseId)
      .order('fecha_limite', { ascending: true, nullsFirst: false });
    return error ? { ok: false, error: error.message } : { ok: true, data: data || [] };
  },

  async submit(activityId, respuestas, archivoUrl = null) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase.rpc('sp_registrar_entrega', {
      p_actividad: activityId,
      p_respuestas: respuestas,
      p_archivo: archivoUrl,
    });
    return error ? { ok: false, error: error.message } : { ok: true, data };
  },
};
