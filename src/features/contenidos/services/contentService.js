import { supabase } from '../../../lib/supabase';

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
      if (!material.ruta_storage) return material;
      const { data: signedUrl, error: signedUrlError } = await supabase.storage
        .from('contenidos')
        .createSignedUrl(material.ruta_storage, 3600);
      if (signedUrlError) return { ...material, signed_url_error: signedUrlError.message };
      return { ...material, signed_url: signedUrl.signedUrl };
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

  async publish(id) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { error } = await supabase.from('materiales').update({ publicado: true }).eq('id', id);
    return error ? { ok: false, error: error.message } : { ok: true };
  },

  async uploadFile(courseId, institutionId, userId, file, metadata) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const fileName = file.name.replace(/[^\w.-]+/g, '_').slice(-160);
    const path = `${institutionId}/${courseId}/${crypto.randomUUID()}-${fileName}`;
    const { error: uploadError } = await supabase.storage
      .from('contenidos')
      .upload(path, file, { contentType: file.type || undefined, upsert: false });
    if (uploadError) return { ok: false, error: uploadError.message };

    const typeByKind = { imagen: 'imagen', video: 'video', audio: 'audio' };
    const { error: materialError } = await supabase.from('materiales').insert({
      curso_id: courseId,
      tipo: typeByKind[metadata.type],
      titulo: file.name.slice(0, 200),
      descripcion: metadata.description || null,
      ruta_storage: path,
      texto_alternativo: metadata.alternativeText || null,
      subtitulos_url: metadata.subtitles || null,
      transcripcion: metadata.transcript || null,
      publicado: true,
      creado_por: userId,
    });
    if (materialError) {
      const { error: cleanupError } = await supabase.storage.from('contenidos').remove([path]);
      return {
        ok: false,
        error: cleanupError
          ? `${materialError.message} Además, no se pudo retirar el archivo: ${cleanupError.message}`
          : materialError.message,
      };
    }
    return { ok: true };
  },

  async remove(id, storagePath) {
    if (!supabase) return { ok: false, error: 'El servicio no está configurado.' };
    const { error } = await supabase.from('materiales').delete().eq('id', id);
    if (error) return { ok: false, error: error.message };
    if (!storagePath) return { ok: true };
    const { error: storageError } = await supabase.storage.from('contenidos').remove([storagePath]);
    return storageError ? { ok: false, error: storageError.message } : { ok: true };
  },
};
