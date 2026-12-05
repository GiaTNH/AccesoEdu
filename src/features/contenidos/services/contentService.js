import { supabase } from '../../../lib/supabase';

const STORAGE_REFERENCE_PREFIX = 'storage://contenidos/';
const MAX_SUBTITLE_BYTES = 5 * 1024 * 1024;

function getStoredSubtitlePath(reference) {
  if (typeof reference !== 'string' || !reference.startsWith(STORAGE_REFERENCE_PREFIX)) return '';
  const path = reference.slice(STORAGE_REFERENCE_PREFIX.length);
  return path && !path.includes('\\') && !path.split('/').includes('..') ? path : '';
}

async function createSignedUrl(path) {
  return supabase.storage.from('contenidos').createSignedUrl(path, 3600);
}

export const contentService = {
  async listByCourse(courseId, includeDrafts = false) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    let query = supabase
      .from('materiales')
      .select('id,curso_id,tipo,titulo,descripcion,url,ruta_storage,texto_alternativo,subtitulos_url,transcripcion,publicado,creado_en')
      .eq('curso_id', courseId)
      .order('creado_en', { ascending: false });
    if (!includeDrafts) query = query.eq('publicado', true);
    const { data, error } = await query;
    if (error) return { ok: false, error: error.message };

    const materials = await Promise.all((data || []).map(async material => {
      const subtitlePath = getStoredSubtitlePath(material.subtitulos_url);
      const [resourceResult, subtitleResult] = await Promise.all([
        material.ruta_storage ? createSignedUrl(material.ruta_storage) : Promise.resolve(null),
        subtitlePath ? createSignedUrl(subtitlePath) : Promise.resolve(null),
      ]);
      if (resourceResult?.error) return { ...material, signed_url_error: resourceResult.error.message };
      if (subtitleResult?.error) return { ...material, signed_url_error: subtitleResult.error.message };
      return {
        ...material,
        ...(resourceResult && { signed_url: resourceResult.data.signedUrl }),
        ...(subtitleResult && { subtitulos_signed_url: subtitleResult.data.signedUrl }),
      };
    }));
    const signingError = materials.find(material => material.signed_url_error);
    if (signingError) return { ok: false, error: signingError.signed_url_error };
    return { ok: true, data: materials };
  },

  async create(payload) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { data, error } = await supabase
      .from('materiales')
      .insert(payload)
      .select()
      .single();
    return error ? { ok: false, error: error.message } : { ok: true, data };
  },

  async update(id, payload) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const title = payload.title?.trim();
    if (!title) return { ok: false, error: 'El título es obligatorio.' };

    const subtitles = payload.subtitles?.trim() || '';
    if (subtitles && !getStoredSubtitlePath(subtitles)) {
      let parsedSubtitlesUrl;
      try {
        parsedSubtitlesUrl = new URL(subtitles);
      } catch {
        return { ok: false, error: 'Escribe una URL de subtítulos válida.' };
      }
      if (!['http:', 'https:'].includes(parsedSubtitlesUrl.protocol)) {
        return { ok: false, error: 'La URL de subtítulos debe usar http o https.' };
      }
    }

    const values = {
      titulo: title,
      descripcion: payload.description?.trim() || null,
      texto_alternativo: payload.alternativeText?.trim() || null,
      subtitulos_url: subtitles || null,
      transcripcion: payload.transcript?.trim() || null,
    };
    if (payload.url !== undefined) {
      let parsedUrl;
      try {
        parsedUrl = new URL(payload.url);
      } catch {
        return { ok: false, error: 'Escribe un enlace válido que comience con https://.' };
      }
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        return { ok: false, error: 'El enlace debe usar http o https.' };
      }
      values.url = parsedUrl.toString();
    }

    const { data, error } = await supabase
      .from('materiales')
      .update(values)
      .eq('id', id)
      .select('id')
      .maybeSingle();
    if (error) return { ok: false, error: error.message };
    return data
      ? { ok: true }
      : { ok: false, error: 'No se encontró el material o no tienes permiso para editarlo.' };
  },

  async publish(id) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { error } = await supabase.from('materiales').update({ publicado: true }).eq('id', id);
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async uploadFile(courseId, institutionId, userId, file, metadata) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const subtitleFile = metadata.subtitleFile;
    if (subtitleFile && (
      typeof subtitleFile.name !== 'string'
      || !subtitleFile.name.toLowerCase().endsWith('.vtt')
      || subtitleFile.size > MAX_SUBTITLE_BYTES
    )) {
      return { ok: false, error: 'El archivo de subtítulos debe ser .vtt y pesar como máximo 5 MB.' };
    }
    const fileName = file.name.replace(/[^\w.-]+/g, '_').slice(-160);
    const path = `${institutionId}/${courseId}/${crypto.randomUUID()}-${fileName}`;
    const { error: uploadError } = await supabase.storage
      .from('contenidos')
      .upload(path, file, { contentType: file.type || undefined, upsert: false });
    if (uploadError) return { ok: false, error: uploadError.message };

    let subtitlePath = '';
    if (subtitleFile) {
      const subtitleName = subtitleFile.name.replace(/[^\w.-]+/g, '_').slice(-160) || 'subtitulos.vtt';
      subtitlePath = `${institutionId}/${courseId}/${crypto.randomUUID()}-${subtitleName}`;
      const { error: subtitleUploadError } = await supabase.storage
        .from('contenidos')
        .upload(subtitlePath, subtitleFile, { contentType: 'text/vtt', upsert: false });
      if (subtitleUploadError) {
        const { error: cleanupError } = await supabase.storage.from('contenidos').remove([path]);
        return {
          ok: false,
          error: cleanupError
            ? `${subtitleUploadError.message} Además, no se pudo retirar el video temporal: ${cleanupError.message}`
            : subtitleUploadError.message,
        };
      }
    }

    const typeByKind = { imagen: 'imagen', video: 'video', audio: 'audio' };
    const { error: materialError } = await supabase.from('materiales').insert({
      curso_id: courseId,
      tipo: typeByKind[metadata.type],
      titulo: file.name.slice(0, 200),
      descripcion: metadata.description || null,
      ruta_storage: path,
      texto_alternativo: metadata.alternativeText || null,
      subtitulos_url: subtitlePath
        ? `${STORAGE_REFERENCE_PREFIX}${subtitlePath}`
        : metadata.subtitles || null,
      transcripcion: metadata.transcript || null,
      publicado: true,
      creado_por: userId,
    });
    if (materialError) {
      const uploadedPaths = subtitlePath ? [path, subtitlePath] : [path];
      const { error: cleanupError } = await supabase.storage.from('contenidos').remove(uploadedPaths);
      return {
        ok: false,
        error: cleanupError
          ? `${materialError.message} Además, no se pudo retirar el archivo: ${cleanupError.message}`
          : materialError.message,
      };
    }
    return { ok: true };
  },

  async remove(id, storagePath, subtitlesUrl) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { error } = await supabase.from('materiales').delete().eq('id', id);
    if (error) return { ok: false, error: error.message };
    const uploadedPaths = [
      storagePath,
      getStoredSubtitlePath(subtitlesUrl),
    ].filter(Boolean);
    if (!uploadedPaths.length) return { ok: true };
    const { error: storageError } = await supabase.storage.from('contenidos').remove(uploadedPaths);
    return storageError ? { ok: false, error: storageError.message } : { ok: true };
  },
};
