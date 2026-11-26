import { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, SkipBack, SkipForward, Mic } from 'lucide-react';
import { announce } from './AppLayout';

export function AudioPlayer({ text, title }) {
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [rate, setRate] = useState(1);
  const uttRef = useRef(null);

  const stop = useCallback(() => {
    window.speechSynthesis.cancel();
    setSpeaking(false);
    setPaused(false);
  }, []);

  useEffect(() => () => stop(), [stop]);

  const speak = () => {
    if (!window.speechSynthesis) { announce('Tu navegador no soporta síntesis de voz.'); return; }
    stop();
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = 'es-ES';
    utt.rate = rate;
    utt.onstart = () => { setSpeaking(true); setPaused(false); announce('Reproduciendo lección en voz'); };
    utt.onend = () => { setSpeaking(false); setPaused(false); announce('Lección de audio finalizada'); };
    utt.onerror = () => { setSpeaking(false); setPaused(false); };
    uttRef.current = utt;
    window.speechSynthesis.speak(utt);
  };

  const togglePause = () => {
    if (!speaking) return;
    if (paused) {
      window.speechSynthesis.resume();
      setPaused(false);
      announce('Audio reanudado');
    } else {
      window.speechSynthesis.pause();
      setPaused(true);
      announce('Audio pausado');
    }
  };

  const changeRate = (r) => {
    setRate(r);
    if (speaking) { stop(); setTimeout(speak, 100); }
  };

  return (
    <div className="audio-player">
      <div className="audio-avatar">
        <Mic size={32} color="#fff" aria-hidden="true" />
      </div>
      <p style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 4 }}>{title}</p>
      <p style={{ color: 'var(--text-sec)', fontSize: '0.8rem', marginBottom: 16 }}>
        Síntesis de voz en español · Web Speech API
      </p>

      {/* Velocidad */}
      <div style={{ display: 'flex', gap: 6, justifyContent: 'center', marginBottom: 16 }} role="group" aria-label="Velocidad de reproducción">
        {[0.75, 1, 1.25, 1.5].map(r => (
          <button
            key={r}
            onClick={() => changeRate(r)}
            className={rate === r ? 'btn btn-primary' : 'btn btn-secondary'}
            style={{ padding: '5px 10px', fontSize: '0.75rem', borderRadius: 8 }}
            aria-pressed={rate === r}
          >
            {r}×
          </button>
        ))}
      </div>

      <div className="audio-btns">
        {!speaking ? (
          <button className="btn btn-primary" onClick={speak} aria-label="Escuchar lección con voz en español">
            <Play size={16} aria-hidden="true" /> Escuchar lección
          </button>
        ) : (
          <>
            <button className="btn btn-secondary" onClick={togglePause} aria-label={paused ? 'Reanudar audio' : 'Pausar audio'}>
              {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
              {paused ? 'Reanudar' : 'Pausar'}
            </button>
            <button className="btn btn-ghost" onClick={stop} aria-label="Detener audio">
              Detener
            </button>
          </>
        )}
      </div>

      {speaking && (
        <p style={{ marginTop: 12, fontSize: '0.75rem', color: 'var(--purple)', fontWeight: 600 }} aria-live="polite">
          {paused ? '⏸ Pausado' : '🔊 Reproduciendo…'}
        </p>
      )}
    </div>
  );
}
