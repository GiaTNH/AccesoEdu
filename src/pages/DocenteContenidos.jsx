import { useState, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Upload, Image, Video, Headphones, CheckCircle, AlertCircle, X, Send, Eye, Pencil, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { AppLayout, announce } from '../components/AppLayout';
import { useNotif } from '../context/NotifContext';
import { useAuth } from '../context/AuthContext';
import { useRetainedState } from '../context/PageDraftContext';
import { courseService } from '../features/courses/services/courseService';
import { contentService } from '../features/contenidos/services/contentService';
import { useFeatureData } from '../shared/hooks/useFeatureData';
import { extractYouTubeId, youtubeEmbedUrl } from '../shared/lib/youtube';
import { updateWebVttTranscript } from '../features/contenidos/services/transcriptionFormat';

const REQ_LABELS = {
  imagen: ['Texto alternativo'],
  video:  ['Subtítulos (URL .vtt)', 'Transcripción'],
  audio:  ['Transcripción'],
};

function getReqs(tipo) { return REQ_LABELS[tipo] || []; }

function FileCard({ file, subtitleFile, onUpdate, onRemove, onTranscribe, busy, transcribing, transcriptionProgress }) {
  const reqs = getReqs(file.tipo);
  const done = reqs.filter(r => r === 'Subtítulos (URL .vtt)'
    ? Boolean(subtitleFile || (file.meta[r] || '').trim())
    : (file.meta[r] || '').trim().length > 0);
  const allDone = done.length === reqs.length;
  const ICON = { imagen: Image, video: Video, audio: Headphones }[file.tipo];
  const COLOR = { imagen: 'var(--purple)', video: 'var(--teal)', audio: 'var(--warn)' }[file.tipo];
  const BG    = { imagen: 'var(--lilac)',  video: '#E0F4F4',     audio: 'var(--warn-bg)' }[file.tipo];

  return (
    <motion.div className="card" style={{ padding: 20 }} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 14 }}>
        <div style={{ width: 44, height: 44, borderRadius: 12, background: BG, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <ICON size={20} color={COLOR} aria-hidden="true" />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontWeight: 700, fontSize: '0.9375rem', marginBottom: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file.nombre}</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span className="chip" style={{ background: BG, color: COLOR, fontSize: '0.7rem' }}>{file.tipo}</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-sec)' }}>{file.tamano}</span>
          </div>
        </div>
        <button onClick={() => onRemove(file.id)} disabled={busy} className="btn btn-icon" style={{ padding: 6, color: 'var(--error)', borderColor: 'var(--error-bg)', background: 'var(--error-bg)' }} aria-label={`Eliminar ${file.nombre}`}>
          <X size={15} aria-hidden="true" />
        </button>
      </div>

      {/* Indicador requisitos */}
      <div style={{ marginBottom: 14 }}>
        {allDone
          ? <span className="chip chip-success"><CheckCircle size={11} aria-hidden="true" /> {done.length} de {reqs.length} requisitos cumplidos</span>
          : <span className="chip chip-warn"><AlertCircle size={11} aria-hidden="true" /> {done.length} de {reqs.length} requisitos</span>
        }
      </div>

      {/* Campos */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {file.tipo === 'video' && (
          <div className="content-transcription-action">
            <button type="button" className="btn btn-secondary" disabled={!file.rawFile || busy} onClick={() => onTranscribe(file.id)}>
              <Sparkles size={16} aria-hidden="true" />
              {transcribing ? 'Generando transcripción…' : 'Generar transcripción'}
            </button>
            <p>La primera vez se descarga el modelo desde Hugging Face. El video se procesa en este dispositivo.</p>
            {!file.rawFile && <p>Vuelve a seleccionar el video para generar la transcripción.</p>}
            {transcribing && <p role="status" aria-live="polite">{transcriptionProgress || 'Preparando el procesamiento local…'}</p>}
          </div>
        )}
        {reqs.map(req => {
          const val = (file.meta[req] || '').trim();
          const generatedSubtitles = req === 'Subtítulos (URL .vtt)' && Boolean(subtitleFile);
          const filled = generatedSubtitles || val.length > 0;
          return (
            <div key={req}>
              <label htmlFor={`${file.id}-${req}`} style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: '0.8125rem', marginBottom: 5 }}>
                {filled
                  ? <CheckCircle size={13} color="var(--success)" aria-hidden="true" />
                  : <AlertCircle size={13} color="var(--warn)" aria-hidden="true" />
                }
                {req} <span style={{ color: 'var(--error)' }} aria-hidden="true">*</span>
              </label>
              {generatedSubtitles ? (
                <p className="content-generated-subtitles" role="status">
                  Subtítulos sincronizados generados. Se guardarán junto al video.
                </p>
              ) : (
                <textarea
                  id={`${file.id}-${req}`}
                  rows={req === 'Transcripción' ? 3 : 2}
                  placeholder={
                    req === 'Texto alternativo' ? 'Describe la imagen para usuarios con discapacidad visual…'
                    : req.startsWith('Subtítulos') ? 'URL del archivo de subtítulos (.vtt o .srt)…'
                    : 'Escribe la transcripción completa del audio/video…'
                  }
                  value={file.meta[req] || ''}
                  onChange={e => onUpdate(file.id, req, e.target.value)}
                  aria-required="true"
                  style={{
                    width: '100%', padding: '10px 12px',
                    border: `1.5px solid ${filled ? 'var(--success)' : 'var(--border)'}`,
                    borderRadius: 10, fontFamily: 'inherit', fontSize: '0.8125rem',
                    resize: 'vertical', background: 'var(--bg)', color: 'var(--text)',
                    transition: 'border-color 0.2s',
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}

let _id = 10;
function detectType(name) {
  const ext = name.split('.').pop().toLowerCase();
  if (['jpg','jpeg','png','gif','webp','svg'].includes(ext)) return 'imagen';
  if (['mp4','webm','mov','avi'].includes(ext)) return 'video';
  if (['mp3','wav','ogg','m4a'].includes(ext)) return 'audio';
  return null;
}

export default function DocenteContenidos() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [files, setFiles] = useRetainedState(`docente:${user?.id}:files`, []);
  const { data: courses, loading: coursesLoading, error: coursesError, warning: coursesWarning } = useFeatureData(
    () => courseService.list(),
    [user?.id],
    'courses:list',
  );
  const [storedCourseId, setStoredCourseId] = useRetainedState(`docente:${user?.id}:courseId`, '');
  const [youtubeUrl, setYoutubeUrl] = useRetainedState(`docente:${user?.id}:youtubeUrl`, '');
  const [youtubeTitle, setYoutubeTitle] = useRetainedState(`docente:${user?.id}:youtubeTitle`, '');
  const [youtubeTranscript, setYoutubeTranscript] = useRetainedState(`docente:${user?.id}:youtubeTranscript`, '');
  const requestedCourseId = searchParams.get('cursoId');
  const selectedCourseId = courses.some(course => course.id === requestedCourseId)
    ? requestedCourseId
    : courses.some(course => course.id === storedCourseId)
      ? storedCourseId
    : courses[0]?.id || '';
  const youtubeId = extractYouTubeId(youtubeUrl);
  const [dragging, setDragging] = useState(false);
  const [published, setPublished] = useRetainedState(`docente:${user?.id}:published`, false);
  const [textTitle, setTextTitle] = useState('');
  const [textBody, setTextBody] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkDescription, setLinkDescription] = useState('');
  const [contentBusy, setContentBusy] = useState(false);
  const [contentError, setContentError] = useState('');
  const [contentMessage, setContentMessage] = useState('');
  const [editingMaterialId, setEditingMaterialId] = useState('');
  const [editMaterialForm, setEditMaterialForm] = useState(null);
  const [subtitleFiles, setSubtitleFiles] = useState({});
  const [transcribingFileId, setTranscribingFileId] = useState('');
  const [transcriptionProgress, setTranscriptionProgress] = useState('');
  const inputRef = useRef(null);
  const { add: addNotif } = useNotif();
  const {
    data: materials,
    loading: materialsLoading,
    error: materialsError,
    warning: materialsWarning,
    reload: reloadMaterials,
  } = useFeatureData(
    () => selectedCourseId
      ? contentService.listByCourse(selectedCourseId, true)
      : Promise.resolve({ ok: true, data: [] }),
    [user?.id, selectedCourseId],
    'course:materials',
  );

  const totalReqs = files.reduce((a, f) => a + getReqs(f.tipo).length, 0);
  const doneReqs  = files.reduce((a, f) => a + getReqs(f.tipo).filter(r => (
    r === 'Subtítulos (URL .vtt)'
      ? Boolean(subtitleFiles[f.id] || (f.meta[r] || '').trim())
      : (f.meta[r] || '').trim()
  )).length, 0);
  const allReady  = totalReqs > 0 && doneReqs === totalReqs;
  const addFiles = useCallback((raw) => {
    const candidates = Array.from(raw);
    const accepted = candidates.filter(file => file.size <= 100 * 1024 * 1024 && detectType(file.name));
    const errors = [];
    if (candidates.some(file => file.size > 100 * 1024 * 1024)) errors.push('Cada archivo debe pesar como máximo 100 MB.');
    if (candidates.some(file => file.size <= 100 * 1024 * 1024 && !detectType(file.name))) {
      errors.push('Solo se admiten imágenes, videos y audios en formatos compatibles.');
    }
    setContentError(errors.join(' '));
    const news = accepted.map(f => ({
      id: ++_id,
      nombre: f.name,
      tipo: detectType(f.name),
      tamano: f.size > 1048576 ? `${(f.size/1048576).toFixed(1)} MB` : `${Math.round(f.size/1024)} KB`,
      meta: {},
      rawFile: f,
    }));
    setPublished(false);
    setFiles(p => [...p, ...news]);
    if (news.length) announce(`${news.length} archivo(s) agregado(s)`);
  }, [setFiles, setPublished]);

  const handleDrop = (e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); };
  const handleUpdate = (id, field, val) => {
    setFiles(previous => previous.map(file => file.id === id
      ? { ...file, meta: { ...file.meta, [field]: val } }
      : file));
    if (field !== 'Transcripción' || !subtitleFiles[id]) return;
    if (!val.trim()) {
      setSubtitleFiles(previous => {
        const next = { ...previous };
        delete next[id];
        return next;
      });
      return;
    }
    const generated = subtitleFiles[id];
    const updatedVtt = updateWebVttTranscript(generated.chunks, val, generated.duration);
    setSubtitleFiles(previous => ({
      ...previous,
      [id]: {
        ...generated,
        file: new File([updatedVtt], generated.file.name, { type: 'text/vtt' }),
        transcript: val,
      },
    }));
  };
  const handleRemove = id => {
    setFiles(previous => previous.filter(file => file.id !== id));
    setSubtitleFiles(previous => {
      const next = { ...previous };
      delete next[id];
      return next;
    });
    announce('Archivo eliminado');
  };

  const handleTranscribe = async id => {
    const file = files.find(item => item.id === id);
    if (!file?.rawFile) {
      setContentError('Vuelve a seleccionar el video para generar la transcripción.');
      return;
    }

    setContentError('');
    setContentMessage('');
    setTranscribingFileId(id);
    setTranscriptionProgress('Preparando el procesamiento local…');
    try {
      const { transcribeVideoFile } = await import('../features/contenidos/services/transcriptionService');
      const result = await transcribeVideoFile(file.rawFile, setTranscriptionProgress);
      setFiles(previous => previous.map(item => item.id === id
        ? { ...item, meta: { ...item.meta, Transcripción: result.transcript } }
        : item));
      setSubtitleFiles(previous => ({
        ...previous,
        [id]: {
          file: result.subtitleFile,
          chunks: result.subtitleChunks,
          duration: result.duration,
          transcript: result.transcript,
        },
      }));
      setContentMessage('Transcripción y subtítulos generados. Revísalos antes de publicar.');
    } catch (error) {
      setContentError(error instanceof Error ? error.message : 'No se pudo generar la transcripción en este dispositivo.');
    } finally {
      setTranscribingFileId('');
      setTranscriptionProgress('');
    }
  };

  const handlePublish = async () => {
    setContentError('');
    setContentMessage('');
    if (!selectedCourseId) {
      setContentError('Selecciona el curso al que pertenece el material.');
      return;
    }
    const fileWithoutBrowserReference = files.find(file => !file.rawFile);
    if (fileWithoutBrowserReference) {
      setContentError(`Vuelve a seleccionar el archivo “${fileWithoutBrowserReference.nombre}”; el navegador no conserva el archivo al regresar a esta pantalla.`);
      return;
    }
    if (files.length === 0) {
      setContentError('Agrega al menos un archivo para publicarlo.');
      return;
    }
    if (!allReady) {
      setContentError('Completa todos los requisitos de accesibilidad antes de publicar archivos.');
      return;
    }

    setContentBusy(true);
    const uploadedFileIds = [];
    for (const file of files) {
      const result = await contentService.uploadFile(
        selectedCourseId,
        user.institucion_id,
        user.id,
        file.rawFile,
        {
          type: file.tipo,
          alternativeText: file.meta['Texto alternativo'],
          subtitles: file.meta['Subtítulos (URL .vtt)'],
          subtitleFile: subtitleFiles[file.id]?.file,
          transcript: file.meta.Transcripción,
        },
      );
      if (!result.ok) {
        setFiles(current => current.filter(item => !uploadedFileIds.includes(item.id)));
        setSubtitleFiles(current => {
          const remaining = { ...current };
          uploadedFileIds.forEach(id => { delete remaining[id]; });
          return remaining;
        });
        setContentError(result.error);
        setContentBusy(false);
        return;
      }
      uploadedFileIds.push(file.id);
    }
    setFiles([]);
    setSubtitleFiles({});
    setPublished(true);
    setContentMessage('Archivos publicados en el curso.');
    addNotif('Contenido publicado exitosamente. Los estudiantes ya pueden acceder.');
    announce('Contenido publicado exitosamente');
    await reloadMaterials();
    setContentBusy(false);
  };

  const createMaterial = async payload => {
    setContentError('');
    setContentMessage('');
    setContentBusy(true);
    const result = await contentService.create({
      ...payload,
      curso_id: selectedCourseId,
      creado_por: user.id,
      publicado: true,
    });
    setContentBusy(false);
    if (!result.ok) {
      setContentError(result.error);
      return false;
    }
    setContentMessage('Material publicado y disponible en el curso.');
    announce('Material publicado en el curso');
    await reloadMaterials();
    return true;
  };

  const handleCreateText = async event => {
    event.preventDefault();
    if (!textTitle.trim() || !textBody.trim()) {
      setContentError('Escribe un título y el contenido del material.');
      return;
    }
    const created = await createMaterial({
      tipo: 'texto',
      titulo: textTitle.trim(),
      descripcion: textBody.trim(),
    });
    if (created) {
      setTextTitle('');
      setTextBody('');
    }
  };

  const handleCreateLink = async event => {
    event.preventDefault();
    if (!linkTitle.trim() || !linkDescription.trim()) {
      setContentError('Completa el título y la descripción accesible del enlace.');
      return;
    }
    let parsedUrl;
    try {
      parsedUrl = new URL(linkUrl);
    } catch {
      setContentError('Escribe un enlace válido que comience con https://.');
      return;
    }
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      setContentError('El enlace debe usar http o https.');
      return;
    }
    const created = await createMaterial({
      tipo: 'enlace',
      titulo: linkTitle.trim(),
      descripcion: linkDescription.trim(),
      texto_alternativo: linkDescription.trim(),
      url: parsedUrl.toString(),
    });
    if (created) {
      setLinkTitle('');
      setLinkUrl('');
      setLinkDescription('');
    }
  };

  const handleCreateYouTube = async () => {
    if (!youtubeId || !youtubeTitle.trim() || !youtubeTranscript.trim()) {
      setContentError('Completa el enlace válido, el título y la transcripción del video.');
      return;
    }
    const created = await createMaterial({
      tipo: 'youtube',
      titulo: youtubeTitle.trim(),
      descripcion: youtubeTranscript.trim(),
      transcripcion: youtubeTranscript.trim(),
      url: youtubeUrl.trim(),
    });
    if (created) {
      setYoutubeUrl('');
      setYoutubeTitle('');
      setYoutubeTranscript('');
    }
  };

  const handleRemoveMaterial = async material => {
    setContentError('');
    setContentMessage('');
    const result = await contentService.remove(material.id, material.ruta_storage, material.subtitulos_url);
    if (!result.ok) {
      setContentError(result.error);
      return;
    }
    setContentMessage('Material eliminado del curso.');
    await reloadMaterials();
  };

  const startEditingMaterial = material => {
    setContentError('');
    setContentMessage('');
    setEditingMaterialId(material.id);
    setEditMaterialForm({
      title: material.titulo || '',
      url: material.url || '',
      description: material.descripcion || '',
      alternativeText: material.texto_alternativo || '',
      subtitles: material.subtitulos_url || '',
      transcript: material.transcripcion || '',
    });
  };

  const handleSaveMaterial = async (event, material) => {
    event.preventDefault();
    if (!editMaterialForm) return;
    setContentError('');
    setContentMessage('');

    if (!editMaterialForm.title.trim()) {
      setContentError('Escribe un título para el material.');
      return;
    }
    if (['texto', 'enlace'].includes(material.tipo) && !editMaterialForm.description.trim()) {
      setContentError('Escribe una descripción o contenido para el material.');
      return;
    }
    if (material.tipo === 'imagen' && !editMaterialForm.alternativeText.trim()) {
      setContentError('La imagen necesita un texto alternativo.');
      return;
    }
    if (['audio', 'video', 'youtube'].includes(material.tipo) && !editMaterialForm.transcript.trim()) {
      setContentError('Agrega la transcripción del audio o video.');
      return;
    }
    if (material.tipo === 'video' && !editMaterialForm.subtitles.trim()) {
      setContentError('Agrega la URL de los subtítulos del video.');
      return;
    }
    if (material.tipo === 'youtube' && !extractYouTubeId(editMaterialForm.url)) {
      setContentError('Escribe un enlace válido de YouTube.');
      return;
    }
    if (['enlace', 'youtube'].includes(material.tipo)) {
      try {
        const parsedUrl = new URL(editMaterialForm.url);
        if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error('invalid protocol');
      } catch {
        setContentError('Escribe un enlace válido que comience con https://.');
        return;
      }
    }

    setContentBusy(true);
    const updatePayload = { ...editMaterialForm };
    if (!['enlace', 'youtube'].includes(material.tipo)) delete updatePayload.url;
    if (material.tipo === 'enlace') updatePayload.alternativeText = editMaterialForm.description;
    if (material.tipo === 'youtube') updatePayload.description = editMaterialForm.transcript;
    const result = await contentService.update(material.id, updatePayload);
    setContentBusy(false);
    if (!result.ok) {
      setContentError(result.error);
      return;
    }
    setEditingMaterialId('');
    setEditMaterialForm(null);
    setContentMessage(`Se actualizó “${editMaterialForm.title.trim()}”.`);
    await reloadMaterials();
  };

  return (
    <AppLayout>
      <div style={{ maxWidth: 900, margin: '0 auto' }}>
        {/* Cabecera */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 id="page-heading" tabIndex={-1} style={{ fontSize: '1.6875rem', fontWeight: 800, marginBottom: 4, outline: 'none' }}>
              Gestión de contenidos
            </h1>
            <p style={{ color: 'var(--text-sec)', fontSize: '0.9375rem' }}>
              Agrega materiales complementarios accesibles a tus cursos.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ textAlign: 'right' }}>
              <p style={{ fontSize: '0.72rem', color: 'var(--text-sec)', marginBottom: 2 }}>Requisitos de accesibilidad</p>
              <p style={{ fontWeight: 800, fontSize: '1rem', color: allReady ? 'var(--success)' : 'var(--warn)' }}>
                {doneReqs} de {totalReqs} cumplidos
              </p>
            </div>
            <button
              className="btn btn-primary"
              onClick={handlePublish}
              disabled={!allReady || contentBusy || files.length === 0 || !selectedCourseId}
              aria-disabled={!allReady || files.length === 0 || !selectedCourseId}
              aria-label={allReady ? 'Publicar archivos en el curso' : `Publicar deshabilitado: faltan ${totalReqs - doneReqs} requisitos`}
            >
              <Send size={16} aria-hidden="true" />
              {contentBusy ? 'Publicando…' : published ? '¡Publicado!' : 'Publicar archivos'}
            </button>
          </div>
        </div>

        {coursesLoading && <div className="card" role="status" aria-live="polite" style={{ marginBottom: 20 }}>Cargando cursos asignados…</div>}
        {coursesError && <div className="alert alert-error" role="alert" style={{ marginBottom: 20 }}>{coursesError}</div>}
        {coursesWarning && <div className="alert alert-warn" role="status" style={{ marginBottom: 20 }}>{coursesWarning}</div>}
        {contentError && <div className="alert alert-error" role="alert" style={{ marginBottom: 20 }}>{contentError}</div>}
        {contentMessage && <div className="alert alert-success" role="status" style={{ marginBottom: 20 }}>{contentMessage}</div>}
        {!coursesLoading && !coursesError && courses.length === 0 && (
          <div className="empty-state" style={{ marginBottom: 20 }}>
            <p style={{ fontWeight: 700 }}>No tienes cursos asignados</p>
            <p style={{ color: 'var(--text-sec)' }}>El administrador debe asignarte un curso antes de gestionar contenidos.</p>
          </div>
        )}
        {!coursesLoading && !coursesError && courses.length > 0 && (
          <>
            <label className="form-group" style={{ display: 'block', marginBottom: 20 }}>
              <span className="form-label">Curso</span>
              <select
                className="form-input"
                aria-label="Seleccionar curso"
                value={selectedCourseId}
                onChange={event => {
                  const courseId = event.target.value;
                  setStoredCourseId(courseId);
                  setSearchParams(previous => {
                    const next = new URLSearchParams(previous);
                    next.set('cursoId', courseId);
                    return next;
                  }, { replace: true });
                }}
              >
                {courses.map(course => <option key={course.id} value={course.id}>{course.titulo}</option>)}
              </select>
            </label>
            <section className="card" aria-labelledby="text-material-heading" style={{ marginBottom: 20 }}>
              <h2 id="text-material-heading" style={{ fontWeight: 800, marginBottom: 8 }}>Escribir material</h2>
              <p style={{ color: 'var(--text-sec)', marginBottom: 16 }}>Publica explicaciones, lecturas o instrucciones directamente dentro del curso.</p>
              <form onSubmit={handleCreateText}>
                <div className="form-group">
                  <label className="form-label" htmlFor="text-material-title">Título</label>
                  <input id="text-material-title" className="form-input" maxLength={200} required value={textTitle} onChange={event => setTextTitle(event.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="text-material-body">Contenido</label>
                  <textarea id="text-material-body" className="form-input" rows={6} required value={textBody} onChange={event => setTextBody(event.target.value)} placeholder="Escribe aquí la explicación o lectura para tus estudiantes." />
                </div>
                <button type="submit" className="btn btn-primary" disabled={contentBusy || !selectedCourseId}>Publicar texto</button>
              </form>
            </section>

            <section className="card" aria-labelledby="link-material-heading" style={{ marginBottom: 20 }}>
              <h2 id="link-material-heading" style={{ fontWeight: 800, marginBottom: 8 }}>Agregar un enlace</h2>
              <p style={{ color: 'var(--text-sec)', marginBottom: 16 }}>Comparte lecturas, recursos externos o herramientas en línea.</p>
              <form onSubmit={handleCreateLink}>
                <div className="form-group">
                  <label className="form-label" htmlFor="link-material-title">Título del recurso</label>
                  <input id="link-material-title" className="form-input" maxLength={200} required value={linkTitle} onChange={event => setLinkTitle(event.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="link-material-url">URL del recurso</label>
                  <input id="link-material-url" type="url" className="form-input" required value={linkUrl} onChange={event => setLinkUrl(event.target.value)} placeholder="https://…" />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="link-material-description">Descripción accesible</label>
                  <textarea id="link-material-description" className="form-input" rows={2} required value={linkDescription} onChange={event => setLinkDescription(event.target.value)} placeholder="Indica qué encontrará el estudiante al abrir el enlace." />
                </div>
                <button type="submit" className="btn btn-primary" disabled={contentBusy || !selectedCourseId}>Publicar enlace</button>
              </form>
            </section>

            <section className="card" aria-labelledby="youtube-title" style={{ marginBottom: 20 }}>
              <h2 id="youtube-title" style={{ fontWeight: 800, marginBottom: 14 }}>Enlace de YouTube</h2>
              <div className="form-group">
                <label className="form-label" htmlFor="youtube-url">Pegar enlace de YouTube</label>
                <input id="youtube-url" className="form-input" value={youtubeUrl} onChange={event => setYoutubeUrl(event.target.value)} placeholder="https://youtube.com/watch?v=…" />
                {youtubeUrl && !youtubeId && <p className="alert alert-error" role="alert">El enlace no corresponde a un formato válido de YouTube.</p>}
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="youtube-title-value">Título descriptivo</label>
                <input id="youtube-title-value" className="form-input" value={youtubeTitle} onChange={event => setYoutubeTitle(event.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="youtube-transcript">Transcripción obligatoria</label>
                <textarea id="youtube-transcript" className="form-input" rows={4} value={youtubeTranscript} onChange={event => setYoutubeTranscript(event.target.value)} />
                <p className="toggle-desc">La app no puede transcribir automáticamente cualquier enlace. Si YouTube ofrece “Mostrar transcripción”, puedes copiarla aquí.</p>
              </div>
              {youtubeId && youtubeTitle.trim() && (
                <div>
                  <p style={{ fontWeight: 700, marginBottom: 8 }}>Vista previa</p>
                  <iframe
                    src={youtubeEmbedUrl(youtubeUrl)}
                    title={youtubeTitle}
                    allowFullScreen
                    style={{ width: '100%', maxWidth: 720, aspectRatio: '16 / 9', border: 0, borderRadius: 12 }}
                  />
                  {youtubeTranscript.trim() && <p style={{ marginTop: 10, color: 'var(--text-sec)' }}>{youtubeTranscript}</p>}
                  <a href={youtubeUrl} target="_blank" rel="noreferrer" className="btn btn-secondary" style={{ marginTop: 10 }}>Abrir en YouTube</a>
                </div>
              )}
              <button type="button" className="btn btn-primary" disabled={contentBusy || !selectedCourseId} onClick={handleCreateYouTube} style={{ marginTop: 14 }}>
                {contentBusy ? 'Publicando…' : 'Publicar video en el curso'}
              </button>
            </section>

            <section className="card" aria-labelledby="course-materials-heading" style={{ marginBottom: 20 }}>
              <h2 id="course-materials-heading" style={{ fontWeight: 800, marginBottom: 14 }}>Materiales de este curso</h2>
              {materialsLoading && <p role="status">Cargando materiales…</p>}
              {materialsError && <p role="alert" className="alert alert-error">{materialsError}</p>}
              {materialsWarning && <p role="status" className="alert alert-warn">{materialsWarning}</p>}
              {!materialsLoading && !materialsError && materials.length === 0 && (
                <p style={{ color: 'var(--text-sec)' }}>Todavía no se ha publicado material para este curso.</p>
              )}
              {!materialsLoading && materials.length > 0 && (
                <div style={{ display: 'grid', gap: 12 }}>
                  {materials.map(material => (
                    <article key={material.id} className="content-material-card">
                      <div>
                        <span className="chip chip-purple">{material.tipo}</span>
                        {editingMaterialId === material.id && editMaterialForm ? (
                          <form
                            className="content-material-edit-form"
                            aria-label={`Editar material ${material.titulo}`}
                            onSubmit={event => { void handleSaveMaterial(event, material); }}
                          >
                            <label className="form-group">
                              <span className="form-label">Título</span>
                              <input className="form-input" maxLength={200} required value={editMaterialForm.title} onChange={event => setEditMaterialForm(current => ({ ...current, title: event.target.value }))} />
                            </label>
                            {['enlace', 'youtube'].includes(material.tipo) && (
                              <label className="form-group">
                                <span className="form-label">{material.tipo === 'youtube' ? 'Enlace de YouTube' : 'URL del recurso'}</span>
                                <input className="form-input" type="url" required value={editMaterialForm.url} onChange={event => setEditMaterialForm(current => ({ ...current, url: event.target.value }))} />
                              </label>
                            )}
                            {['texto', 'enlace'].includes(material.tipo) && (
                              <label className="form-group">
                                <span className="form-label">{material.tipo === 'texto' ? 'Contenido' : 'Descripción accesible'}</span>
                                <textarea className="form-input" rows={4} required value={editMaterialForm.description} onChange={event => setEditMaterialForm(current => ({ ...current, description: event.target.value }))} />
                              </label>
                            )}
                            {material.tipo === 'imagen' && (
                              <label className="form-group">
                                <span className="form-label">Texto alternativo</span>
                                <textarea className="form-input" rows={3} required value={editMaterialForm.alternativeText} onChange={event => setEditMaterialForm(current => ({ ...current, alternativeText: event.target.value }))} />
                              </label>
                            )}
                            {['audio', 'video', 'youtube'].includes(material.tipo) && (
                              <label className="form-group">
                                <span className="form-label">Transcripción</span>
                                <textarea className="form-input" rows={5} required value={editMaterialForm.transcript} onChange={event => setEditMaterialForm(current => ({ ...current, transcript: event.target.value }))} />
                              </label>
                            )}
                            {material.tipo === 'video' && (
                              editMaterialForm.subtitles.startsWith('storage://contenidos/')
                                ? <p className="content-generated-subtitles" role="status">Los subtítulos sincronizados están guardados con este video.</p>
                                : (
                                  <label className="form-group">
                                    <span className="form-label">URL de subtítulos (.vtt)</span>
                                    <input className="form-input" type="url" required value={editMaterialForm.subtitles} onChange={event => setEditMaterialForm(current => ({ ...current, subtitles: event.target.value }))} />
                                  </label>
                                )
                            )}
                            <div className="content-material-edit-actions">
                              <button type="button" className="btn btn-secondary" disabled={contentBusy} onClick={() => { setEditingMaterialId(''); setEditMaterialForm(null); }}>
                                <X size={15} aria-hidden="true" /> Cancelar
                              </button>
                              <button type="submit" className="btn btn-primary" disabled={contentBusy}>
                                <CheckCircle size={15} aria-hidden="true" /> {contentBusy ? 'Guardando…' : 'Guardar cambios'}
                              </button>
                            </div>
                          </form>
                        ) : (
                          <>
                            <h3 style={{ fontWeight: 800, marginTop: 8 }}>{material.titulo}</h3>
                            {material.descripcion && <p style={{ color: 'var(--text-sec)', marginTop: 5, whiteSpace: 'pre-wrap' }}>{material.descripcion}</p>}
                            {(material.url || material.signed_url) && (
                              <a className="btn btn-secondary" href={material.url || material.signed_url} target="_blank" rel="noreferrer" style={{ marginTop: 10 }}>
                                Abrir recurso
                              </a>
                            )}
                            {material.publicado === false && <span className="chip chip-warn" style={{ marginTop: 8 }}>Borrador</span>}
                          </>
                        )}
                      </div>
                      {editingMaterialId !== material.id && (
                        <div className="content-material-actions">
                          <button type="button" className="btn btn-secondary" disabled={contentBusy} onClick={() => startEditingMaterial(material)} aria-label={`Editar material ${material.titulo}`}>
                            <Pencil size={15} aria-hidden="true" /> Editar
                          </button>
                          <button type="button" className="btn btn-ghost" disabled={contentBusy} onClick={() => handleRemoveMaterial(material)} aria-label={`Eliminar ${material.titulo}`} style={{ color: 'var(--error)' }}>
                            Eliminar
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {published && (
          <div role="alert" className="alert alert-success" style={{ marginBottom: 20 }}>
            <CheckCircle size={18} aria-hidden="true" />
            Los archivos publicados quedaron guardados en el curso.
          </div>
        )}

        {/* Zona drag & drop */}
        <input ref={inputRef} type="file" multiple accept="image/*,video/*,audio/*" style={{ display: 'none' }} onChange={e => addFiles(e.target.files)} aria-hidden="true" />
        <button
          type="button"
          onDragOver={e => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          style={{
            border: `2px dashed ${dragging ? 'var(--purple)' : 'var(--border)'}`,
            borderRadius: 20, padding: '36px 24px',
            textAlign: 'center', cursor: 'pointer',
            background: dragging ? 'var(--lilac)' : '#fff',
            transition: 'all 0.2s', marginBottom: 24,
            width: '100%', color: 'inherit', font: 'inherit',
          }}
        >
          <div style={{ width: 56, height: 56, borderRadius: 16, background: 'var(--lilac)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
            <Upload size={24} color="var(--purple)" aria-hidden="true" />
          </div>
          <p style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 6 }}>
            {dragging ? 'Suelta los archivos aquí' : 'Arrastra archivos o haz clic para seleccionar'}
          </p>
          <p style={{ color: 'var(--text-sec)', fontSize: '0.875rem', marginBottom: 12 }}>
            Imágenes, videos y audios. Máximo 100 MB por archivo.
          </p>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            {[{ icon: Image, label: 'Imágenes', color: 'var(--purple)', bg: 'var(--lilac)' }, { icon: Video, label: 'Videos', color: 'var(--teal)', bg: '#E0F4F4' }, { icon: Headphones, label: 'Audios', color: 'var(--warn)', bg: 'var(--warn-bg)' }].map(({ icon: Icon, label, color, bg }) => (
              <span key={label} className="chip" style={{ background: bg, color }}><Icon size={11} aria-hidden="true" /> {label}</span>
            ))}
          </div>
        </button>

        {/* Barra de progreso global */}
        {files.length > 0 && (
          <div className="card" style={{ padding: '16px 20px', marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Eye size={16} color="var(--purple)" aria-hidden="true" />
                <span style={{ fontWeight: 700, fontSize: '0.9375rem' }}>Progreso de accesibilidad</span>
              </div>
              <span style={{ fontWeight: 800, color: allReady ? 'var(--success)' : 'var(--warn)' }}>{doneReqs}/{totalReqs}</span>
            </div>
            <div style={{ background: 'var(--border)', borderRadius: 4, height: 8, overflow: 'hidden' }} role="progressbar" aria-valuenow={doneReqs} aria-valuemin={0} aria-valuemax={totalReqs} aria-label={`${doneReqs} de ${totalReqs} requisitos completados`}>
              <div style={{ width: `${totalReqs ? (doneReqs / totalReqs) * 100 : 0}%`, height: '100%', background: allReady ? 'var(--success)' : 'var(--purple)', borderRadius: 4, transition: 'width 0.4s' }} />
            </div>
            {!allReady && (
              <p style={{ fontSize: '0.8rem', color: 'var(--warn)', marginTop: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                <AlertCircle size={13} aria-hidden="true" />
                Completa todos los campos de accesibilidad para habilitar la publicación.
              </p>
            )}
          </div>
        )}

        {/* Tarjetas de archivos */}
        {files.length > 0 ? (
          <AnimatePresence>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {files.map(file => (
              <FileCard
                key={file.id}
                file={file}
                subtitleFile={subtitleFiles[file.id]}
                onUpdate={handleUpdate}
                onRemove={handleRemove}
                onTranscribe={handleTranscribe}
                busy={Boolean(transcribingFileId) || contentBusy}
                transcribing={transcribingFileId === file.id}
                transcriptionProgress={transcriptionProgress}
              />
            ))}
          </div>
          </AnimatePresence>
        ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-sec)' }}>
            <Upload size={40} style={{ margin: '0 auto 12px', display: 'block', opacity: 0.3 }} aria-hidden="true" />
            <p>No hay archivos subidos aún.</p>
          </motion.div>
        )}
      </div>
    </AppLayout>
  );
}
