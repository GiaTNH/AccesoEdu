import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  ffmpeg: null,
  transcriber: null,
  pipeline: vi.fn(),
}));

vi.mock('@ffmpeg/core?url', () => ({ default: 'ffmpeg-core.js' }));
vi.mock('@ffmpeg/core/wasm?url', () => ({ default: 'ffmpeg-core.wasm' }));
vi.mock('@ffmpeg/ffmpeg', () => ({
  FFmpeg: class {
    constructor() {
      return mocks.ffmpeg;
    }
  },
}));
vi.mock('@huggingface/transformers', () => ({
  pipeline: mocks.pipeline,
}));

function createWav(duration) {
  const bytesPerSecond = 32_000;
  const dataSize = duration * bytesPerSecond;
  const wav = new Uint8Array(44 + dataSize);
  const view = new DataView(wav.buffer);
  wav.set([82, 73, 70, 70], 0);
  view.setUint32(4, 36 + dataSize, true);
  wav.set([87, 65, 86, 69, 102, 109, 116, 32], 8);
  view.setUint32(16, 16, true);
  view.setUint32(28, bytesPerSecond, true);
  wav.set([100, 97, 116, 97], 36);
  view.setUint32(40, dataSize, true);
  return wav;
}

describe('transcribeVideoFile', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal('crypto', { randomUUID: () => 'test-id' });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:audio');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const segments = {
      'audio-test-id-000.wav': createWav(2),
      'audio-test-id-001.wav': createWav(1),
    };
    mocks.ffmpeg = {
      load: vi.fn().mockResolvedValue(true),
      writeFile: vi.fn().mockResolvedValue(true),
      exec: vi.fn().mockResolvedValue(0),
      listDir: vi.fn().mockResolvedValue(Object.keys(segments).map(name => ({ name, isDir: false }))),
      readFile: vi.fn(path => Promise.resolve(segments[path])),
      deleteFile: vi.fn().mockResolvedValue(true),
    };
    mocks.transcriber = vi.fn()
      .mockResolvedValueOnce({
        text: 'Hola',
        chunks: [{ timestamp: [0, 1], text: 'Hola' }],
      })
      .mockResolvedValueOnce({
        text: 'clase',
        chunks: [{ timestamp: [0, 1], text: 'clase' }],
      });
    mocks.pipeline.mockResolvedValue(mocks.transcriber);
  });

  it('transcribes audio segments sequentially and offsets subtitle timestamps', async () => {
    const { transcribeVideoFile } = await import('./transcriptionService');
    const progress = vi.fn();
    const result = await transcribeVideoFile(new File(['video'], 'clase.mp4'), progress);

    expect(mocks.ffmpeg.exec).toHaveBeenCalledWith(expect.arrayContaining([
      '-f', 'segment',
      '-segment_time', '60',
      'audio-test-id-%03d.wav',
    ]));
    expect(mocks.transcriber).toHaveBeenCalledTimes(2);
    expect(result.transcript).toBe('Hola clase');
    expect(result.duration).toBe(3);
    expect(result.subtitleChunks.map(chunk => chunk.timestamp)).toEqual([[0, 1], [2, 3]]);
    expect(await result.subtitleFile.text()).toContain('00:00:02.000 --> 00:00:03.000');
    expect(progress).toHaveBeenCalledWith('Transcribiendo fragmento 1 de 2…');
    expect(progress).toHaveBeenCalledWith('Transcribiendo fragmento 2 de 2…');
    expect(mocks.ffmpeg.deleteFile).toHaveBeenCalledWith('video-test-id.mp4');
    expect(mocks.ffmpeg.deleteFile).toHaveBeenCalledWith('audio-test-id-000.wav');
    expect(mocks.ffmpeg.deleteFile).toHaveBeenCalledWith('audio-test-id-001.wav');
  });
});
