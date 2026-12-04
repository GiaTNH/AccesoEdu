import { supabase } from '../../../lib/supabase';
import {
  getSubmissionExternalUrl,
  getSubmissionStoragePath,
} from '../../actividades/services/submissionFiles';

export const gradeService = {
  async listDeliveries(_courseId) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const query = supabase
      .from('entregas')
      .select('id,actividad_id,estado,nota,comentario,comentario_audio_url,enviada_en,calificada_en,calificado_por,estudiante_id,respuestas,archivo_url,usuarios:usuarios!entregas_estudiante_id_fkey(nombre),calificador:usuarios!entregas_calificado_por_fkey(nombre),actividades(id,titulo,peso_pct,curso_id,cursos(titulo))')
      .order('enviada_en', { ascending: false });
    const { data, error } = await query;
    if (error) return { ok: false, error: error.message };

    const deliveries = data || [];
    const paths = [...new Set(deliveries
      .map(delivery => getSubmissionStoragePath(delivery.archivo_url))
      .filter(Boolean))];
    const signedUrls = new Map();
    let warning = '';
    if (paths.length) {
      const { data: signedFiles, error: signingError } = await supabase.storage
        .from('entregas')
        .createSignedUrls(paths, 3600);
      if (signingError) {
        warning = `No se pudieron abrir algunos archivos de entrega: ${signingError.message}`;
      } else {
        for (const signedFile of signedFiles || []) {
          if (signedFile.signedUrl) signedUrls.set(signedFile.path, signedFile.signedUrl);
          if (signedFile.error && !warning) {
            warning = `No se pudo abrir un archivo de entrega: ${signedFile.error.message || signedFile.error}`;
          }
        }
      }
    }

    return {
      ok: true,
      data: deliveries.map(delivery => {
        const path = getSubmissionStoragePath(delivery.archivo_url);
        return {
          ...delivery,
          archivo_signed_url: path
            ? signedUrls.get(path) || ''
            : getSubmissionExternalUrl(delivery.archivo_url),
        };
      }),
      warning,
    };
  },

  async listQuizAttempts() {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('intentos_cuestionario')
      .select('id,estudiante_id,cuestionario_id,puntaje_pct,aprobado,respuestas,realizado_en,usuarios(nombre),cuestionarios(titulo,curso_id,cursos(titulo))')
      .order('realizado_en', { ascending: false });
    return error ? { ok: false, error: error.message } : { ok: true, data: data || [] };
  },

  async getScale() {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('escalas_calificacion')
      .select('nota_min,nota_max')
      .maybeSingle();
    return error
      ? { ok: false, error: error.message }
      : { ok: true, data: data || { nota_min: 0, nota_max: 20 } };
  },

  async grade(deliveryId, note, comment, audioUrl = null) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { error } = await supabase.rpc('sp_calificar_entrega', {
      p_entrega: deliveryId,
      p_nota: note,
      p_comentario: comment,
      p_audio: audioUrl,
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async average(studentId, courseId) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase.rpc('sp_calcular_promedio', {
      p_estudiante: studentId,
      p_curso: courseId,
    });
    return error ? { ok: false, error: error.message } : { ok: true, data };
  },
};
