import { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, Volume2, VolumeX, Maximize } from 'lucide-react';

function fmt(s) {
  if (!isFinite(s)) return '0:00';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60).toString().padStart(2, '0');
  return `${m}:${sec}`;
}

export function VideoPlayer({ src, vttSrc, title, autoSubtitles = false }) {
  const videoRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [cc, setCc] = useState(autoSubtitles);
  const [showOverlay, setShowOverlay] = useState(true);
  const [mediaError, setMediaError] = useState(false);

  const toggle = useCallback(async () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      try {
        await v.play();
        setMediaError(false);
        setShowOverlay(false);
      } catch {
        setPlaying(false);
        setMediaError(true);
      }
    }
    else { v.pause(); setPlaying(false); }
  }, []);

  const seek = useCallback((delta) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + delta));
  }, []);

  // Atajos de teclado: Espacio, C, flechas
  useEffect(() => {
    const handler = (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target?.closest('.video-wrap') || target.closest('button,[role="slider"],input,textarea,select')) return;
      if (e.code === 'Space') { e.preventDefault(); toggle(); }
      if (e.key === 'c' || e.key === 'C') setCc(v => !v);
      if (e.key === 'ArrowRight') seek(10);
      if (e.key === 'ArrowLeft') seek(-10);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [toggle, seek]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const onTime = () => {
      setCurrentTime(v.currentTime);
      setProgress(v.duration ? (v.currentTime / v.duration) * 100 : 0);
    };
    const onLoad = () => { setDuration(v.duration); setMediaError(false); };
    const onError = () => { setPlaying(false); setMediaError(true); };
    const onEnd = () => { setPlaying(false); setShowOverlay(true); };
    v.addEventListener('timeupdate', onTime);
    v.addEventListener('loadedmetadata', onLoad);
    v.addEventListener('error', onError);
    v.addEventListener('ended', onEnd);
    return () => { v.removeEventListener('timeupdate', onTime); v.removeEventListener('loadedmetadata', onLoad); v.removeEventListener('error', onError); v.removeEventListener('ended', onEnd); };
  }, []);

  // Sincronizar subtítulos
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    Array.from(v.textTracks).forEach(t => { t.mode = cc ? 'showing' : 'hidden'; });
  }, [cc]);

  const handleProgressClick = (e) => {
    const v = videoRef.current;
    if (!v || !v.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    v.currentTime = pct * v.duration;
  };

  const handleProgressKeyDown = (e) => {
    const v = videoRef.current;
    if (!v || !Number.isFinite(v.duration) || v.duration <= 0) return;
    let nextTime;
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        nextTime = v.currentTime + 5;
        break;
      case 'ArrowLeft':
      case 'ArrowDown':
        nextTime = v.currentTime - 5;
        break;
      case 'PageUp':
        nextTime = v.currentTime + 10;
        break;
      case 'PageDown':
        nextTime = v.currentTime - 10;
        break;
      case 'Home':
        nextTime = 0;
        break;
      case 'End':
        nextTime = v.duration;
        break;
      default:
        return;
    }
    e.preventDefault();
    v.currentTime = Math.max(0, Math.min(v.duration, nextTime));
  };

  return (
    <div
      className="video-wrap"
      role="region"
      aria-label={`Reproductor de video: ${title}`}
    >
      <video
        ref={videoRef}
        src={src}
        muted={muted}
        onClick={toggle}
        tabIndex={0}
        aria-keyshortcuts="Space C ArrowRight ArrowLeft"
        style={{ width: '100%', height: '100%', display: 'block', objectFit: 'contain', cursor: 'pointer' }}
        aria-label={title}
      >
        {vttSrc && (
          <track
            kind="subtitles"
            src={vttSrc}
            srcLang="es"
            label="Español"
            default={autoSubtitles}
          />
        )}
      </video>

      {mediaError && (
        <div className="video-error" role="alert">
          No se pudo cargar este video. Comprueba que el archivo exista y que el servidor permita reproducirlo.
        </div>
      )}

      {/* Overlay de play inicial */}
      {showOverlay && !mediaError && (
        <div className="video-overlay" onClick={toggle} aria-hidden="true">
          <div className="video-play-btn">
            <Play size={28} color="var(--purple)" style={{ marginLeft: 3 }} />
          </div>
        </div>
      )}

      {/* Controles */}
      <div className="video-controls">
        {/* Barra de progreso */}
        <div
          style={{ width: '100%', height: 4, background: 'rgba(255,255,255,0.25)', borderRadius: 2, cursor: 'pointer', position: 'relative' }}
          onClick={handleProgressClick}
          role="slider"
          aria-label="Progreso del video"
          aria-valuenow={Math.round(progress)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuetext={`${fmt(currentTime)} de ${fmt(duration)}`}
          tabIndex={0}
          onKeyDown={handleProgressKeyDown}
        >
          <div style={{ width: `${progress}%`, height: '100%', background: '#fff', borderRadius: 2, transition: 'width 0.1s' }} />
        </div>

        <div className="video-btns">
          <button className="video-ctrl-btn" onClick={toggle} aria-label={playing ? 'Pausar (Espacio)' : 'Reproducir (Espacio)'}>
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <button className="video-ctrl-btn" onClick={() => seek(-10)} aria-label="Retroceder 10 segundos (←)">
            <span style={{ fontSize: '0.7rem', fontWeight: 800 }}>−10</span>
          </button>
          <button className="video-ctrl-btn" onClick={() => seek(10)} aria-label="Avanzar 10 segundos (→)">
            <span style={{ fontSize: '0.7rem', fontWeight: 800 }}>+10</span>
          </button>
          <button className="video-ctrl-btn" onClick={() => { setMuted(v => !v); videoRef.current.muted = !muted; }} aria-label={muted ? 'Activar sonido' : 'Silenciar'}>
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <span className="video-time">{fmt(currentTime)} / {fmt(duration)}</span>
          <button
            className={`video-cc-btn${cc ? ' active' : ''}`}
            onClick={() => setCc(v => !v)}
            aria-pressed={cc}
            aria-label={cc ? 'Desactivar subtítulos (C)' : 'Activar subtítulos (C)'}
          >
            CC
          </button>
          <button
            className="video-ctrl-btn"
            onClick={() => videoRef.current?.requestFullscreen?.()}
            aria-label="Pantalla completa"
            style={{ marginLeft: 4 }}
          >
            <Maximize size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
