import { Platform } from 'react-native';

export interface SpeakOptions {
  language?: string;
  rate?: number;
  pitch?: number;
  onStart?: () => void;
  onDone?: () => void;
  onStopped?: () => void;
  onError?: () => void;
}

export interface ISpeechEngine {
  speak(text: string, options?: SpeakOptions): Promise<void>;
  stop(): Promise<void>;
}

interface ExpoSpeechModule {
  speak: (
    text: string,
    options?: {
      language?: string;
      rate?: number;
      pitch?: number;
      onStart?: () => void;
      onDone?: () => void;
      onStopped?: () => void;
      onError?: () => void;
    }
  ) => void;
  stop: () => Promise<void> | void;
}

let cachedNativeSpeech: ExpoSpeechModule | null | undefined;

async function getNativeSpeech(): Promise<ExpoSpeechModule | null> {
  if (Platform.OS === 'web') return null;
  if (typeof process !== 'undefined' && process.env?.VITEST) return null;
  if (cachedNativeSpeech !== undefined) return cachedNativeSpeech;

  try {
    const mod = (await import('expo-speech')) as unknown as ExpoSpeechModule;
    if (typeof mod.speak === 'function' && typeof mod.stop === 'function') {
      cachedNativeSpeech = mod;
      return mod;
    }
  } catch {
    // Fallback if expo-speech is unavailable
  }
  cachedNativeSpeech = null;
  return null;
}

const defaultEngine: ISpeechEngine = {
  async speak(text: string, options: SpeakOptions = {}): Promise<void> {
    const language = options.language ?? 'pt-BR';
    const rate = options.rate ?? 1.0;
    const pitch = options.pitch ?? 1.0;

    // 1. Native mobile (iOS / Android) via expo-speech
    const nativeSpeech = await getNativeSpeech();
    if (nativeSpeech) {
      await nativeSpeech.stop();
      nativeSpeech.speak(text, {
        language,
        rate,
        pitch,
        onStart: options.onStart,
        onDone: options.onDone,
        onStopped: options.onStopped,
        onError: options.onError,
      });
      return;
    }

    // 2. Web / Electron via Web Speech API
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new window.SpeechSynthesisUtterance(text);
      utterance.lang = language;
      utterance.rate = rate;
      utterance.pitch = pitch;
      utterance.onstart = () => options.onStart?.();
      utterance.onend = () => options.onDone?.();
      utterance.onerror = () => options.onError?.();
      window.speechSynthesis.speak(utterance);
      return;
    }

    // 3. Headless fallback
    options.onError?.();
  },

  async stop(): Promise<void> {
    const nativeSpeech = await getNativeSpeech();
    if (nativeSpeech) {
      await nativeSpeech.stop();
      return;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  },
};

let activeEngine: ISpeechEngine = defaultEngine;

export function setSpeechEngine(engine: ISpeechEngine | null): void {
  activeEngine = engine ?? defaultEngine;
}

export function speakText(text: string, options?: SpeakOptions): Promise<void> {
  return activeEngine.speak(text, options);
}

export function stopSpeaking(): Promise<void> {
  return activeEngine.stop();
}
