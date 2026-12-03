import React, { useEffect, useRef, useState } from 'react';
import { CustomPedagogicalResource, PedagogicalNeed } from '../types/impulsa.ts';
import { Mic, MicOff, Volume2, Send, Radio, AlertCircle } from 'lucide-react';

interface LiveVoiceTutorProps {
  pedagogicalNeed: PedagogicalNeed;
  activeResources: CustomPedagogicalResource[];
}

interface TranscriptLine {
  id: string;
  speaker: 'student' | 'tutor';
  text: string;
}

function floatTo16BitPCMBase64(float32Array: Float32Array): string {
  const int16 = new Int16Array(float32Array.length);
  for (let i = 0; i < float32Array.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32Array[i]));
    int16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64PCMToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const float32 = new Float32Array(bytes.byteLength / 2);
  for (let i = 0; i < float32.length; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

export const LiveVoiceTutor: React.FC<LiveVoiceTutorProps> = ({
  pedagogicalNeed,
  activeResources
}) => {
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptLine[]>([]);
  const [quickText, setQuickText] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const isLiveRef = useRef<boolean>(false);
  const statusRef = useRef<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const updateStatus = (next: 'idle' | 'connecting' | 'live' | 'error') => {
    statusRef.current = next;
    setStatus(next);
  };

  const clearScheduledAudio = () => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {}
    });
    activeSourcesRef.current.clear();
    if (outputAudioCtxRef.current) {
      nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
    }
  };

  const cleanupResources = () => {
    isLiveRef.current = false;
    clearScheduledAudio();

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {}
      processorRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }
    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }
    if (wsRef.current) {
      const wsToClose = wsRef.current;
      wsRef.current = null;
      try {
        wsToClose.onopen = null;
        wsToClose.onmessage = null;
        wsToClose.onerror = null;
        wsToClose.onclose = null;
        wsToClose.close();
      } catch {}
    }
  };

  const stopSession = () => {
    cleanupResources();
    updateStatus('idle');
  };

  useEffect(() => {
    return () => {
      cleanupResources();
    };
  }, []);

  const appendTranscriptChunk = (speaker: 'student' | 'tutor', chunk: string) => {
    if (!chunk) return;
    setTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.speaker === speaker) {
        const updated = [...prev];
        updated[updated.length - 1] = { ...last, text: `${last.text}${chunk}` };
        return updated;
      }
      return [...prev, { id: `tr-${Date.now()}-${Math.random()}`, speaker, text: chunk }];
    });
  };

  const playPcm24k = (base64Audio: string) => {
    const ctx = outputAudioCtxRef.current;
    if (!ctx) return;

    const float32 = base64PCMToFloat32(base64Audio);
    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.getChannelData(0).set(float32);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const startTime = Math.max(ctx.currentTime, nextStartTimeRef.current);
    source.start(startTime);
    nextStartTimeRef.current = startTime + buffer.duration;

    activeSourcesRef.current.add(source);
    source.onended = () => {
      activeSourcesRef.current.delete(source);
    };
  };

  const startSession = async () => {
    cleanupResources();
    setErrorMsg(null);
    updateStatus('connecting');

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const outCtx = new AudioCtx({ sampleRate: 24000 });
      if (outCtx.state === 'suspended') await outCtx.resume();
      outputAudioCtxRef.current = outCtx;
      nextStartTimeRef.current = outCtx.currentTime;

      const contextText = activeResources
        .filter((r) => r.isActiveInAi)
        .map((r) => `${r.titulo}: ${r.contenido}`)
        .join(' | ')
        .slice(0, 1200);

      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${wsProto}//${window.location.host}/api/live-voice?need=${encodeURIComponent(
        pedagogicalNeed
      )}&context=${encodeURIComponent(contextText)}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.status === 'connected') {
            isLiveRef.current = true;
            updateStatus('live');
          } else if (payload.audio) {
            playPcm24k(payload.audio);
          } else if (payload.outputTranscript) {
            appendTranscriptChunk('tutor', payload.outputTranscript);
          } else if (payload.inputTranscript) {
            appendTranscriptChunk('student', payload.inputTranscript);
          } else if (payload.interrupted) {
            clearScheduledAudio();
          } else if (payload.error) {
            cleanupResources();
            setErrorMsg(payload.error);
            updateStatus('error');
          } else if (payload.status === 'closed') {
            stopSession();
          }
        } catch {}
      };

      ws.onerror = () => {
        cleanupResources();
        setErrorMsg('No se pudo conectar la sesión de voz en vivo. Verifica tu conexión e intenta de nuevo.');
        updateStatus('error');
      };

      ws.onclose = () => {
        if (statusRef.current !== 'error') {
          cleanupResources();
          updateStatus('idle');
        }
      };

      // Capture microphone if available (16kHz Int16 PCM)
      if (navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              sampleRate: 16000,
              channelCount: 1,
              echoCancellation: true,
              noiseSuppression: true
            }
          });
          if (wsRef.current !== ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          streamRef.current = stream;

          const inCtx = new AudioCtx({ sampleRate: 16000 });
          inputAudioCtxRef.current = inCtx;
          const source = inCtx.createMediaStreamSource(stream);
          const processor = inCtx.createScriptProcessor(4096, 1, 1);
          processorRef.current = processor;

          processor.onaudioprocess = (e) => {
            if (!isLiveRef.current || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
            const inputData = e.inputBuffer.getChannelData(0);
            const b64 = floatTo16BitPCMBase64(inputData);
            wsRef.current.send(JSON.stringify({ audio: b64 }));
          };

          source.connect(processor);
          processor.connect(inCtx.destination);
        } catch {
          if (wsRef.current === ws && statusRef.current !== 'error') {
            setErrorMsg(
              'No detectamos micrófono o permiso de audio. Puedes activar la conversación y enviar mensajes escritos abajo para escuchar al tutor.'
            );
          }
        }
      }
    } catch {
      cleanupResources();
      setErrorMsg('No fue posible iniciar el sistema de audio en este navegador.');
      updateStatus('error');
    }
  };

  const handleSendTextToVoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickText.trim() || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    const text = quickText.trim();
    wsRef.current.send(JSON.stringify({ text }));
    appendTranscriptChunk('student', ` ${text}`);
    setQuickText('');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 sm:p-8 text-center hc-card shadow-sm">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 text-xs font-extrabold uppercase tracking-wider mb-4">
          <Radio className="w-3.5 h-3.5" />
          <span>Conversación por Voz en Tiempo Real · Gemini Live</span>
        </div>

        <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2">
          Habla con Impulsa como si estuvieras con un tutor
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 hc-muted max-w-xl mx-auto mb-6 leading-relaxed">
          Respuestas habladas pausadas, claras y adaptadas a tus recursos pedagógicos. Incluye subtítulos en vivo para mayor accesibilidad.
        </p>

        {/* Botón principal accesible */}
        <div className="flex flex-col items-center gap-4">
          {status === 'live' || status === 'connecting' ? (
            <button
              type="button"
              onClick={stopSession}
              className="inline-flex items-center gap-3 px-7 py-4 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-base shadow-lg transition-all"
            >
              <MicOff className="w-5 h-5" />
              <span>{status === 'connecting' ? 'Conectando...' : 'Finalizar conversación de voz'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={startSession}
              className="hc-btn-primary inline-flex items-center gap-3 px-7 py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-base shadow-lg transition-all"
            >
              <Mic className="w-5 h-5" />
              <span>Iniciar conversación por voz</span>
            </button>
          )}

          {status === 'live' && (
            <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-xl">
              <Volume2 className="w-4 h-4 text-emerald-600 animate-pulse" />
              <span>Escuchando y respondiendo en tiempo real... Habla despacio y con calma.</span>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="mt-5 max-w-xl mx-auto p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-start gap-2 text-left">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Entrada escrita complementaria durante sesión viva */}
        {status === 'live' && (
          <form onSubmit={handleSendTextToVoice} className="mt-6 max-w-xl mx-auto flex gap-2">
            <input
              type="text"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder="También puedes escribir aquí si prefieres que el tutor te responda con voz..."
              className="flex-1 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs inline-flex items-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              <span>Enviar</span>
            </button>
          </form>
        )}
      </div>

      {/* Subtítulos en vivo */}
      <div className="bg-slate-900 text-white rounded-3xl p-5 sm:p-6 border-2 border-slate-800 shadow-lg">
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-800">
          <span className="text-xs font-extrabold uppercase tracking-wider text-yellow-300">
            Subtítulos en Vivo (WCAG AAA)
          </span>
          <span className="text-[11px] text-slate-400">Transcripción automática bidireccional</span>
        </div>

        {transcripts.length === 0 ? (
          <p className="text-xs sm:text-sm text-slate-400 italic py-4 text-center">
            Los subtítulos de tu voz y de las respuestas del tutor aparecerán aquí en texto grande y alto contraste.
          </p>
        ) : (
          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {transcripts.map((line) => (
              <div
                key={line.id}
                className={`p-3 rounded-2xl text-sm leading-relaxed ${
                  line.speaker === 'tutor'
                    ? 'bg-slate-800 text-yellow-300 border border-yellow-500/30'
                    : 'bg-blue-950/70 text-blue-100 border border-blue-800/60'
                }`}
              >
                <span className="font-extrabold uppercase text-[11px] mr-2 text-white">
                  {line.speaker === 'tutor' ? 'Tutor Impulsa:' : 'Tú:'}
                </span>
                <span>{line.text}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
