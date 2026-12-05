import { describe, expect, it } from 'vitest';
import { createWebVtt, updateWebVttTranscript } from './transcriptionFormat';

describe('createWebVtt', () => {
  it('creates synchronized, escaped WebVTT cues from transcript chunks', () => {
    expect(createWebVtt([
      { timestamp: [0, 2.5], text: 'Hola <clase> & bienvenida.' },
      { timestamp: [2.5, 5], text: 'Empezamos ahora.' },
    ], 5)).toBe(
      'WEBVTT\n\n1\n00:00:00.000 --> 00:00:02.500\nHola &lt;clase&gt; &amp; bienvenida.\n\n2\n00:00:02.500 --> 00:00:05.000\nEmpezamos ahora.\n',
    );
  });

  it('uses the audio duration when the final timestamp is open-ended', () => {
    expect(createWebVtt([
      { timestamp: [3, null], text: 'Fin.' },
    ], 7)).toContain('00:00:03.000 --> 00:00:07.000');
  });

  it('reports missing timestamped captions instead of producing an invalid track', () => {
    expect(() => createWebVtt([], 0)).toThrow(/subtítulos sincronizados/i);
  });

  it('updates cue text while preserving the original timing when the teacher edits the transcript', () => {
    const chunks = [
      { timestamp: [0, 2], text: 'Hola a todos.' },
      { timestamp: [2, 4], text: 'Empezamos la clase.' },
    ];

    expect(updateWebVttTranscript(chunks, 'Hola estudiantes. Comenzamos la clase.', 4)).toContain(
      '00:00:00.000 --> 00:00:02.000\nHola estudiantes.',
    );
    expect(updateWebVttTranscript(chunks, 'Hola estudiantes. Comenzamos la clase.', 4)).toContain(
      '00:00:02.000 --> 00:00:04.000\nComenzamos la clase.',
    );
  });
});
