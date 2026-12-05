import coreURL from '@ffmpeg/core?url';
import wasmURL from '@ffmpeg/core/wasm?url';
import { createWebVtt } from './transcriptionFormat';

const MODEL_ID = 'Xenova/whisper-tiny';
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const TRANSCRIPTION_SEGMENT_SECONDS = 60;
let ffmpegPromise;
let transcriberPromise;

function makeTranscriber(onProgress) {
  if (!transcriberPromise) {
    transcriberPromise = import('@huggingface/transformers')
      .then(({ pipeline }) => pipeline('automatic-speech-recognition', MODEL_ID, {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: onProgress,
      }))
      .catch(error => {
        transcriberPromise = null;
        throw error;
      });
  }
  return transcriberPromise;
}

function makeFfmpeg() {
  if (!ffmpegPromise) {
    ffmpegPromise = import('@ffmpeg/ffmpeg')
      .then(async ({ FFmpeg }) => {
        const ffmpeg = new FFmpeg();
        await ffmpeg.load({ coreURL, wasmURL });
        return ffmpeg;
      })
      .catch(error => {
        ffmpegPromise = null;
        throw error;
      });
  }
  return ffmpegPromise;
}

function getExtension(fileName) {
  const extension = fileName.split('.').pop()?.toLowerCase() || '';
  return /^[a-z0-9]{1,8}$/.test(extension) ? extension : 'mp4';
}

function getWavDuration(audioData) {
  const view = new DataView(audioData.buffer, audioData.byteOffset, audioData.byteLength);
  let bytesPerSecond = 0;
  for (let offset = 12; offset + 8 <= view.byteLength;) {
    const chunkName = String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3),
    );
    const chunkSize = view.getUint32(offset + 4, true);
    if (chunkName === 'fmt ' && chunkSize >= 16) bytesPerSecond = view.getUint32(offset + 16, true);
    if (chunkName === 'data' && bytesPerSecond > 0) return chunkSize / bytesPerSecond;
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  throw new Error('No se pudo leer la duración del audio extraído.');
}

export async function transcribeVideoFile(file, onProgress = () => {}) {
  if (!(file instanceof File) || !file.size) {
    throw new Error('Selecciona un video válido antes de generar la transcripción.');
  }
  if (file.size > MAX_VIDEO_BYTES) {
    throw new Error('El video supera el límite de 100 MB para procesarlo en este navegador.');
  }

  onProgress('Preparando el procesador de audio…');
  const ffmpeg = await makeFfmpeg();
  const suffix = crypto.randomUUID();
  const inputPath = `video-${suffix}.${getExtension(file.name)}`;
  const audioPrefix = `audio-${suffix}-`;
  const audioPattern = `${audioPrefix}%03d.wav`;
  let audioPaths = [];
  let inputWritten = false;

  try {
    await ffmpeg.writeFile(inputPath, new Uint8Array(await file.arrayBuffer()));
    inputWritten = true;
    onProgress('Extrayendo el audio en fragmentos…');
    const exitCode = await ffmpeg.exec([
      '-i', inputPath,
      '-map', '0:a:0',
      '-vn',
      '-ac', '1',
      '-ar', '16000',
      '-c:a', 'pcm_s16le',
      '-f', 'segment',
      '-segment_time', String(TRANSCRIPTION_SEGMENT_SECONDS),
      '-reset_timestamps', '1',
      '-segment_format', 'wav',
      audioPattern,
    ]);
    audioPaths = (await ffmpeg.listDir('/'))
      .filter(entry => !entry.isDir && entry.name.startsWith(audioPrefix) && entry.name.endsWith('.wav'))
      .map(entry => entry.name)
      .sort((left, right) => (
        Number(left.slice(audioPrefix.length, -4)) - Number(right.slice(audioPrefix.length, -4))
      ));
    if (exitCode !== 0) {
      throw new Error('No se pudo extraer el audio. Comprueba que el video tenga una pista de sonido.');
    }
    if (!audioPaths.length) {
      throw new Error('No se pudo extraer el audio. Comprueba que el video tenga una pista de sonido.');
    }

    await ffmpeg.deleteFile(inputPath);
    inputWritten = false;

    onProgress('Cargando el modelo gratuito de transcripción…');
    const transcriber = await makeTranscriber(details => {
      if (details.status === 'progress' && Number.isFinite(details.progress)) {
        onProgress(`Descargando el modelo: ${Math.round(details.progress)}%`);
      }
    });

    const transcriptParts = [];
    const subtitleChunks = [];
    let duration = 0;
    for (let index = 0; index < audioPaths.length; index += 1) {
      const audioData = await ffmpeg.readFile(audioPaths[index]);
      const segmentDuration = getWavDuration(audioData);
      const audioBlob = new Blob([
        audioData.buffer.slice(audioData.byteOffset, audioData.byteOffset + audioData.byteLength),
      ], { type: 'audio/wav' });
      const audioUrl = URL.createObjectURL(audioBlob);

      try {
        onProgress(`Transcribiendo fragmento ${index + 1} de ${audioPaths.length}…`);
        const result = await transcriber(audioUrl, {
          language: 'spanish',
          task: 'transcribe',
          return_timestamps: true,
          chunk_length_s: 30,
          stride_length_s: 5,
        });
        const text = String(result.text || '').trim();
        if (text) transcriptParts.push(text);

        for (const chunk of Array.isArray(result.chunks) ? result.chunks : []) {
          const rawStart = chunk.timestamp?.[0];
          const rawEnd = chunk.timestamp?.[1];
          const start = rawStart == null ? 0 : Number(rawStart);
          const end = rawEnd == null ? segmentDuration : Number(rawEnd);
          if (Number.isFinite(start) && Number.isFinite(end) && end > start) {
            subtitleChunks.push({
              ...chunk,
              timestamp: [duration + start, duration + end],
            });
          }
        }
        duration += segmentDuration;
      } finally {
        URL.revokeObjectURL(audioUrl);
      }
    }

    const transcript = transcriptParts.join(' ').replace(/\s+/g, ' ').trim();
    if (!transcript) throw new Error('No se detectó voz en el video.');

    const vtt = createWebVtt(subtitleChunks, duration);
    const baseName = file.name.replace(/\.[^.]+$/, '').slice(0, 120) || 'video';
    return {
      transcript,
      subtitleFile: new File([vtt], `${baseName}.vtt`, { type: 'text/vtt' }),
      subtitleChunks,
      duration,
    };
  } finally {
    for (const audioPath of audioPaths) await ffmpeg.deleteFile(audioPath);
    if (inputWritten) await ffmpeg.deleteFile(inputPath);
  }
}
