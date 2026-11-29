import { SupportedLanguage } from '@/types/domain';

export interface SpeechCapabilities {
  recognitionSupported: boolean;
  synthesisSupported: boolean;
  availableVoiceLangs: string[];
  hasNativeVoiceForLanguage: (lang: SupportedLanguage) => boolean;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

export interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function detectSpeechCapabilities(): SpeechCapabilities {
  const recognitionSupported = Boolean(getSpeechRecognitionCtor());
  const synthesisSupported =
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof window.SpeechSynthesisUtterance !== 'undefined';

  const voices = synthesisSupported ? window.speechSynthesis.getVoices() : [];
  const availableVoiceLangs = Array.from(new Set(voices.map((v) => v.lang))).filter(Boolean);

  const hasNativeVoiceForLanguage = (lang: SupportedLanguage): boolean => {
    if (!synthesisSupported) return false;
    if (voices.length === 0) return true; // Voices often load asynchronously on first speak()
    const prefix = lang.split('-')[0].toLowerCase();
    return voices.some(
      (v) => v.lang.toLowerCase() === lang.toLowerCase() || v.lang.toLowerCase().startsWith(prefix)
    );
  };

  return {
    recognitionSupported,
    synthesisSupported,
    availableVoiceLangs,
    hasNativeVoiceForLanguage,
  };
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !window.speechSynthesis) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore synthesis cancel errors in headless browsers
  }
}

export function speakSlowly(
  text: string,
  lang: SupportedLanguage,
  options?: {
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: (reason: string) => void;
  }
): boolean {
  if (
    typeof window === 'undefined' ||
    !window.speechSynthesis ||
    typeof window.SpeechSynthesisUtterance === 'undefined'
  ) {
    options?.onError?.('Speech synthesis is unavailable in this browser; showing on-screen text.');
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const langLower = lang.toLowerCase();
    const prefix = langLower.split('-')[0];

    const exactVoice = voices.find((v) => v.lang.toLowerCase() === langLower);
    const fallbackVoice =
      exactVoice ||
      voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));

    if (fallbackVoice) {
      utterance.voice = fallbackVoice;
      utterance.lang = fallbackVoice.lang;
    } else {
      utterance.lang = lang;
    }

    // Gentle ~0.8x rate for senior comprehension
    utterance.rate = options?.rate ?? 0.8;
    utterance.pitch = 1.0;

    utterance.onstart = () => options?.onStart?.();
    utterance.onend = () => options?.onEnd?.();
    utterance.onerror = () => {
      options?.onError?.('Audio playback could not start; please read the prompt on screen.');
    };

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    options?.onError?.('Speech playback failed; text reminder remains visible.');
    return false;
  }
}

export function mapSpeechErrorToFriendlyMessage(errorCode: string): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was blocked. Please allow mic access or tap a quick response button below.';
    case 'no-speech':
      return 'No speech was detected. Please speak clearly or tap a large response button below.';
    case 'audio-capture':
      return 'No microphone was found on this device. You can use the tap buttons below anytime.';
    case 'network':
      return 'Browser speech recognition service is unreachable offline. Please use the tap buttons or type your reply.';
    case 'language-not-supported':
      return 'This browser does not support speech recognition for the selected language. Use the quick buttons or switch to Indian English.';
    default:
      return 'Voice recognition stopped unexpectedly. Please try again or tap a response button below.';
  }
}

export function startSpeechRecognition(params: {
  lang: SupportedLanguage;
  onStart?: () => void;
  onInterim?: (transcript: string) => void;
  onFinal: (transcript: string) => void;
  onError: (friendlyMessage: string, rawCode: string) => void;
  onEnd?: () => void;
}): { stop: () => void } | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    params.onError(
      'Voice microphone recognition is not supported in this browser. Please use the tap buttons or text simulator below.',
      'unsupported'
    );
    return null;
  }

  try {
    const recognition = new Ctor();
    recognition.lang = params.lang;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    let finalTranscript = '';

    recognition.onstart = () => {
      params.onStart?.();
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result[0]?.transcript ?? '';
        if (result.isFinal) {
          finalTranscript += `${text} `;
        } else {
          interim += text;
        }
      }
      if (interim.trim()) {
        params.onInterim?.(interim.trim());
      }
      if (finalTranscript.trim()) {
        params.onFinal(finalTranscript.trim());
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      params.onError(mapSpeechErrorToFriendlyMessage(event.error), event.error);
    };

    recognition.onend = () => {
      params.onEnd?.();
    };

    recognition.start();
    return {
      stop: () => {
        try {
          recognition.stop();
        } catch {
          // Ignore stop errors if recognition already ended
        }
      },
    };
  } catch {
    params.onError(
      'Could not start microphone recognition. Please use the response buttons below.',
      'start-failed'
    );
    return null;
  }
}
