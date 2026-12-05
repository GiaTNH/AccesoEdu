function formatTimestamp(seconds) {
  const milliseconds = Math.max(0, Math.round(seconds * 1000));
  const hours = Math.floor(milliseconds / 3_600_000);
  const minutes = Math.floor((milliseconds % 3_600_000) / 60_000);
  const wholeSeconds = Math.floor((milliseconds % 60_000) / 1000);
  const remainder = milliseconds % 1000;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(wholeSeconds).padStart(2, '0')}.${String(remainder).padStart(3, '0')}`;
}

function escapeCueText(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\s+/g, ' ')
    .trim();
}

export function createWebVtt(chunks, durationSeconds) {
  const cues = (Array.isArray(chunks) ? chunks : [])
    .map(chunk => {
      const rawStart = chunk.timestamp?.[0];
      const rawEnd = chunk.timestamp?.[1];
      const start = rawStart === null || rawStart === undefined ? 0 : Number(rawStart);
      const end = rawEnd === null || rawEnd === undefined ? durationSeconds : Number(rawEnd);
      const text = escapeCueText(String(chunk.text || ''));
      if (!text || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
      return { start, end, text };
    })
    .filter(Boolean);

  if (!cues.length) {
    throw new Error('No se pudieron generar subtítulos sincronizados. Prueba con otro video.');
  }

  return `WEBVTT\n\n${cues.map((cue, index) => (
    `${index + 1}\n${formatTimestamp(cue.start)} --> ${formatTimestamp(cue.end)}\n${cue.text}`
  )).join('\n\n')}\n`;
}

export function updateWebVttTranscript(chunks, transcript, durationSeconds) {
  const words = String(transcript || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) {
    throw new Error('Escribe una transcripción antes de actualizar los subtítulos.');
  }
  const timedChunks = (Array.isArray(chunks) ? chunks : []).filter(chunk => (
    Number.isFinite(Number(chunk.timestamp?.[0]))
    && (Number.isFinite(Number(chunk.timestamp?.[1])) || chunk.timestamp?.[1] == null)
  ));
  const sentences = String(transcript).match(/[^.!?]+[.!?]?/g)?.map(sentence => sentence.trim()).filter(Boolean) || [];
  if (sentences.length >= timedChunks.length) {
    return createWebVtt(timedChunks.map((chunk, index) => {
      const start = Math.floor(index * sentences.length / timedChunks.length);
      const end = Math.floor((index + 1) * sentences.length / timedChunks.length);
      return { ...chunk, text: sentences.slice(start, end).join(' ') };
    }), durationSeconds);
  }

  const weights = timedChunks.map(chunk => Math.max(1, String(chunk.text || '').trim().split(/\s+/).filter(Boolean).length));
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  let wordIndex = 0;
  const revisedChunks = timedChunks.map((chunk, index) => {
    const remaining = words.length - wordIndex;
    const count = index === timedChunks.length - 1
      ? remaining
      : Math.min(remaining, Math.round(words.length * weights[index] / totalWeight));
    const text = words.slice(wordIndex, wordIndex + count).join(' ');
    wordIndex += count;
    return { ...chunk, text };
  });
  return createWebVtt(revisedChunks, durationSeconds);
}
