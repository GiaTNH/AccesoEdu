import { createContext, useContext, useCallback, useEffect } from 'react';
import { useAccessibility } from './AccessibilityContext';

/* oxlint-disable react(only-export-components) */
const SpeechNavContext = createContext(null);

function getSpanishVoice(voices) {
  const preferredLanguages = ['es-PE', 'es-MX', 'es-419'];
  for (const language of preferredLanguages) {
    const voice = voices.find(item => item.lang.toLowerCase() === language.toLowerCase());
    if (voice) return voice;
  }

  const browserLanguage = navigator.language;
  return voices.find(item => item.lang.toLowerCase() === browserLanguage.toLowerCase())
    || voices.find(item => item.lang.toLowerCase().startsWith('es'));
}

export function SpeechNavProvider({ children }) {
  const { prefs } = useAccessibility();
  const enabled = prefs.voiceGuide;

  const speak = useCallback((text, interrupt = true) => {
    if (!enabled || !text || !('speechSynthesis' in window)) return false;
    const synth = window.speechSynthesis;
    if (interrupt) synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = navigator.language || 'es-PE';
    utterance.rate = prefs.voiceSpeed;
    const voice = getSpanishVoice(synth.getVoices());
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
    synth.speak(utterance);
    return true;
  }, [enabled, prefs.voiceSpeed]);

  useEffect(() => {
    if (!enabled && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  }, [enabled]);

  return (
    <SpeechNavContext.Provider value={{ enabled, speak }}>
      {children}
    </SpeechNavContext.Provider>
  );
}

export const useSpeechNav = () => useContext(SpeechNavContext);
