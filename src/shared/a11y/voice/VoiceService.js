const DEFAULT_SETTINGS = Object.freeze({
  enabled: false,
  rate: 1,
  pitch: 1,
  volume: 1,
  voiceName: '',
  localOnly: false,
  welcomeMessage: '',
  mode: 'navigation',
});

class VoiceService {
  constructor() {
    if (VoiceService.instance) return VoiceService.instance;
    this.settings = { ...DEFAULT_SETTINGS };
    this.queue = [];
    this.active = null;
    this.listeners = new Set();
    this.hasUnlocked = false;
    this.boundFirstGesture = this.unlock.bind(this);
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.boundFirstGesture, { once: true, capture: true });
      window.addEventListener('pointerdown', this.boundFirstGesture, { once: true, capture: true });
    }
    VoiceService.instance = this;
  }

  isSupported() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined';
  }

  configure(settings = {}) {
    this.settings = { ...this.settings, ...settings };
  }

  getVoices() {
    if (!this.isSupported()) return [];
    return window.speechSynthesis.getVoices().filter(voice => (
      !this.settings.localOnly || voice.localService
    ));
  }

  unlock() {
    if (!this.settings.enabled || !this.isSupported() || this.hasUnlocked) return;
    this.hasUnlocked = true;
    const welcome = this.settings.welcomeMessage
      || 'AccesoEdu. Pulsa Alt más H para escuchar la ayuda de navegación por voz.';
    this.speak(welcome);
  }

  splitText(text) {
    const value = String(text || '').replace(/\s+/g, ' ').trim();
    if (!value) return [];
    const sentences = value.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map(part => part.trim()).filter(Boolean) || [value];
    const chunks = [];
    for (const sentence of sentences) {
      if (sentence.length <= 180) {
        chunks.push(sentence);
      } else {
        const words = sentence.split(/\s+/);
        let chunk = '';
        for (const word of words) {
          if ((`${chunk} ${word}`).trim().length > 180 && chunk) {
            chunks.push(chunk.trim());
            chunk = word;
          } else {
            chunk = `${chunk} ${word}`.trim();
          }
        }
        if (chunk) chunks.push(chunk);
      }
    }
    return chunks;
  }

  speak(text, { interrupt = true } = {}) {
    if (!this.settings.enabled || !text) return false;
    if (!this.isSupported()) return false;

    if (interrupt) this.stop();
    const chunks = this.splitText(text);
    chunks.forEach(chunk => this.queue.push(chunk));
    this.playNext();
    if (typeof window.speechSynthesis.resume === 'function') {
      window.setTimeout(() => window.speechSynthesis.resume(), 100);
    }
    return true;
  }

  playNext() {
    if (this.active || this.queue.length === 0 || !this.isSupported()) return;
    const text = this.queue.shift();
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = this.getPreferredVoice()?.lang || 'es-PE';
    utterance.rate = this.settings.rate;
    utterance.pitch = this.settings.pitch;
    utterance.volume = this.settings.volume;
    utterance.voice = this.getPreferredVoice();
    utterance.onend = () => {
      this.active = null;
      this.playNext();
    };
    utterance.onerror = () => {
      this.active = null;
      this.playNext();
    };
    this.active = utterance;
    window.speechSynthesis.speak(utterance);
  }

  getPreferredVoice() {
    const voices = this.getVoices();
    if (!voices.length) return null;
    if (this.settings.voiceName) {
      const selected = voices.find(voice => voice.name === this.settings.voiceName);
      if (selected) return selected;
    }
    const preferredLanguages = ['es-PE', 'es-MX', 'es-419', 'es-ES'];
    for (const language of preferredLanguages) {
      const exact = voices.find(voice => voice.lang.toLowerCase() === language.toLowerCase());
      if (exact) return exact;
      const starts = voices.find(voice => voice.lang.toLowerCase().startsWith(language.toLowerCase().slice(0, 3)));
      if (starts) return starts;
    }
    return voices.find(voice => voice.lang.toLowerCase().startsWith('es')) || voices[0];
  }

  pause() {
    if (this.isSupported()) window.speechSynthesis.pause();
  }

  resume() {
    if (this.isSupported()) window.speechSynthesis.resume();
  }

  stop() {
    this.queue = [];
    this.active = null;
    if (this.isSupported()) window.speechSynthesis.cancel();
  }

  setEnabled(enabled) {
    this.settings.enabled = Boolean(enabled);
    if (!enabled) {
      this.hasUnlocked = false;
      this.stop();
    } else {
      this.hasUnlocked = false;
    }
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify(event) {
    this.listeners.forEach(listener => listener(event));
  }
}

export const voiceService = new VoiceService();
