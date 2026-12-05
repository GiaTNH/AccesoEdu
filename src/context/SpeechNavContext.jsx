/* oxlint-disable react/only-export-components */
import { createContext, useContext, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAccessibility } from './AccessibilityContext';
import { useAuth } from './AuthContext';
import { voiceService } from '../shared/a11y/voice/VoiceService';
import { describeElement } from '../shared/a11y/voice/accessibleName';

/* oxlint-disable react(only-export-components) */
const fallbackSpeechNav = {
  enabled: false,
  speak: () => false,
  pause: () => {},
  resume: () => {},
  stop: () => {},
  readPage: () => {},
  getVoices: () => [],
  supported: false,
};
const SpeechNavContext = createContext(fallbackSpeechNav);

export function SpeechNavProvider({ children }) {
  const { prefs } = useAccessibility();
  const { user } = useAuth();
  const location = useLocation();
  const enabled = prefs.voiceGuide;
  const focusTimer = useRef(null);
  const lastRoute = useRef('');
  const [currentHour] = useState(() => new Date().getHours());
  const firstName = user?.nombre?.trim().split(/\s+/)[0] || 'Usuario';
  const greeting = currentHour < 12 ? 'Buenos días' : currentHour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const welcomeMessage = location.pathname === '/dashboard'
    ? `${greeting}, ${firstName}.`
    : 'AccesoEdu. Pulsa Alt más H para escuchar la ayuda de navegación por voz.';

  const speak = useCallback((text, interrupt = true) => {
    voiceService.configure({
      enabled,
      rate: prefs.voiceSpeed,
      pitch: prefs.voicePitch ?? 1,
      volume: prefs.voiceVolume ?? 1,
      voiceName: prefs.voiceName || '',
      localOnly: prefs.voiceLocalOnly ?? false,
      welcomeMessage,
    });
    return voiceService.speak(text, { interrupt });
  }, [enabled, prefs.voiceSpeed, prefs.voicePitch, prefs.voiceVolume, prefs.voiceName, prefs.voiceLocalOnly, welcomeMessage]);

  useEffect(() => {
    voiceService.configure({
      enabled,
      rate: prefs.voiceSpeed,
      pitch: prefs.voicePitch ?? 1,
      volume: prefs.voiceVolume ?? 1,
      voiceName: prefs.voiceName || '',
      localOnly: prefs.voiceLocalOnly ?? false,
      welcomeMessage,
    });
    if (!enabled) voiceService.stop();
  }, [enabled, prefs.voiceSpeed, prefs.voicePitch, prefs.voiceVolume, prefs.voiceName, prefs.voiceLocalOnly, welcomeMessage]);

  useEffect(() => {
    const routeKey = `${location.pathname}:${location.pathname === '/dashboard' ? welcomeMessage : ''}`;
    if (!enabled || lastRoute.current === routeKey) return;
    lastRoute.current = routeKey;
    const heading = document.querySelector('h1')?.textContent?.trim();
    const title = heading || document.title?.replace(' | AccesoEdu', '') || 'AccesoEdu';
    const announcement = location.pathname === '/dashboard' ? welcomeMessage : `Página ${title}.`;
    const timer = window.setTimeout(() => speak(announcement), 350);
    return () => window.clearTimeout(timer);
  }, [enabled, location.pathname, speak, welcomeMessage]);

  useEffect(() => {
    if (!enabled) return undefined;
    const describeFocused = event => {
      const element = event.target;
      if (!(element instanceof Element)) return;
      if (element.id === 'page-heading') return;
      window.clearTimeout(focusTimer.current);
      focusTimer.current = window.setTimeout(() => {
        const description = describeElement(element);
        if (description) speak(description);
      }, 160);
    };
    document.addEventListener('focusin', describeFocused);
    return () => {
      document.removeEventListener('focusin', describeFocused);
      window.clearTimeout(focusTimer.current);
    };
  }, [enabled, speak]);

  useEffect(() => {
    if (!enabled) return undefined;
    const observer = new MutationObserver(mutations => {
      for (const mutation of mutations) {
        const nodes = [...mutation.addedNodes, ...(mutation.type === 'characterData' ? [mutation.target] : [])];
        for (const node of nodes) {
          if (!(node instanceof Element)) continue;
          if (node.id === 'sr-announcer') continue;
          if (node.matches?.('[role="alert"], [role="status"], [aria-live]')) {
            const text = node.textContent?.trim();
            if (text) speak(text);
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [enabled, speak]);

  const readPage = useCallback(() => {
    if (!enabled) return;
    const main = document.querySelector('main');
    if (!main) return;
    const blocks = Array.from(main.querySelectorAll('h1,h2,h3,h4,p,li,caption,th,td,img'))
      .filter(element => element.offsetParent !== null)
      .map(element => {
        if (element.tagName === 'IMG') return `Imagen: ${element.alt || 'sin texto alternativo'}`;
        if (['TH', 'TD'].includes(element.tagName)) return element.textContent?.trim();
        if (element.tagName === 'LI') return `Elemento de lista: ${element.textContent?.trim()}`;
        if (/^H[1-4]$/.test(element.tagName)) return `Título nivel ${element.tagName.slice(1)}: ${element.textContent?.trim()}`;
        return element.textContent?.replace(/\s+/g, ' ').trim();
      })
      .filter(Boolean);
    speak(blocks.join('. '));
  }, [enabled, speak]);

  useEffect(() => {
    if (!enabled) return undefined;
    const handleKeys = event => {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target?.isContentEditable) return;
      if (event.altKey && event.key.toLowerCase() === 'h') {
        event.preventDefault();
        speak('Ayuda del asistente de voz. Alt más H ayuda. Alt más R lee la página. Alt más N siguiente bloque. Alt más P bloque anterior. Escape detiene la voz.');
      } else if (event.altKey && event.key.toLowerCase() === 'r') {
        event.preventDefault();
        readPage();
      } else if (event.key === 'Escape') {
        voiceService.stop();
      }
    };
    document.addEventListener('keydown', handleKeys);
    return () => document.removeEventListener('keydown', handleKeys);
  }, [enabled, speak, readPage]);

  const pause = useCallback(() => voiceService.pause(), []);
  const resume = useCallback(() => voiceService.resume(), []);
  const stop = useCallback(() => voiceService.stop(), []);
  const getVoices = useCallback(() => voiceService.getVoices(), []);
  const setEnabled = useCallback((nextEnabled, announceWelcome = true) => {
    voiceService.configure({
      enabled: nextEnabled,
      rate: prefs.voiceSpeed,
      pitch: prefs.voicePitch ?? 1,
      volume: prefs.voiceVolume ?? 1,
      voiceName: prefs.voiceName || '',
      localOnly: prefs.voiceLocalOnly ?? false,
      welcomeMessage,
    });
    voiceService.setEnabled(nextEnabled);
    if (nextEnabled && announceWelcome) {
      voiceService.speak(location.pathname === '/dashboard'
        ? welcomeMessage
        : 'Asistente de voz de AccesoEdu activado. Pulsa Alt más H para escuchar la ayuda.');
    }
  }, [location.pathname, prefs.voiceSpeed, prefs.voicePitch, prefs.voiceVolume, prefs.voiceName, prefs.voiceLocalOnly, welcomeMessage]);

  return (
    <SpeechNavContext.Provider value={{ enabled, speak, pause, resume, stop, setEnabled, readPage, getVoices, supported: voiceService.isSupported() }}>
      {children}
    </SpeechNavContext.Provider>
  );
}

export const useSpeechNav = () => useContext(SpeechNavContext);
