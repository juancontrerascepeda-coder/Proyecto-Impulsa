import React, { useEffect, useRef, useState } from 'react';
import type { AutonomousVideoScene } from '../types/impulsa.ts';
import { buildVideoSceneSvg } from '../lib/autonomousMedia.ts';
import { svgToDataUrl } from '../lib/multimodalHelpers.ts';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Pause,
  Play,
  RotateCcw,
  Volume2
} from 'lucide-react';

interface AutonomousVideoPlayerProps {
  title: string;
  scenes: AutonomousVideoScene[];
  audioDataUrl?: string;
  modelUsed?: string;
  compact?: boolean;
}

export const AutonomousVideoPlayer: React.FC<AutonomousVideoPlayerProps> = ({
  title,
  scenes,
  audioDataUrl,
  modelUsed = 'impulsa-video-dua',
  compact = false
}) => {
  const safeScenes = scenes.length > 0 ? scenes : [];
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<0.85 | 1.0>(1.0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const currentScene = safeScenes[Math.min(activeIndex, Math.max(0, safeScenes.length - 1))];

  useEffect(() => {
    setActiveIndex(0);
    setIsPlaying(false);
  }, [title, safeScenes.length]);

  useEffect(() => {
    if (!isPlaying || safeScenes.length === 0) return;

    const currentDurMs = Math.max(3, currentScene?.duracionSeg || 6) * 1000;
    const effectiveMs = Math.round(currentDurMs / playbackRate);

    const timer = setTimeout(() => {
      setActiveIndex((prev) => {
        if (prev + 1 < safeScenes.length) {
          return prev + 1;
        }
        setIsPlaying(false);
        return prev;
      });
    }, effectiveMs);

    return () => clearTimeout(timer);
  }, [isPlaying, activeIndex, safeScenes.length, currentScene?.duracionSeg, playbackRate]);

  if (!currentScene) return null;

  const sceneSrc =
    currentScene.svgEscena ||
    svgToDataUrl(buildVideoSceneSvg(currentScene, safeScenes.length, title));

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      audioRef.current?.pause();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      return;
    }

    if (activeIndex >= safeScenes.length - 1) {
      setActiveIndex(0);
    }
    setIsPlaying(true);

    if (audioRef.current && audioDataUrl) {
      audioRef.current.playbackRate = playbackRate;
      if (activeIndex >= safeScenes.length - 1) {
        audioRef.current.currentTime = 0;
      }
      audioRef.current.play().catch(() => {});
    }
  };

  const handleRestart = () => {
    setActiveIndex(0);
    setIsPlaying(true);
    if (audioRef.current && audioDataUrl) {
      audioRef.current.currentTime = 0;
      audioRef.current.playbackRate = playbackRate;
      audioRef.current.play().catch(() => {});
    }
  };

  const handleSpeakCurrentScene = () => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      `Escena ${currentScene.numero}: ${currentScene.titulo}. ${currentScene.guionVoz}`
    );
    utterance.lang = 'es-ES';
    utterance.rate = playbackRate;
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div
      className="bg-slate-900 text-white rounded-2xl border border-slate-700 overflow-hidden shadow-sm"
      aria-label={`Reproductor de cápsula de video educativo: ${title}`}
    >
      <div className="px-3.5 py-2.5 bg-slate-800/90 border-b border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Film className="w-4 h-4 text-indigo-300 shrink-0" />
          <span className="font-bold truncate">{title}</span>
          <span className="text-[11px] text-slate-300 shrink-0">
            Escena {activeIndex + 1} de {safeScenes.length}
          </span>
        </div>
        <span className="text-[11px] text-indigo-200 font-medium">
          Cápsula visual · {modelUsed}
        </span>
      </div>

      {/* Marco visual de escena */}
      <div className={`bg-slate-950 flex items-center justify-center ${compact ? 'p-2' : 'p-3'}`}>
        <img
          src={sceneSrc}
          alt={`Escena ${currentScene.numero}: ${currentScene.titulo}. ${currentScene.guionVoz}`}
          className="w-full max-w-xl rounded-xl border border-slate-700 bg-white aspect-video object-contain"
        />
      </div>

      {/* Subtítulos accesibles en vivo */}
      <div className="px-4 py-2.5 bg-slate-950/90 border-t border-slate-800">
        <p role="status" aria-live="polite" className="text-xs sm:text-sm text-slate-100 leading-relaxed">
          <strong className="text-indigo-300">Subtítulo:</strong> {currentScene.guionVoz}
        </p>
      </div>

      {/* Barra de controles */}
      <div className="px-3.5 py-2.5 bg-slate-800/80 border-t border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleTogglePlay}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pausar' : 'Reproducir video'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setActiveIndex((prev) => Math.max(0, prev - 1));
            }}
            disabled={activeIndex === 0}
            aria-label="Escena anterior"
            className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setActiveIndex((prev) => Math.min(safeScenes.length - 1, prev + 1));
            }}
            disabled={activeIndex >= safeScenes.length - 1}
            aria-label="Siguiente escena"
            className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-40"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleRestart}
            aria-label="Reiniciar video"
            className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPlaybackRate((r) => (r === 1.0 ? 0.85 : 1.0))}
            className="px-2 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-[11px] font-semibold"
          >
            Velocidad {playbackRate === 0.85 ? '0.85x' : '1x'}
          </button>

          {!audioDataUrl && (
            <button
              type="button"
              onClick={handleSpeakCurrentScene}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-[11px] font-semibold"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Narrar escena</span>
            </button>
          )}

          <a
            href={sceneSrc}
            download={`impulsa-escena-${currentScene.numero}.svg`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-[11px] font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Guardar lámina</span>
          </a>
        </div>
      </div>

      {/* Selector rápido de escenas */}
      <div className="px-3.5 py-2 bg-slate-900 border-t border-slate-800 flex flex-wrap gap-1.5">
        {safeScenes.map((sc, idx) => (
          <button
            key={sc.numero}
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setActiveIndex(idx);
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
              idx === activeIndex
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {sc.numero}. {sc.titulo}
          </button>
        ))}
      </div>

      {audioDataUrl && (
        <div className="px-3.5 py-2 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <audio
            ref={audioRef}
            controls
            src={audioDataUrl}
            className="flex-1 min-w-[200px] h-8"
          />
          <a
            href={audioDataUrl}
            download="impulsa-narracion-video.wav"
            className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-300 hover:underline"
          >
            <Download className="w-3 h-3" />
            <span>Descargar audio (.wav)</span>
          </a>
        </div>
      )}
    </div>
  );
};
