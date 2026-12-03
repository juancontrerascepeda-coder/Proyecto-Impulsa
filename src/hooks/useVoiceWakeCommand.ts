import { useCallback, useEffect, useRef, useState } from 'react';
import { parseVoiceWakeCommand } from '../utils/voiceCommandParser.ts';

interface UseVoiceWakeCommandOptions {
  onWakeQuery: (query: string) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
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
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const win = window as any;
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function useVoiceWakeCommand({ onWakeQuery }: UseVoiceWakeCommandOptions) {
  const [isSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [isWakeActive, setIsWakeActive] = useState(false);
  const [heardTranscript, setHeardTranscript] = useState('');
  const [wakeStatus, setWakeStatus] = useState<string | null>(null);
  const [wakeError, setWakeError] = useState<string | null>(null);

  const isWakeActiveRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onWakeQueryRef = useRef(onWakeQuery);
  const lastTriggeredRef = useRef<{ query: string; timestamp: number }>({
    query: '',
    timestamp: 0
  });
  const restartTimerRef = useRef<number | null>(null);

  useEffect(() => {
    onWakeQueryRef.current = onWakeQuery;
  }, [onWakeQuery]);

  const stopWakeListening = useCallback((silent = false) => {
    isWakeActiveRef.current = false;
    setIsWakeActive(false);
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    if (!silent) {
      setWakeStatus(null);
      setHeardTranscript('');
    }
  }, []);

  const startRecognitionSession = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setWakeError(
        'Tu navegador no admite el reconocimiento de voz activo. Puedes usar «Dictar por voz» o escribir tu pregunta.'
      );
      setIsWakeActive(false);
      isWakeActiveRef.current = false;
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.lang = 'es-CO';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        if (!isWakeActiveRef.current) return;

        let latestTranscript = '';
        let latestIsFinal = false;

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (result && result[0]?.transcript) {
            latestTranscript = result[0].transcript.trim();
            latestIsFinal = Boolean(result.isFinal);
          }
        }

        if (!latestTranscript) return;
        setHeardTranscript(latestTranscript);

        const parsed = parseVoiceWakeCommand(latestTranscript);
        if (parsed.matched && parsed.wakeOnly) {
          setWakeStatus('¡Te escucho! Di tu pregunta después de «Impulsa, ayúdame a...»');
          return;
        }

        if (parsed.matched && parsed.query && latestIsFinal) {
          const now = Date.now();
          const isDuplicate =
            lastTriggeredRef.current.query.toLowerCase() === parsed.query.toLowerCase() &&
            now - lastTriggeredRef.current.timestamp < 2500;

          if (!isDuplicate) {
            lastTriggeredRef.current = { query: parsed.query, timestamp: now };
            setWakeStatus(`Comando recibido: «${parsed.query}»`);
            onWakeQueryRef.current(parsed.query);
          }
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (!isWakeActiveRef.current) return;

        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setWakeError(
            'Permiso de micrófono denegado. Habilita el micrófono en tu navegador para usar «Impulsa, ayúdame a...».'
          );
          stopWakeListening(true);
          return;
        }

        if (event.error === 'no-speech' || event.error === 'aborted') {
          return;
        }

        setWakeError('Interrupción temporal en el micrófono. Reintentando escucha...');
      };

      recognition.onend = () => {
        if (!isWakeActiveRef.current) return;
        // Re-arm continuous listening automatically when browser ends the segment
        restartTimerRef.current = window.setTimeout(() => {
          if (isWakeActiveRef.current) {
            startRecognitionSession();
          }
        }, 250);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setWakeError('No se pudo iniciar el micrófono para el comando de voz activo.');
      stopWakeListening(true);
    }
  }, [stopWakeListening]);

  const toggleWakeListening = useCallback(() => {
    setWakeError(null);
    if (isWakeActiveRef.current) {
      stopWakeListening();
      return;
    }
    if (!getSpeechRecognitionCtor()) {
      setWakeError(
        'Tu navegador no admite reconocimiento de voz continuo (Web Speech API). Puedes escribir tu pregunta o probar en Chrome/Edge.'
      );
      return;
    }
    isWakeActiveRef.current = true;
    setIsWakeActive(true);
    setWakeStatus('Escuchando... Di «Impulsa, ayúdame a...» seguido de tu consulta.');
    startRecognitionSession();
  }, [startRecognitionSession, stopWakeListening]);

  useEffect(() => {
    return () => {
      stopWakeListening(true);
    };
  }, [stopWakeListening]);

  return {
    isSupported,
    isWakeActive,
    heardTranscript,
    wakeStatus,
    wakeError,
    toggleWakeListening,
    stopWakeListening
  };
}
