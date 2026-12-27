/** The part of the browser speech API used here; TypeScript does not ship it. */
interface SpeechResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}
interface SpeechRecognizer {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SpeechRecognizerConstructor = new () => SpeechRecognizer;

function recognizer(): SpeechRecognizerConstructor | null {
  if (typeof window === 'undefined') return null;
  const scope = window as unknown as Record<string, SpeechRecognizerConstructor | undefined>;
  return scope['SpeechRecognition'] ?? scope['webkitSpeechRecognition'] ?? null;
}

export const isSpeechSupported = (): boolean => recognizer() !== null;

export interface SpeechSession {
  /** Ends listening and keeps what was heard. */
  stop(): void;
  /** Ends listening and forgets it. */
  cancel(): void;
}

const PROBLEMS: Record<string, string> = {
  'not-allowed': 'Allow the microphone for this site to talk to Nori.',
  'service-not-allowed': 'Speech input is turned off in this browser.',
  'audio-capture': 'No microphone was found.',
  network: 'Speech input needs a connection. You can type instead.',
  'no-speech': 'I did not hear anything. Try again.',
};

/**
 * Listens until the person pauses, then reports the whole sentence once. The browser does the
 * recognising, and some browsers send the audio to their own service to do it.
 */
export function startListening(handlers: {
  onHearing: (text: string) => void;
  onDone: (text: string, problem: string | null) => void;
}): SpeechSession | null {
  const Recognizer = recognizer();
  if (!Recognizer) return null;
  const speech = new Recognizer();
  speech.lang = navigator.language;
  speech.interimResults = true;
  speech.continuous = false;
  let heard = '';
  let problem: string | null = null;
  let isCancelled = false;

  speech.onresult = (event) => {
    heard = Array.from(event.results, (result) => result[0]?.transcript ?? '').join('');
    if (!isCancelled) handlers.onHearing(heard);
  };
  speech.onerror = ({ error }) => {
    if (error !== 'aborted') problem = PROBLEMS[error] ?? 'Speech input stopped. Try again.';
  };
  speech.onend = () => {
    if (!isCancelled) handlers.onDone(heard.trim(), problem);
  };
  speech.start();
  return {
    stop: () => speech.stop(),
    cancel: () => {
      isCancelled = true;
      speech.abort();
    },
  };
}
