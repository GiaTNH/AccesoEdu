import { useState, useRef, useCallback } from 'react';
import { Upload, Image, Video, Headphones, CheckCircle, AlertCircle, X, Send, Eye } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { AppLayout, announce } from '../components/AppLayout';
import { useNotif } from '../context/NotifContext';
import { useAuth } from '../context/AuthContext';
import { useRetainedState } from '../context/PageDraftContext';
import { courseService } from '../features/courses/services/courseService';
import { useFeatureData } from '../shared/hooks/useFeatureData';
import { extractYouTubeId, youtubeEmbedUrl } from '../shared/lib/youtube';

const REQ_LABELS = {
  imagen: ['Texto alternativo'],
  video:  ['Subtítulos (URL .vtt)', 'Transcripción'],
  audio:  ['Transcripción'],
};

function getReqs(tipo) { return REQ_LABELS[tipo] || []; }

function FileCard({ file, onUpdate, onRemove }) {
  const reqs = getReqs(file.tipo);
  const done = reqs.filter(r => (file.meta[r] || '').trim().length > 0);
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
        <button onClick={() => onRemove(file.id)} className="btn btn-icon" style={{ padding: 6, color: 'var(--error)', borderColor: 'var(--error-bg)', background: 'var(--error-bg)' }} aria-label={`Eliminar ${file.nombre}`}>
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
        {reqs.map(req => {
          const val = (file.meta[req] || '').trim();
          const filled = val.length > 0;
          return (
            <div key={req}>
              <label htmlFor={`${file.id}-${req}`} style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: '0.8125rem', marginBottom: 5 }}>
                {filled
                  ? <CheckCircle size={13} color="var(--success)" aria-hidden="true" />
                  : <AlertCircle size={13} color="var(--warn)" aria-hidden="true" />
                }
                {req} <span style={{ color: 'var(--error)' }} aria-hidden="true">*</span>
              </label>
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
  return 'video';
}

export default function DocenteContenidos() {
  const { user } = useAuth();
  const [files, setFiles] = useRetainedState(`docente:${user?.id}:files`, []);
  const { data: courses, loading: coursesLoading, error: coursesError } = useFeatureData(
    () => courseService.list(),
    [user?.id],
  );
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [youtubeTitle, setYoutubeTitle] = useState('');
  const [youtubeTranscript, setYoutubeTranscript] = useState('');
  const youtubeId = extractYouTubeId(youtubeUrl);
  const [dragging, setDragging] = useState(false);
  const [published, setPublished] = useRetainedState(`docente:${user?.id}:published`, false);
  const inputRef = useRef(null);
  const { add: addNotif } = useNotif();

  const totalReqs = files.reduce((a, f) => a + getReqs(f.tipo).length, 0);
  const doneReqs  = files.reduce((a, f) => a + getReqs(f.tipo).filter(r => (f.meta[r] || '').trim()).length, 0);
  const allReady  = totalReqs > 0 && doneReqs === totalReqs;

  const addFiles = useCallback((raw) => {
    const news = Array.from(raw).map(f => ({
      id: ++_id,
      nombre: f.name,
      tipo: detectType(f.name),
      tamano: f.size > 1048576 ? `${(f.size/1048576).toFixed(1)} MB` : `${Math.round(f.size/1024)} KB`,
      meta: {},
      rawFile: f,
    }));
    setFiles(p => [...p, ...news]);
    announce(`${news.length} archivo(s) agregado(s)`);
  }, [setFiles]);

  const handleDrop = (e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); };
  const handleUpdate = (id, field, val) => setFiles(p => p.map(f => f.id === id ? { ...f, meta: { ...f.meta, [field]: val } } : f));
  const handleRemove = (id) => { setFiles(p => p.filter(f => f.id !== id)); announce('Archivo eliminado'); };

  const handlePublish = () => {
    if (youtubeUrl && (!youtubeId || !youtubeTitle.trim() || !youtubeTranscript.trim())) {
      announce('No se puede publicar: completa el enlace válido, título y transcripción del video.');
      return;
    }
    if (!allReady) return;
    setPublished(true);
    addNotif('Contenido publicado exitosamente. Los estudiantes ya pueden acceder.');
    announce('Contenido publicado exitosamente');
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
              Sube archivos y completa los requisitos de accesibilidad antes de publicar.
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
              disabled={!allReady}
              aria-disabled={!allReady}
              aria-label={allReady ? 'Publicar contenido' : `Publicar deshabilitado: faltan ${totalReqs - doneReqs} requisitos`}
            >
              <Send size={16} aria-hidden="true" />
              {published ? '¡Publicado!' : 'Publicar'}
            </button>
          </div>
        </div>

        {coursesLoading && <div className="card" role="status" aria-live="polite" style={{ marginBottom: 20 }}>Cargando cursos asignados…</div>}
        {coursesError && <div className="alert alert-error" role="alert" style={{ marginBottom: 20 }}>{coursesError}</div>}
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
              <select className="form-input" aria-label="Seleccionar curso">
                {courses.map(course => <option key={course.id} value={course.id}>{course.titulo}</option>)}
              </select>
            </label>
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
                <label className="form-label" htmlFor="youtube-transcript">Transcripción o resumen textual obligatorio</label>
                <textarea id="youtube-transcript" className="form-input" rows={4} value={youtubeTranscript} onChange={event => setYoutubeTranscript(event.target.value)} />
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
            </section>
          </>
        )}

        {published && (
          <div role="alert" className="alert alert-success" style={{ marginBottom: 20 }}>
            <CheckCircle size={18} aria-hidden="true" />
            Contenido publicado exitosamente. Los estudiantes ya pueden acceder.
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
            {files.map(f => <FileCard key={f.id} file={f} onUpdate={handleUpdate} onRemove={handleRemove} />)}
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
