import { supabase } from '../../../lib/supabase';
import {
  getSubmissionStoragePath,
  isUuid,
  SUBMISSION_STORAGE_PREFIX,
  validateSubmissionFile,
} from './submissionFiles';
import {
  ACTIVITY_ATTACHMENT_PREFIX,
  getActivityAttachmentPath,
  validateActivityAttachment,
} from './activityAttachments';
import { getOptionLetter } from '../utils/questionOptions';

export const activityService = {
  async attachSignedUrls(activities) {
    const results = await Promise.all(activities.map(async activity => {
      const path = getActivityAttachmentPath(activity.archivo_url);
      if (!path) return { ...activity, archivo_signed_url: '' };
      const { data, error } = await supabase.storage
        .from('contenidos')
        .createSignedUrl(path, 3600);
      return error
        ? { ...activity, archivo_signed_url: '', archivo_signed_url_error: error.message }
        : { ...activity, archivo_signed_url: data.signedUrl };
    }));
    const failed = results.find(activity => activity.archivo_signed_url_error);
    return {
      data: results,
      warning: failed ? `No se pudo preparar un archivo adjunto: ${failed.archivo_signed_url_error}` : '',
    };
  },

  async createQuiz(payload) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    if (!payload.courseId || !payload.title?.trim()) {
      return { ok: false, error: 'Completa el curso y el título del cuestionario.' };
    }
    if (!Array.isArray(payload.questions) || payload.questions.length === 0) {
      return { ok: false, error: 'Agrega al menos una pregunta.' };
    }
    const invalid = payload.questions.find(question =>
      !question.text?.trim()
      || !['opcion_unica', 'multiple', 'verdadero_falso', 'texto'].includes(question.type)
      || (question.type !== 'texto' && (!Array.isArray(question.options) || question.options.length < 2))
    );
    if (invalid) return { ok: false, error: 'Revisa el enunciado y las opciones de todas las preguntas.' };

    const quizInsert = await supabase
      .from('cuestionarios')
      .insert({
        curso_id: payload.courseId,
        titulo: payload.title.trim(),
        tiempo_limite_minutos: payload.timeLimitMinutes || null,
        nota_minima_pct: payload.minimumScore ?? 50,
      })
      .select('id')
      .single();
    if (quizInsert.error) return { ok: false, error: quizInsert.error.message };

    for (let index = 0; index < payload.questions.length; index += 1) {
      const question = payload.questions[index];
      const questionInsert = await supabase
        .from('preguntas')
        .insert({
          cuestionario_id: quizInsert.data.id,
          enunciado: question.text.trim(),
          tipo: question.type,
          orden: index,
        })
        .select('id')
        .single();
      if (questionInsert.error) return { ok: false, error: questionInsert.error.message };

      if (question.type !== 'texto') {
        const options = question.options.map((text, optionIndex) => ({
          pregunta_id: questionInsert.data.id,
          letra: getOptionLetter(optionIndex),
          texto: String(text).trim(),
          es_correcta: question.correctLetters
            ? question.correctLetters.includes(getOptionLetter(optionIndex))
            : optionIndex === question.correctIndex,
        })).filter(option => option.texto);
        if (options.length < 2) return { ok: false, error: 'Cada pregunta debe tener al menos dos opciones válidas.' };
        const optionsInsert = await supabase.from('opciones').insert(options);
        if (optionsInsert.error) return { ok: false, error: optionsInsert.error.message };
      }
    }
    return { ok: true, data: quizInsert.data };
  },

  async setQuizExtraTime(studentId, quizId, minutes) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    if (!Number.isInteger(minutes) || minutes < 0) {
      return { ok: false, error: 'El tiempo adicional debe ser un número entero de minutos igual o mayor a cero.' };
    }
    const { error } = await supabase
      .from('tiempos_extra')
      .upsert({ estudiante_id: studentId, cuestionario_id: quizId, minutos_extra: minutes }, { onConflict: 'estudiante_id,cuestionario_id' });
    return error ? { ok: false, error: error.message } : { ok: true };
  },
  async listQuizzes(courseId, quizId) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    let query = supabase
      .from('cuestionarios')
      .select(`
        id,titulo,tiempo_limite_minutos,nota_minima_pct,
        preguntas(id,enunciado,tipo,orden,opciones(id,letra,texto))
      `)
      .eq('curso_id', courseId)
      .order('creado_en', { ascending: true });
    query = quizId ? query.eq('id', quizId) : query.limit(1);
    const { data, error } = await query;
    return error ? { ok: false, error: error.message } : { ok: true, data: data || [] };
  },
  async listQuizzesByCourses(courseIds) {
    if (courseIds.length === 0) return { ok: true, data: [] };
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('cuestionarios')
      .select('id,curso_id,titulo,tiempo_limite_minutos')
      .in('curso_id', courseIds)
      .order('creado_en', { ascending: true });
    return error ? { ok: false, error: error.message } : { ok: true, data: data || [] };
  },
  async getQuizAttempt(quizId, studentId) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('intentos_cuestionario')
      .select('id,puntaje_pct,aprobado,realizado_en')
      .eq('cuestionario_id', quizId)
      .eq('estudiante_id', studentId)
      .order('realizado_en', { ascending: false })
      .limit(1)
      .maybeSingle();
    return error
      ? { ok: false, error: error.message }
      : { ok: true, data: data ? [data] : [] };
  },
  async listByCourse(courseId) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('actividades')
      .select('id,curso_id,tipo,titulo,instrucciones,fecha_limite,publicado,peso_pct,archivo_url')
      .eq('curso_id', courseId)
      .order('fecha_limite', { ascending: true, nullsFirst: false });
    if (error) return { ok: false, error: error.message };
    const signed = await this.attachSignedUrls(data || []);
    return { ok: true, ...signed };
  },

  async listByCourses(courseIds) {
    if (courseIds.length === 0) return { ok: true, data: [] };
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('actividades')
      .select('id,curso_id,tipo,titulo,instrucciones,fecha_limite,publicado,peso_pct,archivo_url,cursos(titulo)')
      .in('curso_id', courseIds)
      .order('fecha_limite', { ascending: true, nullsFirst: false });
    if (error) return { ok: false, error: error.message };
    const signed = await this.attachSignedUrls(data || []);
    return { ok: true, ...signed };
  },

  async create(payload) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const weightPct = payload.weightPct === undefined ? 0 : Number(payload.weightPct);
    if (!Number.isFinite(weightPct) || weightPct < 0 || weightPct > 100) {
      return { ok: false, error: 'El peso de la actividad debe estar entre 0 y 100%.' };
    }
    if (!payload.courseId || !payload.title?.trim() || !['tarea', 'evaluacion'].includes(payload.type)) {
      return { ok: false, error: 'Completa un curso, un título y un tipo de actividad válido.' };
    }
    if (!payload.dueAt || Number.isNaN(new Date(payload.dueAt).getTime())) {
      return { ok: false, error: 'La fecha límite de la actividad no es válida.' };
    }
    if (payload.file) {
      const fileError = validateActivityAttachment(payload.file);
      if (fileError) return { ok: false, error: fileError };
    }
    const { data, error } = await supabase
      .from('actividades')
      .insert({
        curso_id: payload.courseId,
        tipo: payload.type,
        titulo: payload.title.trim(),
        instrucciones: payload.instructions?.trim() || null,
        fecha_limite: payload.dueAt,
        peso_pct: weightPct,
        publicado: true,
      })
      .select('id,curso_id,tipo,titulo,instrucciones,fecha_limite,publicado,peso_pct,archivo_url')
      .single();
    if (error) return { ok: false, error: error.message };
    if (!payload.file) return { ok: true, data };

    const upload = await this.uploadActivityAttachment({
      institutionId: payload.institutionId,
      courseId: payload.courseId,
      activityId: data.id,
      file: payload.file,
    });
    if (!upload.ok) {
      const { error: deleteError } = await supabase.from('actividades').delete().eq('id', data.id);
      return {
        ok: false,
        error: deleteError
          ? `${upload.error} La actividad quedó creada sin adjunto y no se pudo retirar.`
          : upload.error,
      };
    }

    const { data: updated, error: updateError } = await supabase
      .from('actividades')
      .update({ archivo_url: upload.data })
      .eq('id', data.id)
      .select('id,curso_id,tipo,titulo,instrucciones,fecha_limite,publicado,peso_pct,archivo_url')
      .single();
    if (updateError) {
      const cleanup = await this.removeActivityAttachment(upload.data);
      const { error: deleteError } = await supabase.from('actividades').delete().eq('id', data.id);
      return {
        ok: false,
        error: `${updateError.message}${cleanup.ok ? '' : ` No se pudo retirar el adjunto temporal: ${cleanup.error}.`}${deleteError ? ' La actividad quedó creada sin adjunto.' : ''}`,
      };
    }
    return { ok: true, data: updated };
  },

  async update(activityId, payload) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const weightPct = Number(payload.weightPct);
    if (!Number.isFinite(weightPct) || weightPct < 0 || weightPct > 100) {
      return { ok: false, error: 'El peso de la actividad debe estar entre 0 y 100%.' };
    }
    if (!payload.title?.trim() || !['tarea', 'evaluacion'].includes(payload.type)) {
      return { ok: false, error: 'Completa un título y un tipo de actividad válido.' };
    }
    if (!payload.dueAt || Number.isNaN(new Date(payload.dueAt).getTime())) {
      return { ok: false, error: 'La fecha límite de la actividad no es válida.' };
    }
    if (payload.file) {
      const fileError = validateActivityAttachment(payload.file);
      if (fileError) return { ok: false, error: fileError };
    }

    let uploadedReference = '';
    if (payload.file) {
      const upload = await this.uploadActivityAttachment({
        institutionId: payload.institutionId,
        courseId: payload.courseId,
        activityId,
        file: payload.file,
      });
      if (!upload.ok) return upload;
      uploadedReference = upload.data;
    }

    const values = {
      tipo: payload.type,
      titulo: payload.title.trim(),
      instrucciones: payload.instructions?.trim() || null,
      fecha_limite: new Date(payload.dueAt).toISOString(),
      peso_pct: weightPct,
    };
    if (uploadedReference) values.archivo_url = uploadedReference;
    else if (payload.removeAttachment) values.archivo_url = null;

    const { data, error } = await supabase
      .from('actividades')
      .update(values)
      .eq('id', activityId)
      .select('id')
      .maybeSingle();
    if (error || !data) {
      const cleanup = uploadedReference ? await this.removeActivityAttachment(uploadedReference) : { ok: true };
      return {
        ok: false,
        error: `${error?.message || 'No se encontró la actividad o no tienes permiso para editarla.'}${cleanup.ok ? '' : ` No se pudo retirar el adjunto temporal: ${cleanup.error}`}`,
      };
    }

    const previousPath = payload.previousAttachment || '';
    if (previousPath && (uploadedReference || payload.removeAttachment)) {
      const cleanup = await this.removeActivityAttachment(previousPath);
      if (!cleanup.ok) {
        return { ok: true, warning: `La actividad se actualizó, pero no se pudo retirar el archivo anterior: ${cleanup.error}` };
      }
    }
    return { ok: true };
  },

  async uploadActivityAttachment({ institutionId, courseId, activityId, file }) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const fileError = validateActivityAttachment(file);
    if (fileError) return { ok: false, error: fileError };
    if (![institutionId, courseId, activityId].every(isUuid)) {
      return { ok: false, error: 'Falta información válida de la institución, curso o actividad.' };
    }
    const originalName = String(file.name || '').split(/[\\/]/).pop();
    const safeName = originalName.replace(/[^\w.-]+/g, '_').slice(-120);
    if (!safeName) return { ok: false, error: 'El nombre del archivo no es válido.' };
    const path = `${institutionId}/${courseId}/actividades/${activityId}/${crypto.randomUUID()}-${safeName}`;
    const { error } = await supabase.storage
      .from('contenidos')
      .upload(path, file, { contentType: file.type || undefined, upsert: false });
    return error
      ? { ok: false, error: error.message }
      : { ok: true, data: `${ACTIVITY_ATTACHMENT_PREFIX}${path}` };
  },

  async removeActivityAttachment(reference) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const path = getActivityAttachmentPath(reference);
    if (!path) return { ok: false, error: 'La referencia del archivo adjunto no es válida.' };
    const { error } = await supabase.storage.from('contenidos').remove([path]);
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async publish(activityId) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('actividades')
      .update({ publicado: true })
      .eq('id', activityId)
      .select('id')
      .maybeSingle();
    if (error) return { ok: false, error: error.message };
    if (!data) return { ok: false, error: 'No se encontró la actividad o no tienes permiso para publicarla.' };
    return { ok: true };
  },

  async uploadSubmissionFile({ institutionId, courseId, userId, activityId, file }) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const fileError = validateSubmissionFile(file);
    if (fileError) return { ok: false, error: fileError };
    if (![institutionId, courseId, userId, activityId].every(isUuid)) {
      return { ok: false, error: 'Falta información válida del curso o de la cuenta para guardar el archivo.' };
    }

    const originalName = String(file.name || '').split(/[\\/]/).pop();
    const safeName = originalName.replace(/[^\w.-]+/g, '_').slice(-120);
    if (!safeName) return { ok: false, error: 'El nombre del archivo no es válido.' };
    const path = `${institutionId}/${courseId}/${userId}/${activityId}/${crypto.randomUUID()}-${safeName}`;
    const { error } = await supabase.storage
      .from('entregas')
      .upload(path, file, { contentType: file.type, upsert: false });
    if (error) {
      const message = error.message === 'Bucket not found'
        ? 'No está configurado el almacenamiento privado de entregas. Ejecuta database/migrations/20261203_submission_storage.sql en Supabase.'
        : error.message;
      return { ok: false, error: message };
    }
    return { ok: true, data: `${SUBMISSION_STORAGE_PREFIX}${path}` };
  },

  async removeSubmissionFile(reference) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const path = getSubmissionStoragePath(reference);
    if (!path) return { ok: false, error: 'La referencia del archivo de entrega no es válida.' };
    const { error } = await supabase.storage.from('entregas').remove([path]);
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async submit(activityId, respuestas, options = {}) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const uploadOptions = typeof options === 'object' && options ? options : {};
    const previousFilePath = typeof options === 'string'
      ? options
      : uploadOptions.previousFilePath || null;
    let archivoUrl = previousFilePath;
    let uploadedFileReference = '';

    if (uploadOptions.file) {
      const upload = await this.uploadSubmissionFile({
        ...uploadOptions,
        activityId,
      });
      if (!upload.ok) return upload;
      uploadedFileReference = upload.data;
      archivoUrl = uploadedFileReference;
    }

    const { data, error } = await supabase.rpc('sp_registrar_entrega', {
      p_actividad: activityId,
      p_respuestas: respuestas,
      p_archivo: archivoUrl,
    });
    if (error) {
      if (!uploadedFileReference) return { ok: false, error: error.message };
      const cleanup = await this.removeSubmissionFile(uploadedFileReference);
      return {
        ok: false,
        error: cleanup.ok
          ? error.message
          : `${error.message} No se pudo retirar el archivo temporal: ${cleanup.error}`,
      };
    }

    const previousPath = getSubmissionStoragePath(previousFilePath);
    if (uploadedFileReference && previousPath) {
      const cleanup = await this.removeSubmissionFile(previousFilePath);
      if (!cleanup.ok) {
        return {
          ok: true,
          data,
          warning: `La entrega se guardó, pero no se pudo retirar el archivo anterior: ${cleanup.error}`,
        };
      }
    }
    return { ok: true, data };
  },

  async submitQuiz(quizId, respuestas) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase.rpc('sp_registrar_intento_cuestionario', {
      p_cuestionario: quizId,
      p_respuestas: respuestas,
    });
    return error ? { ok: false, error: error.message } : { ok: true, data };
  },
};
