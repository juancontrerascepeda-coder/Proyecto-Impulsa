import React, { useEffect, useState } from 'react';
import { Download, Film, ImagePlus, Sparkles, Upload, Wand2, AlertCircle, LayoutGrid } from 'lucide-react';
import type { AiCapabilities, AutonomousVideoScene, PedagogicalNeed } from '../types/impulsa.ts';
import {
  APP_TIMEOUTS,
  dispatchGenerateExplanatoryVideo,
  dispatchGenerateVisualDiagram,
  fetchWithTimeout,
  validateMediaPromptInput
} from '../application/applicationLogic.ts';
import { buildAccessibleVisualDiagramSvg, svgToDataUrl } from '../lib/multimodalHelpers.ts';
import { AutonomousVideoPlayer } from './AutonomousVideoPlayer.tsx';

interface MediaStudioProps {
  initialPrompt?: string;
  capabilities?: AiCapabilities;
  pedagogicalNeed?: PedagogicalNeed;
}

export const MediaStudio: React.FC<MediaStudioProps> = ({
  initialPrompt = '',
  capabilities,
  pedagogicalNeed = 'apoyo_visual'
}) => {
  const isImageConnected = capabilities?.mediaImageConnected !== false;
  const isVideoConnected = capabilities?.mediaVideoConnected !== false;

  const [mode, setMode] = useState<'image' | 'video'>('image');
  const [imageKind, setImageKind] = useState<'diagram' | 'raster'>('diagram');
  const [requiresPaidKeyNotice, setRequiresPaidKeyNotice] = useState(false);

  // Image Creation / Editing State
  const [imagePrompt, setImagePrompt] = useState(
    initialPrompt || 'Esquema educativo claro sobre cómo hacer referencias en normas APA 7ª edición'
  );
  const [imageAspect, setImageAspect] = useState<'1:1' | '4:3' | '16:9'>('1:1');
  const [editSourceBase64, setEditSourceBase64] = useState<string | null>(null);
  const [editSourceMime, setEditSourceMime] = useState<string>('image/png');
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [imageCaption, setImageCaption] = useState<string | null>(null);
  const [isLoadingImage, setIsLoadingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  // Video Explanation & Animation State
  const [videoKind, setVideoKind] = useState<'capsule' | 'mp4'>('capsule');
  const [videoPrompt, setVideoPrompt] = useState(
    initialPrompt || 'Explicación paso a paso de cómo hacer referencias en normas APA 7ª edición con ejemplos claros.'
  );
  const [videoSourceUrl, setVideoSourceUrl] = useState<string | null>(null);
  const [videoSourceBase64, setVideoSourceBase64] = useState<string | null>(null);
  const [videoSourceMime, setVideoSourceMime] = useState<string>('image/png');
  const [videoAspect, setVideoAspect] = useState<'16:9' | '9:16'>('16:9');
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [generatedCapsule, setGeneratedCapsule] = useState<{
    title: string;
    scenes: AutonomousVideoScene[];
    audioDataUrl?: string;
    modelUsed: string;
  } | null>(null);
  const [requiresPaidVideoNotice, setRequiresPaidVideoNotice] = useState(false);
  const [isLoadingVideo, setIsLoadingVideo] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState('');

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      setImagePrompt(initialPrompt);
      setVideoPrompt(initialPrompt);
    }
  }, [initialPrompt]);

  const readFileAsBase64 = (file: File): Promise<{ base64: string; dataUrl: string; mime: string }> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const commaIdx = dataUrl.indexOf(',');
        const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
        resolve({ base64, dataUrl, mime: file.type || 'image/png' });
      };
      reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
      reader.readAsDataURL(file);
    });
  };

  const handleEditFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setImageError('La imagen supera el máximo de 10 MB. Elige una imagen más ligera.');
      return;
    }
    try {
      setImageError(null);
      const { base64, mime } = await readFileAsBase64(file);
      setEditSourceBase64(base64);
      setEditSourceMime(mime);
      setImageKind('raster');
      setLiveStatus(`Imagen ${file.name} cargada como referencia.`);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'No se pudo cargar la imagen.');
    }
  };

  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setVideoError('La imagen supera el máximo de 10 MB. Elige una imagen más ligera.');
      return;
    }
    try {
      setVideoError(null);
      const { base64, dataUrl, mime } = await readFileAsBase64(file);
      setVideoSourceBase64(base64);
      setVideoSourceMime(mime);
      setVideoSourceUrl(dataUrl);
      setLiveStatus(`Imagen ${file.name} cargada como apoyo visual.`);
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'No se pudo cargar la imagen.');
    }
  };

  const generateFreeVisualDiagram = async (cleanPrompt: string) => {
    setIsLoadingImage(true);
    setImageError(null);
    setRequiresPaidKeyNotice(false);
    setLiveStatus('Creando esquema visual accesible gratuito...');
    try {
      const result = await dispatchGenerateVisualDiagram({
        prompt: cleanPrompt,
        title: cleanPrompt.slice(0, 90),
        summary: cleanPrompt,
        pedagogicalNeed
      });
      setGeneratedImageUrl(result.imageUrl);
      setImageCaption(result.caption);
      setLiveStatus('Esquema visual accesible generado correctamente.');
    } catch {
      const fallbackSvg = buildAccessibleVisualDiagramSvg({
        title: cleanPrompt.slice(0, 90),
        summary: cleanPrompt,
        pedagogicalNeed
      });
      setGeneratedImageUrl(svgToDataUrl(fallbackSvg));
      setImageCaption(cleanPrompt);
      setLiveStatus('Esquema visual accesible creado correctamente.');
    } finally {
      setIsLoadingImage(false);
    }
  };

  const handleGenerateImage = async (e: React.FormEvent) => {
    e.preventDefault();

    let cleanPrompt = '';
    try {
      cleanPrompt = validateMediaPromptInput(imagePrompt, false, false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Describe el pictograma que necesitas.';
      setImageError(msg);
      setLiveStatus(msg);
      return;
    }

    if (imageKind === 'diagram' && !editSourceBase64) {
      await generateFreeVisualDiagram(cleanPrompt);
      return;
    }

    if (!isImageConnected) {
      await generateFreeVisualDiagram(cleanPrompt);
      return;
    }

    setIsLoadingImage(true);
    setImageError(null);
    setRequiresPaidKeyNotice(false);
    setLiveStatus('Generando apoyo visual en el servidor...');
    try {
      const res = await fetchWithTimeout(
        '/api/media/image',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: cleanPrompt,
            aspectRatio: imageAspect,
            baseImageBase64: editSourceBase64,
            baseImageMimeType: editSourceMime
          })
        },
        APP_TIMEOUTS.mediaImageMs,
        'La creación de la imagen tardó demasiado tiempo en el servidor.'
      );
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'No se pudo crear la ilustración en este momento.';
        setImageError(msg);
        setRequiresPaidKeyNotice(Boolean(data.requiresPaidKey || res.status === 403 || res.status === 429));
        setLiveStatus(msg);
        return;
      }
      setGeneratedImageUrl(data.imageUrl);
      setImageCaption(data.caption);
      setLiveStatus('Imagen accesible generada correctamente.');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Error de conexión al generar el pictograma.';
      setImageError(msg);
      setLiveStatus(msg);
    } finally {
      setIsLoadingImage(false);
    }
  };

  const handleSendGeneratedToVideo = () => {
    if (!generatedImageUrl) return;
    const commaIdx = generatedImageUrl.indexOf(',');
    if (commaIdx >= 0) {
      const header = generatedImageUrl.slice(5, commaIdx);
      const mime = header.split(';')[0] || 'image/png';
      const base64 = generatedImageUrl.slice(commaIdx + 1);
      setVideoSourceUrl(generatedImageUrl);
      setVideoSourceBase64(base64);
      setVideoSourceMime(mime);
      setMode('video');
    }
  };

  const generateFreeVideoCapsule = async (cleanPrompt: string) => {
    setIsLoadingVideo(true);
    setVideoError(null);
    setRequiresPaidVideoNotice(false);
    setGeneratedVideoUrl(null);
    setLiveStatus('Creando cápsula de video explicativo con escenas y voz IA...');
    try {
      const capsule = await dispatchGenerateExplanatoryVideo({
        prompt: cleanPrompt,
        title: cleanPrompt.slice(0, 95),
        summary: cleanPrompt,
        pedagogicalNeed,
        includeAudio: true
      });
      setGeneratedCapsule(capsule);
      setLiveStatus('Cápsula de video explicativo lista para reproducir.');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo crear la cápsula de video explicativo.';
      setVideoError(msg);
      setLiveStatus(msg);
    } finally {
      setIsLoadingVideo(false);
    }
  };

  const handleGenerateVideo = async (e: React.FormEvent) => {
    e.preventDefault();

    let cleanPrompt = '';
    try {
      cleanPrompt = validateMediaPromptInput(videoPrompt, false, Boolean(videoSourceBase64));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Describe el tema que deseas explicar en video.';
      setVideoError(msg);
      setLiveStatus(msg);
      return;
    }

    if (videoKind === 'capsule' || !isVideoConnected) {
      await generateFreeVideoCapsule(cleanPrompt);
      return;
    }

    setIsLoadingVideo(true);
    setVideoError(null);
    setRequiresPaidVideoNotice(false);
    setGeneratedCapsule(null);
    setLiveStatus('Generando video educativo MP4...');
    try {
      const res = await fetchWithTimeout(
        '/api/media/video',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: cleanPrompt,
            imageBase64: videoSourceBase64 || undefined,
            imageMimeType: videoSourceBase64 ? videoSourceMime : undefined,
            aspectRatio: videoAspect
          })
        },
        APP_TIMEOUTS.mediaVideoMs,
        'La generación del video superó el tiempo máximo de espera.'
      );
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'No se pudo generar el video en este momento.';
        setVideoError(msg);
        setRequiresPaidVideoNotice(Boolean(data.requiresPaidKey || res.status === 403 || res.status === 429));
        setLiveStatus(msg);
        return;
      }
      setGeneratedVideoUrl(data.videoUrl);
      setLiveStatus('Video educativo MP4 generado correctamente.');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Error de conexión al generar el video educativo.';
      setVideoError(msg);
      setLiveStatus(msg);
    } finally {
      setIsLoadingVideo(false);
    }
  };

  return (
    <div className="space-y-6">
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {liveStatus}
      </div>

      {/* Selector de estudio */}
      <div className="flex flex-wrap gap-2 bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
        <button
          type="button"
          onClick={() => setMode('image')}
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all ${
            mode === 'image' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ImagePlus className="w-4 h-4" />
          <span>Crear y Editar Imágenes / Esquemas</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('video')}
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all ${
            mode === 'video' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Film className="w-4 h-4" />
          <span>Explicar en Video Educativo</span>
        </button>
      </div>

      {/* SUBTAB 1: IMÁGENES / PICTOGRAMAS */}
      {mode === 'image' && (
        <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 sm:p-6 hc-card space-y-5">
          <div>
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-blue-600" />
              <span>Generador y Editor de Apoyos Visuales</span>
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 hc-muted mt-1">
              Crea esquemas explicativos claros desde texto (gratis) o ilustraciones PNG editando una imagen base.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="group" aria-label="Tipo de apoyo visual">
            <button
              type="button"
              onClick={() => {
                setImageKind('diagram');
                setImageError(null);
                setRequiresPaidKeyNotice(false);
              }}
              className={`text-left px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors ${
                imageKind === 'diagram'
                  ? 'border-blue-600 bg-blue-50 text-blue-900'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span>Esquema visual paso a paso (SVG · Gratis)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setImageKind('raster');
                setImageError(null);
              }}
              className={`text-left px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors ${
                imageKind === 'raster'
                  ? 'border-blue-600 bg-blue-50 text-blue-900'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ImagePlus className="w-4 h-4 shrink-0" />
              <span>Ilustración o edición IA (PNG / API externa)</span>
            </button>
          </div>

          <form onSubmit={handleGenerateImage} className="space-y-4">
            <div>
              <label htmlFor="img-prompt" className="block text-xs font-bold text-slate-800 mb-1">
                Describe la imagen, esquema visual o edición
              </label>
              <textarea
                id="img-prompt"
                rows={3}
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                placeholder="Ej: Esquema de 3 pasos claros para hacer referencias en normas APA 7ª edición..."
                className="w-full border border-slate-300 rounded-2xl p-3 text-sm text-slate-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-bold text-slate-800 mb-1">
                  Subir imagen base para editar (opcional)
                </span>
                <label className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed border-slate-300 hover:border-blue-400 cursor-pointer text-xs font-bold text-slate-700 bg-slate-50">
                  <Upload className="w-4 h-4 text-blue-600" />
                  <span>{editSourceBase64 ? 'Imagen cargada ✓ (cambiar)' : 'Seleccionar foto o dibujo'}</span>
                  <input
                    type="file"
                    accept="image/*,.png,.jpg,.jpeg,.webp,.gif"
                    onChange={handleEditFileUpload}
                    className="sr-only"
                  />
                </label>
                {editSourceBase64 && (
                  <button
                    type="button"
                    onClick={() => setEditSourceBase64(null)}
                    className="mt-1 text-[11px] font-semibold text-slate-600 hover:underline"
                  >
                    Quitar imagen base
                  </button>
                )}
              </div>

              <div>
                <span className="block text-xs font-bold text-slate-800 mb-1">Proporción visual</span>
                <div className="grid grid-cols-3 gap-2">
                  {(['1:1', '4:3', '16:9'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setImageAspect(ratio)}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                        imageAspect === ratio
                          ? 'border-blue-600 bg-blue-50 text-blue-800'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {imageError && (
              <div
                role="alert"
                aria-live="assertive"
                className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold space-y-2"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>{imageError}</span>
                </div>
                {requiresPaidKeyNotice && (
                  <button
                    type="button"
                    onClick={() => {
                      setImageKind('diagram');
                      setEditSourceBase64(null);
                      generateFreeVisualDiagram(imagePrompt.trim() || 'Esquema visual accesible');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Generar como esquema visual gratuito (SVG)</span>
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoadingImage}
              className="hc-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold shadow-sm transition-colors bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60"
            >
              <Wand2 className="w-4 h-4" />
              <span>
                {isLoadingImage
                  ? 'Creando apoyo visual...'
                  : imageKind === 'diagram' && !editSourceBase64
                  ? 'Generar esquema visual (SVG)'
                  : 'Generar imagen accesible'}
              </span>
            </button>
          </form>

          {generatedImageUrl && (
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <img
                src={generatedImageUrl}
                alt={imageCaption || 'Pictograma educativo generado'}
                className="w-full max-w-md mx-auto rounded-2xl border-2 border-slate-200 shadow-md bg-white"
              />
              <div className="flex flex-wrap items-center justify-center gap-3">
                <a
                  href={generatedImageUrl}
                  download={
                    generatedImageUrl.startsWith('data:image/svg+xml')
                      ? 'impulsa-esquema-visual.svg'
                      : 'impulsa-pictograma.png'
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar imagen</span>
                </a>
                {!generatedImageUrl.startsWith('data:image/svg+xml') && (
                  <button
                    type="button"
                    onClick={handleSendGeneratedToVideo}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>Animar esta imagen en Video</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: VIDEO EDUCATIVO (CÁPSULA GRATUITA + MP4 GEMINI OMNI FLASH) */}
      {mode === 'video' && (
        <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 sm:p-6 hc-card space-y-5">
          <div>
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Film className="w-5 h-5 text-indigo-600" />
              <span>Video Educativo desde Texto o Imagen</span>
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 hc-muted mt-1">
              Crea una cápsula de video animada con escenas y narración en español (gratis), o genera un video MP4 con imagen opcional.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="group" aria-label="Formato de video educativo">
            <button
              type="button"
              onClick={() => {
                setVideoKind('capsule');
                setVideoError(null);
                setRequiresPaidVideoNotice(false);
              }}
              className={`text-left px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors ${
                videoKind === 'capsule'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Cápsula animada por escenas + voz IA (Gratis)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setVideoKind('mp4');
                setVideoError(null);
              }}
              className={`text-left px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors ${
                videoKind === 'mp4'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Film className="w-4 h-4 shrink-0" />
              <span>Video MP4 (Gemini Omni Flash · Clave con facturación)</span>
            </button>
          </div>

          <form onSubmit={handleGenerateVideo} className="space-y-4">
            <div>
              <label htmlFor="video-prompt" className="block text-xs font-bold text-slate-800 mb-1">
                1. ¿Qué tema o paso deseas explicar en el video?
              </label>
              <textarea
                id="video-prompt"
                rows={3}
                value={videoPrompt}
                onChange={(e) => setVideoPrompt(e.target.value)}
                placeholder="Ej: Cómo hacer referencias bibliográficas en normas APA 7ª edición paso a paso..."
                className="w-full border border-slate-300 rounded-2xl p-3 text-sm text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-bold text-slate-800 mb-1">
                  2. Imagen de referencia (opcional)
                </span>
                <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed border-slate-300 hover:border-indigo-400 cursor-pointer text-xs font-bold text-slate-700 bg-slate-50">
                  <Upload className="w-4 h-4 text-indigo-600" />
                  <span>{videoSourceBase64 ? 'Imagen lista ✓ (cambiar)' : 'Subir foto o esquema (opcional)'}</span>
                  <input type="file" accept="image/*" onChange={handleVideoFileUpload} className="sr-only" />
                </label>
                {videoSourceBase64 && (
                  <button
                    type="button"
                    onClick={() => {
                      setVideoSourceBase64(null);
                      setVideoSourceUrl(null);
                    }}
                    className="mt-1 text-[11px] font-semibold text-slate-600 hover:underline"
                  >
                    Quitar imagen de referencia
                  </button>
                )}
              </div>

              <div>
                <span className="block text-xs font-bold text-slate-800 mb-1">
                  3. Formato de pantalla del video
                </span>
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Formato del video">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={videoAspect === '16:9'}
                    onClick={() => setVideoAspect('16:9')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                      videoAspect === '16:9'
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    16:9 (Horizontal)
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={videoAspect === '9:16'}
                    onClick={() => setVideoAspect('9:16')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                      videoAspect === '9:16'
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    9:16 (Vertical)
                  </button>
                </div>
              </div>
            </div>

            {videoSourceUrl && (
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center gap-3">
                <img src={videoSourceUrl} alt="Vista previa origen" className="w-16 h-16 object-cover rounded-xl border border-slate-300" />
                <span className="text-xs font-semibold text-slate-700">Imagen de referencia preparada.</span>
              </div>
            )}

            {videoError && (
              <div
                role="alert"
                aria-live="assertive"
                className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold space-y-2"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>{videoError}</span>
                </div>
                {requiresPaidVideoNotice && (
                  <button
                    type="button"
                    onClick={() => {
                      setVideoKind('capsule');
                      generateFreeVideoCapsule(videoPrompt.trim() || 'Explicación educativa paso a paso');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Generar cápsula de video animada gratuita</span>
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoadingVideo}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold shadow-sm transition-colors bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-60"
            >
              <Film className="w-4 h-4" />
              <span>
                {isLoadingVideo
                  ? 'Creando video educativo...'
                  : videoKind === 'capsule'
                  ? 'Generar cápsula de video animada'
                  : 'Generar video MP4'}
              </span>
            </button>
          </form>

          {generatedCapsule && (
            <div className="pt-4 border-t border-slate-100">
              <AutonomousVideoPlayer
                title={generatedCapsule.title}
                scenes={generatedCapsule.scenes}
                audioDataUrl={generatedCapsule.audioDataUrl}
                modelUsed={generatedCapsule.modelUsed}
              />
            </div>
          )}

          {generatedVideoUrl && (
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <video
                src={generatedVideoUrl}
                controls
                playsInline
                className="w-full max-w-xl mx-auto rounded-2xl border-2 border-slate-200 shadow-md bg-black"
              />
              <div className="flex justify-center">
                <a
                  href={generatedVideoUrl}
                  download="impulsa-video-educativo.mp4"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar video</span>
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
