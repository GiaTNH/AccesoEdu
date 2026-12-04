import { beforeEach, describe, expect, it, vi } from 'vitest';
import { voiceService } from './VoiceService';

describe('VoiceService', () => {
  beforeEach(() => {
    voiceService.queue = [];
    voiceService.active = null;
    voiceService.configure({ enabled: false });
  });

  it('does not speak when disabled', () => {
    expect(voiceService.speak('Texto')).toBe(false);
  });

  it('splits long text by sentences', () => {
    const text = 'Primera frase. Segunda frase.';
    expect(voiceService.splitText(text)).toEqual(['Primera frase.', 'Segunda frase.']);
  });

  it('stops and clears queued speech', () => {
    voiceService.queue = ['uno', 'dos'];
    const cancel = vi.fn();
    window.speechSynthesis = { cancel };
    window.SpeechSynthesisUtterance = vi.fn();
    voiceService.stop();
    expect(voiceService.queue).toEqual([]);
  });

  it('speaks using an available Spanish voice', () => {
    const utterances = [];
    class MockUtterance {
      constructor(text) {
        this.text = text;
      }
    }
    const spanishVoice = { name: 'Spanish', lang: 'es-ES', localService: true };
    window.SpeechSynthesisUtterance = MockUtterance;
    window.speechSynthesis = {
      getVoices: () => [spanishVoice],
      speak: utterance => utterances.push(utterance),
      cancel: vi.fn(),
      resume: vi.fn(),
    };
    voiceService.configure({ enabled: true, voiceName: '', localOnly: false });

    expect(voiceService.speak('Prueba de audio')).toBe(true);
    expect(utterances).toHaveLength(1);
    expect(utterances[0].text).toBe('Prueba de audio');
    expect(utterances[0].voice).toBe(spanishVoice);
  });
});
