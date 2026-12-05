import coreURL from '@ffmpeg/core?url';
import wasmURL from '@ffmpeg/core/wasm?url';
import { createWebVtt } from './transcriptionFormat';

const MODEL_ID = 'Xenova/whisper-tiny';
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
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
  const audioPath = `audio-${suffix}.wav`;
  let inputWritten = false;
  let audioWritten = false;

  try {
    await ffmpeg.writeFile(inputPath, new Uint8Array(await file.arrayBuffer()));
    inputWritten = true;
    onProgress('Extrayendo el audio localmente…');
    const exitCode = await ffmpeg.exec([
      '-i', inputPath,
      '-map', '0:a:0',
      '-vn',
      '-ac', '1',
      '-ar', '16000',
      '-c:a', 'pcm_s16le',
      '-f', 'wav',
      audioPath,
    ]);
    if (exitCode !== 0) {
      throw new Error('No se pudo extraer el audio. Comprueba que el video tenga una pista de sonido.');
    }
    audioWritten = true;
    const audioData = await ffmpeg.readFile(audioPath);
    const duration = getWavDuration(audioData);
    const audioBlob = new Blob([
      audioData.buffer.slice(audioData.byteOffset, audioData.byteOffset + audioData.byteLength),
    ], { type: 'audio/wav' });
    const audioUrl = URL.createObjectURL(audioBlob);

    try {
      onProgress('Cargando el modelo gratuito de transcripción…');
      const transcriber = await makeTranscriber(details => {
        if (details.status === 'progress' && Number.isFinite(details.progress)) {
          onProgress(`Descargando el modelo: ${Math.round(details.progress)}%`);
        }
      });
      onProgress('Transcribiendo el video en este dispositivo…');
      const result = await transcriber(audioUrl, {
        language: 'spanish',
        task: 'transcribe',
        return_timestamps: true,
        chunk_length_s: 30,
        stride_length_s: 5,
      });
      const transcript = String(result.text || '').trim();
      if (!transcript) throw new Error('No se detectó voz en el video.');

      const vtt = createWebVtt(result.chunks, duration);
      const baseName = file.name.replace(/\.[^.]+$/, '').slice(0, 120) || 'video';
      return {
        transcript,
        subtitleFile: new File([vtt], `${baseName}.vtt`, { type: 'text/vtt' }),
        subtitleChunks: result.chunks,
        duration,
      };
    } finally {
      URL.revokeObjectURL(audioUrl);
    }
  } finally {
    if (audioWritten) await ffmpeg.deleteFile(audioPath);
    if (inputWritten) await ffmpeg.deleteFile(inputPath);
  }
}
