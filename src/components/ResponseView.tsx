import React, { useState, useEffect, useRef } from 'react';
import {
  CategoryKey,
  DetailLevel,
  EducationalResource,
  FeedbackRating,
  ModalityKey,
  PedagogicalResponse
} from '../types/impulsa.ts';
import { formatReadingEaseSummary } from '../utils/pedagogicalMatcher.ts';
import {
  dispatchGenerateTtsAudio,
  dispatchGenerateVisualDiagram
} from '../application/applicationLogic.ts';
import { buildAccessibleVisualDiagramSvg, svgToDataUrl } from '../lib/multimodalHelpers.ts';
import {
  Bookmark,
  BookmarkCheck,
  Volume2,
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  SkipBack,
  Clock,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Download,
  Eye,
  Loader2
} from 'lucide-react';

interface ResponseViewProps {
  response: PedagogicalResponse;
  currentModality: ModalityKey;
  onSelectModality: (mod: ModalityKey) => void;
  detailLevel: DetailLevel;
  onSelectDetailLevel: (level: DetailLevel) => void;
  isSaved: boolean;
  onToggleSave: () => void;
  relatedResources: EducationalResource[];
  onOpenResource: (resource: EducationalResource) => void;
  onSaveResource: (resource: EducationalResource) => void;
  onSwitchToResourcesTab: () => void;
  onRateFeedback?: (rating: 'muy_clara' | 'confusa' | 'mas_apoyo', categoria: CategoryKey) => void;
}

export const ResponseView: React.FC<ResponseViewProps> = ({
  response,
  currentModality,
  onSelectModality,
  detailLevel,
  onSelectDetailLevel,
  isSaved,
  onToggleSave,
  relatedResources,
  onOpenResource,
  onSaveResource,
  onSwitchToResourcesTab,
  onRateFeedback
}) => {
  // TTS State
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [isPausedAudio, setIsPausedAudio] = useState(false);
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [currentSpokenStepIndex, setCurrentSpokenStepIndex] = useState<number>(-1);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Video State
  const [videoSceneIndex, setVideoSceneIndex] = useState<number>(0);
  const [isPlayingVideo, setIsPlayingVideo] = useState<boolean>(false);
  const videoIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Feedback & Server Multimodal State
  const [feedbackSubmitted, setFeedbackSubmitted] = useState<string | null>(null);
  const [multimodalNotice, setMultimodalNotice] = useState<string | null>(null);
  const [serverAudioUrl, setServerAudioUrl] = useState<string | null>(null);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [visualDiagramUrl, setVisualDiagramUrl] = useState<string | null>(null);
  const [isGeneratingDiagram, setIsGeneratingDiagram] = useState(false);

  const steps = response.pasos[detailLevel];
  const readingEase = formatReadingEaseSummary(steps, detailLevel);

  // Stop speech when response or detail level changes
  useEffect(() => {
    stopSpeech();
    stopVideo();
    setVideoSceneIndex(0);
    setFeedbackSubmitted(null);
    setServerAudioUrl(null);
    setVisualDiagramUrl(null);
    setMultimodalNotice(null);
  }, [response.categoria, detailLevel]);

  // Clean up speech and intervals on unmount
  useEffect(() => {
    return () => {
      stopSpeech();
      stopVideo();
    };
  }, []);

  // Web Speech API Text-to-Speech logic
  const handleTogglePlayAudio = () => {
    if (!('speechSynthesis' in window)) {
      setMultimodalNotice(
        'Tu navegador no cuenta con síntesis de voz automática, pero puedes leer el guion adaptado en pantalla.'
      );
      return;
    }

    if (isPlayingAudio && !isPausedAudio) {
      window.speechSynthesis.pause();
      setIsPausedAudio(true);
      return;
    }

    if (isPausedAudio) {
      window.speechSynthesis.resume();
      setIsPausedAudio(false);
      return;
    }

    // Start fresh
    window.speechSynthesis.cancel();

    const fullScript = `${response.titulo}. Idea principal: ${response.ideaPrincipal}. Pasos a seguir: ${steps
      .map((s, idx) => `Paso ${idx + 1}: ${s}`)
      .join('. ')}`;

    const utterance = new SpeechSynthesisUtterance(fullScript);
    utterance.lang = 'es-ES';
    utterance.rate = speechRate;
    utteranceRef.current = utterance;

    utterance.onstart = () => {
      setIsPlayingAudio(true);
      setIsPausedAudio(false);
      setCurrentSpokenStepIndex(0);
    };

    utterance.onboundary = (e) => {
      // Rough sentence boundary detection to highlight steps
      if (e.name === 'sentence' || e.charIndex > 0) {
        const charRatio = e.charIndex / fullScript.length;
        const approximateStep = Math.min(steps.length - 1, Math.floor(charRatio * steps.length));
        setCurrentSpokenStepIndex(approximateStep);
      }
    };

    utterance.onend = () => {
      setIsPlayingAudio(false);
      setIsPausedAudio(false);
      setCurrentSpokenStepIndex(-1);
    };

    utterance.onerror = () => {
      setIsPlayingAudio(false);
      setIsPausedAudio(false);
      setCurrentSpokenStepIndex(-1);
    };

    window.speechSynthesis.speak(utterance);
  };

  const stopSpeech = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlayingAudio(false);
    setIsPausedAudio(false);
    setCurrentSpokenStepIndex(-1);
  };

  const handleChangeRate = (rate: number) => {
    setSpeechRate(rate);
    if (isPlayingAudio) {
      stopSpeech();
    }
  };

  const handleGenerateServerAudio = async () => {
    if (isGeneratingAudio) return;
    setIsGeneratingAudio(true);
    setMultimodalNotice(null);
    const fullScript = `${response.titulo}. Idea principal: ${response.ideaPrincipal}. ${steps
      .map((s, idx) => `Paso ${idx + 1}: ${s}`)
      .join('. ')}`;

    try {
      const result = await dispatchGenerateTtsAudio({
        text: fullScript,
        pedagogicalNeed: 'auditivo_subtitulos'
      });
      setServerAudioUrl(result.audioDataUrl);
      setMultimodalNotice(`Audio generado con ${result.modelUsed}. Ya puedes reproducirlo o descargarlo.`);
    } catch (err) {
      setMultimodalNotice(
        err instanceof Error
          ? `${err.message} Puedes usar «Escuchar ahora» en tu navegador.`
          : 'No pudimos generar el archivo WAV desde el servidor. Usa «Escuchar ahora» en el navegador.'
      );
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  const handleGenerateVisualDiagram = async () => {
    if (isGeneratingDiagram) return;
    setIsGeneratingDiagram(true);
    try {
      const result = await dispatchGenerateVisualDiagram({
        prompt: `${response.titulo}: ${response.ideaPrincipal}`,
        title: response.titulo,
        summary: response.ideaPrincipal,
        steps: steps.slice(0, 4).map((s, i) => ({ numero: i + 1, accion: s })),
        pedagogicalNeed: 'apoyo_visual'
      });
      setVisualDiagramUrl(result.imageUrl);
    } catch {
      const fallbackSvg = buildAccessibleVisualDiagramSvg({
        title: response.titulo,
        summary: response.ideaPrincipal,
        steps: steps.slice(0, 4).map((s, i) => ({ numero: i + 1, accion: s })),
        pedagogicalNeed: 'apoyo_visual'
      });
      setVisualDiagramUrl(svgToDataUrl(fallbackSvg));
    } finally {
      setIsGeneratingDiagram(false);
    }
  };

  // Video playback simulation
  const handleTogglePlayVideo = () => {
    if (isPlayingVideo) {
      stopVideo();
    } else {
      setIsPlayingVideo(true);
      const totalScenes = response.videoCapsule.length;
      videoIntervalRef.current = setInterval(() => {
        setVideoSceneIndex((prev) => {
          if (prev < totalScenes - 1) {
            return prev + 1;
          } else {
            stopVideo();
            return 0;
          }
        });
      }, 3000);
    }
  };

  const stopVideo = () => {
    if (videoIntervalRef.current) {
      clearInterval(videoIntervalRef.current);
      videoIntervalRef.current = null;
    }
    setIsPlayingVideo(false);
  };

  const handlePrevVideoScene = () => {
    stopVideo();
    const totalScenes = response.videoCapsule.length;
    setVideoSceneIndex((prev) => (prev - 1 + totalScenes) % totalScenes);
  };

  const handleNextVideoScene = () => {
    stopVideo();
    const totalScenes = response.videoCapsule.length;
    setVideoSceneIndex((prev) => (prev + 1) % totalScenes);
  };

  const handleFeedback = (ratingText: string, ratingCode: 'muy_clara' | 'confusa' | 'mas_apoyo') => {
    setFeedbackSubmitted(ratingText);
    onRateFeedback?.(ratingCode, response.categoria);
  };

  const currentScene = response.videoCapsule[videoSceneIndex] || response.videoCapsule[0];

  return (
    <div
      id="response-container"
      className="max-w-4xl mx-auto px-4 sm:px-6 mb-12 animate-in fade-in slide-in-from-bottom-3 duration-200"
    >
      <div className="bg-white rounded-3xl shadow-lg border-2 border-blue-100 p-6 sm:p-8 hc-card relative">
        {/* Cabecera de la respuesta */}
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full border border-blue-200/60">
                <span>📘</span> {response.categoriaLabel}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500 hc-muted bg-slate-50 px-2.5 py-1 rounded-full border border-slate-200">
                <Clock className="w-3 h-3 text-slate-400" />
                <span>{readingEase.readingTimeSeconds}s de lectura</span>
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
              {response.titulo}
            </h2>
          </div>

          {/* Nivel de detalle & Guardar */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Botones de complejidad de lectura fácil */}
            <div
              className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50 hc-card"
              role="group"
              aria-label="Nivel de detalle de la explicación"
            >
              <button
                type="button"
                onClick={() => onSelectDetailLevel('breve')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  detailLevel === 'breve'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                aria-pressed={detailLevel === 'breve'}
              >
                Más breve
              </button>
              <button
                type="button"
                onClick={() => onSelectDetailLevel('normal')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  detailLevel === 'normal'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                aria-pressed={detailLevel === 'normal'}
              >
                Normal
              </button>
              <button
                type="button"
                onClick={() => onSelectDetailLevel('detallada')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  detailLevel === 'detallada'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                aria-pressed={detailLevel === 'detallada'}
              >
                Más detallada
              </button>
            </div>

            {/* Guardar estrategia */}
            <button
              type="button"
              onClick={onToggleSave}
              aria-pressed={isSaved}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                isSaved
                  ? 'bg-amber-100 border-amber-300 text-amber-900 shadow-xs'
                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              {isSaved ? (
                <>
                  <BookmarkCheck className="w-4 h-4 text-amber-700" />
                  <span>¡Guardada en Pautas de estudio!</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4 text-slate-400" />
                  <span>Guardar pauta de estudio</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* PESTAÑAS MULTIMODALES DUA (Texto | Imágenes | Audio | Video) */}
        <div className="mt-5 mb-6">
          <p className="text-xs font-bold text-slate-600 hc-muted mb-2.5">
            Elige cómo prefieres explorar esta explicación:
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" role="tablist" aria-label="Formatos multimodales DUA">
            <button
              type="button"
              role="tab"
              aria-selected={currentModality === 'texto'}
              onClick={() => onSelectModality('texto')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl font-bold text-xs transition-all ${
                currentModality === 'texto'
                  ? 'border-2 border-blue-600 bg-blue-50/80 text-blue-700 shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="text-base">📝</span>
              <span>1. Paso a paso (Texto)</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={currentModality === 'imagen'}
              onClick={() => onSelectModality('imagen')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl font-bold text-xs transition-all ${
                currentModality === 'imagen'
                  ? 'border-2 border-blue-600 bg-blue-50/80 text-blue-700 shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="text-base">🖼️</span>
              <span>2. Con Imágenes</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={currentModality === 'audio'}
              onClick={() => onSelectModality('audio')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl font-bold text-xs transition-all ${
                currentModality === 'audio'
                  ? 'border-2 border-blue-600 bg-blue-50/80 text-blue-700 shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="text-base">🔊</span>
              <span>3. Escuchar Audio</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={currentModality === 'video'}
              onClick={() => onSelectModality('video')}
              className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl font-bold text-xs transition-all ${
                currentModality === 'video'
                  ? 'border-2 border-blue-600 bg-blue-50/80 text-blue-700 shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="text-base">🎬</span>
              <span>4. Ver Video</span>
            </button>
          </div>
        </div>

        {/* 1. MODO TEXTO PASO A PASO */}
        {currentModality === 'texto' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            {/* Idea principal en Lectura Fácil */}
            <div className="bg-blue-50/80 border-2 border-blue-200/80 rounded-2xl p-4 sm:p-5 hc-card">
              <span className="inline-block text-xs font-extrabold uppercase tracking-wider text-blue-800 mb-1">
                Idea principal (Lectura Fácil)
              </span>
              <p className="text-sm sm:text-base text-slate-900 font-medium leading-relaxed">
                {response.ideaPrincipal}
              </p>
            </div>

            {/* Lista de pasos numerados */}
            <div className="space-y-3" role="list">
              {steps.map((stepText, idx) => (
                <div
                  key={idx}
                  role="listitem"
                  className="flex items-start gap-3.5 p-4 rounded-2xl bg-slate-50/80 border border-slate-200/90 hc-card hover:bg-white hover:border-blue-300 transition-all shadow-xs"
                >
                  <span className="w-8 h-8 rounded-full bg-blue-600 text-white font-extrabold text-sm flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                    {idx + 1}
                  </span>
                  <p className="text-sm sm:text-base text-slate-800 leading-relaxed font-medium">
                    {stepText}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 2. MODO IMÁGENES Y PICTOGRAMAS (ARASAAC / APOYO VISUAL) */}
        {currentModality === 'imagen' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 hc-card">
              <div>
                <p className="text-xs font-bold uppercase text-amber-800">
                  Apoyo visual y pictogramas estructurados (ARASAAC / DUA)
                </p>
                <p className="text-xs text-amber-900 mt-0.5">
                  Cada tarjeta ilustra una acción concreta y puedes generar un esquema visual descargable.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateVisualDiagram}
                disabled={isGeneratingDiagram}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold disabled:opacity-60"
              >
                {isGeneratingDiagram ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
                <span>{isGeneratingDiagram ? 'Creando esquema...' : 'Ver esquema visual (.svg)'}</span>
              </button>
            </div>

            {visualDiagramUrl && (
              <div className="bg-white rounded-2xl border-2 border-sky-200 p-4 space-y-2">
                <img
                  src={visualDiagramUrl}
                  alt={`Esquema visual: ${response.titulo}`}
                  className="w-full max-w-xl mx-auto rounded-xl border border-slate-200"
                />
                <div className="flex justify-end">
                  <a
                    href={visualDiagramUrl}
                    download="impulsa-guia-esquema.svg"
                    className="inline-flex items-center gap-1 text-xs font-bold text-sky-800 hover:underline"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar esquema (.svg)</span>
                  </a>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {response.pictogramas.map((pic) => (
                <div
                  key={pic.id}
                  className={`bg-white rounded-2xl border-2 p-5 flex items-start gap-4 shadow-xs hc-card transition-transform hover:-translate-y-0.5 ${pic.color || 'border-slate-200'}`}
                >
                  <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center text-3xl shrink-0 shadow-inner">
                    {pic.icono}
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm sm:text-base mb-1">
                      {pic.titulo}
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 hc-muted leading-relaxed">
                      {pic.texto}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 3. MODO AUDIO / VOZ EN TIEMPO REAL */}
        {currentModality === 'audio' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            <div className="bg-indigo-50/80 border-2 border-indigo-200 rounded-2xl p-6 text-center hc-card">
              <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center mx-auto mb-3 shadow-md text-2xl">
                <Volume2 className="w-7 h-7" />
              </div>
              <h3 className="font-bold text-slate-900 text-base mb-1">
                Escuchar explicación en voz alta
              </h3>
              <p className="text-xs text-slate-600 hc-muted mb-5 max-w-md mx-auto">
                Voz adaptada y pausada para facilitar la comprensión auditiva. Puedes regular la velocidad y seguir el texto resaltado.
              </p>

              {/* Botones de control de voz */}
              <div className="flex flex-wrap items-center justify-center gap-3 mb-5">
                <button
                  type="button"
                  onClick={handleTogglePlayAudio}
                  className="hc-btn-primary inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm px-5 py-2.5 rounded-xl shadow-xs transition-colors"
                >
                  {isPlayingAudio && !isPausedAudio ? (
                    <>
                      <Pause className="w-4 h-4" />
                      <span>Pausar</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-white" />
                      <span>{isPausedAudio ? 'Reanudar' : 'Escuchar ahora'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={stopSpeech}
                  disabled={!isPlayingAudio && !isPausedAudio}
                  className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors disabled:opacity-40"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Detener</span>
                </button>

                {/* Control de velocidad */}
                <div className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1 text-xs">
                  <span className="text-slate-500 font-medium px-2">Velocidad:</span>
                  <button
                    type="button"
                    onClick={() => handleChangeRate(0.8)}
                    className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                      speechRate === 0.8
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Lenta (0.8x)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeRate(1.0)}
                    className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                      speechRate === 1.0
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Normal (1x)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleGenerateServerAudio}
                  disabled={isGeneratingAudio}
                  className="inline-flex items-center gap-1.5 bg-white hover:bg-indigo-50 text-indigo-800 border border-indigo-300 font-semibold text-xs px-3.5 py-2.5 rounded-xl transition-colors disabled:opacity-60"
                >
                  {isGeneratingAudio ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>{isGeneratingAudio ? 'Generando audio (.wav)...' : 'Generar audio descargable (.wav)'}</span>
                </button>
              </div>

              {serverAudioUrl && (
                <div className="max-w-md mx-auto mb-4 p-3 rounded-xl bg-white border border-indigo-200 space-y-2">
                  <audio controls src={serverAudioUrl} className="w-full h-9" />
                  <a
                    href={serverAudioUrl}
                    download="impulsa-explicacion.wav"
                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-800 hover:underline"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar archivo WAV</span>
                  </a>
                </div>
              )}

              {multimodalNotice && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mb-3 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold text-left"
                >
                  {multimodalNotice}
                </div>
              )}

              {/* Guion de lectura con seguimiento visual */}
              <div className="text-left bg-white rounded-2xl p-4 sm:p-5 border border-indigo-100 space-y-2 text-xs sm:text-sm text-slate-800 hc-card">
                <p className="font-bold text-indigo-900 uppercase tracking-wider text-[11px] mb-1">
                  Guion transcrito sincronizado:
                </p>
                <p className="p-2 rounded-lg bg-indigo-50/50 mb-3 leading-relaxed">
                  {response.audioScript.guion}
                </p>
                <div className="space-y-2">
                  {steps.map((st, i) => (
                    <div
                      key={i}
                      className={`p-2.5 rounded-xl border transition-all ${
                        currentSpokenStepIndex === i
                          ? 'bg-indigo-100 border-indigo-400 font-bold text-indigo-950 scale-[1.01]'
                          : 'border-slate-100 bg-slate-50/50 text-slate-700'
                      }`}
                    >
                      <span className="text-indigo-600 font-bold mr-2">Paso {i + 1}:</span>
                      <span>{st}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 4. MODO VIDEO DEMOSTRATIVO CON SUBTÍTULOS ACCESIBLES Y LSE */}
        {currentModality === 'video' && (
          <div className="space-y-4 animate-in fade-in duration-150">
            <div className="bg-slate-900 rounded-2xl overflow-hidden text-white shadow-xl">
              {/* Barra superior de la cápsula */}
              <div className="bg-slate-800/90 px-4 py-2.5 flex items-center justify-between border-b border-slate-700">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse"></span>
                  <span className="text-xs font-bold tracking-wide uppercase text-slate-200">
                    Cápsula de Video Accesible · DUA
                  </span>
                </div>
                <span className="text-[11px] bg-blue-600/90 text-white font-semibold px-2 py-0.5 rounded-full">
                  Paso {videoSceneIndex + 1} de {response.videoCapsule.length}
                </span>
              </div>

              {/* Escenario central animado */}
              <div className="p-6 sm:p-8 flex flex-col items-center text-center">
                <div className="w-full max-w-xl bg-slate-800/80 border border-slate-700 rounded-2xl p-6 sm:p-8 mb-4 min-h-[220px] flex flex-col items-center justify-center relative">
                  {/* Icono de la acción */}
                  <div className="text-6xl mb-3 animate-bounce duration-1000">
                    {currentScene.icon}
                  </div>
                  <h4 className="text-lg sm:text-xl font-bold text-white mb-2">
                    {currentScene.title}
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-300 mb-4 max-w-md">
                    {currentScene.actionTip}
                  </p>

                  {/* Subtítulos de alto contraste (amarillo sobre negro, WCAG AAA) */}
                  <div className="w-full bg-black/90 text-yellow-300 border border-yellow-500/30 px-4 py-2.5 rounded-xl font-medium text-xs sm:text-sm shadow-md">
                    <span className="font-bold text-white mr-1.5">[Subtítulo]:</span>{' '}
                    {currentScene.subtitle}
                  </div>
                </div>

                {/* Apoyo en Lengua de Señas (LSE / LSM) descriptiva */}
                <div className="w-full max-w-xl bg-slate-800/50 border border-slate-700/80 rounded-xl p-3 mb-5 text-left flex items-start gap-3">
                  <span className="text-xl">🤟</span>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-blue-300">
                      Adaptación en Lengua de Señas (LSE / LSM)
                    </p>
                    <p className="text-xs text-slate-300 mt-0.5">
                      {currentScene.signLanguageDesc}
                    </p>
                  </div>
                </div>

                {/* Controles de reproducción */}
                <div className="flex flex-wrap items-center justify-center gap-2.5 w-full">
                  <button
                    type="button"
                    onClick={handlePrevVideoScene}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-medium text-xs transition-colors flex items-center gap-1"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                    <span>Paso anterior</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleTogglePlayVideo}
                    className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs px-5 py-2.5 rounded-xl transition-colors shadow-md"
                  >
                    {isPlayingVideo ? (
                      <>
                        <Pause className="w-4 h-4" />
                        <span>Pausar video</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-white" />
                        <span>Reproducir cápsula completa</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleNextVideoScene}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-medium text-xs transition-colors flex items-center gap-1"
                  >
                    <span>Siguiente paso</span>
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    aria-disabled="true"
                    aria-describedby="resp-lsc-unconnected"
                    onClick={() =>
                      setMultimodalNotice(
                        'El avatar o video en Lengua de Señas (LSC/LSE) aún no está conectado al backend; revisa la descripción textual y subtítulos de la escena.'
                      )
                    }
                    className="px-3.5 py-2 rounded-xl bg-slate-800/70 text-slate-300 border border-slate-600 font-semibold text-xs cursor-not-allowed"
                  >
                    Video LSC (Sin backend conectado)
                  </button>
                </div>

                <p id="resp-lsc-unconnected" className="text-[11px] text-slate-400 mt-3">
                  El video interpretado en Lengua de Señas está marcado con aria-disabled mientras se conecta al servicio backend.
                </p>

                {multimodalNotice && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="mt-3 w-full max-w-xl p-2.5 rounded-xl bg-amber-950/80 border border-amber-500/40 text-amber-200 text-xs font-semibold"
                  >
                    {multimodalNotice}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* REPOSITORIO EDUCATIVO ESTRUCTURADO VINCULADO */}
        {relatedResources.length > 0 && (
          <div className="mt-8 pt-6 border-t border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>📚</span> Recursos verificados del Repositorio Educativo
                </h3>
                <p className="text-xs text-slate-500 hc-muted">
                  Materiales estructurados recomendados por docentes para complementar esta tarea:
                </p>
              </div>
              <button
                type="button"
                onClick={onSwitchToResourcesTab}
                className="text-xs font-bold text-blue-600 hover:text-blue-800 self-start sm:self-auto flex items-center gap-1"
              >
                <span>Ver todo el repositorio</span>
                <span>→</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {relatedResources.map((res) => (
                <div
                  key={res.id}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-white transition-all flex flex-col justify-between gap-3 hc-card shadow-xs"
                >
                  <div className="flex items-start gap-3">
                    <span className="text-2xl p-1 bg-white rounded-lg border border-slate-200/60 shadow-xs">
                      {res.icono}
                    </span>
                    <div>
                      <span className="inline-block text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full mb-1 border border-blue-200/50">
                        {res.fuente}
                      </span>
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                        {res.titulo}
                      </h4>
                      <p className="text-xs text-slate-600 hc-muted mt-1 leading-relaxed">
                        {res.descripcion}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => onOpenResource(res)}
                      className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1"
                    >
                      <span>Abrir en asistente</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSaveResource(res)}
                      className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 transition-colors"
                    >
                      ⭐ Guardar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MÓDULO DE RETROALIMENTACIÓN DEL USUARIO (Requerimiento RF-05 y Paso 5 de Ayuda) */}
        <div className="mt-7 pt-5 border-t border-slate-100 bg-slate-50/80 -mx-6 -mb-6 sm:-mx-8 sm:-mb-8 p-6 rounded-b-3xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5 text-blue-600" />
                <span>5. Valora esta respuesta para ayudarnos a mejorar</span>
              </p>
              <p className="text-xs text-slate-500 hc-muted">
                ¿Fue clara, útil y fácil de entender? (Se guarda de forma privada y anónima)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Valoración de la respuesta">
              <button
                type="button"
                onClick={() => handleFeedback('Muy clara y útil', 'muy_clara')}
                className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all ${
                  feedbackSubmitted === 'Muy clara y útil'
                    ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                    : 'bg-white hover:bg-emerald-50 hover:border-emerald-300 text-slate-700 border-slate-200'
                }`}
              >
                <span>😊</span>
                <span>Muy clara y útil</span>
              </button>

              <button
                type="button"
                onClick={() => handleFeedback('Algo confusa', 'confusa')}
                className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all ${
                  feedbackSubmitted === 'Algo confusa'
                    ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
                    : 'bg-white hover:bg-amber-50 hover:border-amber-300 text-slate-700 border-slate-200'
                }`}
              >
                <span>😐</span>
                <span>Algo confusa</span>
              </button>

              <button
                type="button"
                onClick={() => handleFeedback('Necesito más apoyo', 'mas_apoyo')}
                className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all ${
                  feedbackSubmitted === 'Necesito más apoyo'
                    ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                    : 'bg-white hover:bg-rose-50 hover:border-rose-300 text-slate-700 border-slate-200'
                }`}
              >
                <span>🙋</span>
                <span>Necesito más apoyo</span>
              </button>
            </div>
          </div>

          {feedbackSubmitted && (
            <div
              role="status"
              aria-live="polite"
              className="mt-3 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 flex items-center gap-2 animate-in fade-in duration-200"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                ¡Muchas gracias! Registramos tu valoración («{feedbackSubmitted}») para seguir haciendo más accesibles las explicaciones.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
