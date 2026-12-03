import React, { useRef } from 'react';
import { ChatAttachment } from '../types/impulsa.ts';
import {
  formatFileSize,
  getAttachmentKindLabel,
  MAX_ATTACHMENTS_PER_MESSAGE,
  readBrowserFileAsAttachment
} from '../lib/attachmentUtils.ts';
import { FileText, Film, Image as ImageIcon, Music, Paperclip, X } from 'lucide-react';

interface AttachmentUploaderBarProps {
  attachments: ChatAttachment[];
  onChangeAttachments: React.Dispatch<React.SetStateAction<ChatAttachment[]>>;
  onError: (msg: string | null) => void;
  compact?: boolean;
}

export const AttachmentUploaderBar: React.FC<AttachmentUploaderBarProps> = ({
  attachments,
  onChangeAttachments,
  onError,
  compact = false
}) => {
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    onError(null);
    const remainingSlots = MAX_ATTACHMENTS_PER_MESSAGE - attachments.length;
    if (remainingSlots <= 0) {
      onError(`Puedes adjuntar máximo ${MAX_ATTACHMENTS_PER_MESSAGE} archivos por consulta.`);
      return;
    }

    const toProcess = files.slice(0, remainingSlots);
    const loaded: ChatAttachment[] = [];

    for (const file of toProcess) {
      try {
        const parsed = await readBrowserFileAsAttachment(file);
        loaded.push(parsed);
      } catch (err) {
        onError(err instanceof Error ? err.message : 'No se pudo cargar el archivo.');
      }
    }

    if (loaded.length > 0) {
      onChangeAttachments((prev) => [...prev, ...loaded].slice(0, MAX_ATTACHMENTS_PER_MESSAGE));
    }
  };

  const removeAttachment = (id: string) => {
    onChangeAttachments((prev) => prev.filter((a) => a.id !== id));
    onError(null);
  };

  return (
    <div className="space-y-3">
      {/* Hidden accessible file inputs */}
      <input
        ref={docInputRef}
        type="file"
        accept=".pdf,.txt,.md,.csv,.json,.rtf,application/pdf,text/plain"
        onChange={handleFilesSelected}
        className="hidden"
        aria-label="Subir documento educativo"
      />
      <input
        ref={imageInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp,.gif,image/png,image/jpeg,image/webp,image/gif"
        onChange={handleFilesSelected}
        className="hidden"
        aria-label="Subir imagen"
      />
      <input
        ref={videoInputRef}
        type="file"
        accept=".mp4,.webm,.mov,video/mp4,video/webm,video/quicktime"
        onChange={handleFilesSelected}
        className="hidden"
        aria-label="Subir video"
      />
      <input
        ref={audioInputRef}
        type="file"
        accept=".mp3,.wav,.ogg,.webm,.m4a,.aac,audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/webm,audio/mp4,audio/aac"
        onChange={handleFilesSelected}
        className="hidden"
        aria-label="Subir audio"
      />

      {/* Botonera accesible de carga multimodal */}
      <div className="flex flex-wrap items-center gap-2">
        {!compact && (
          <span className="text-xs font-bold text-slate-700 hc-muted inline-flex items-center gap-1 mr-1">
            <Paperclip className="w-3.5 h-3.5 text-blue-600" />
            <span>Adjuntar material:</span>
          </span>
        )}
        <button
          type="button"
          onClick={() => docInputRef.current?.click()}
          disabled={attachments.length >= MAX_ATTACHMENTS_PER_MESSAGE}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-300 text-slate-800 text-xs font-bold transition-colors disabled:opacity-45"
        >
          <FileText className="w-3.5 h-3.5 text-blue-600" />
          <span>Documento</span>
        </button>

        <button
          type="button"
          onClick={() => imageInputRef.current?.click()}
          disabled={attachments.length >= MAX_ATTACHMENTS_PER_MESSAGE}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-amber-50 hover:border-amber-300 text-slate-800 text-xs font-bold transition-colors disabled:opacity-45"
        >
          <ImageIcon className="w-3.5 h-3.5 text-amber-600" />
          <span>Imagen</span>
        </button>

        <button
          type="button"
          onClick={() => videoInputRef.current?.click()}
          disabled={attachments.length >= MAX_ATTACHMENTS_PER_MESSAGE}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-purple-50 hover:border-purple-300 text-slate-800 text-xs font-bold transition-colors disabled:opacity-45"
        >
          <Film className="w-3.5 h-3.5 text-purple-600" />
          <span>Video</span>
        </button>

        <button
          type="button"
          onClick={() => audioInputRef.current?.click()}
          disabled={attachments.length >= MAX_ATTACHMENTS_PER_MESSAGE}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 text-slate-800 text-xs font-bold transition-colors disabled:opacity-45"
        >
          <Music className="w-3.5 h-3.5 text-emerald-600" />
          <span>Audio</span>
        </button>
      </div>

      {/* Previsualización accesible de archivos cargados */}
      {attachments.length > 0 && (
        <div
          className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1"
          aria-label="Archivos adjuntos listos para analizar"
        >
          {attachments.map((att) => (
            <div
              key={att.id}
              className="flex flex-col gap-2 p-3 rounded-2xl border-2 border-blue-200/80 bg-blue-50/50 text-left hc-card"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-blue-800 bg-white px-2 py-0.5 rounded-full border border-blue-200 mb-1">
                    {getAttachmentKindLabel(att.kind)} · {formatFileSize(att.sizeBytes)}
                  </span>
                  <p className="text-xs font-bold text-slate-900 truncate" title={att.name}>
                    {att.name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeAttachment(att.id)}
                  aria-label={`Quitar archivo ${att.name}`}
                  className="p-1 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {att.kind === 'image' && att.previewUrl && (
                <img
                  src={att.previewUrl}
                  alt={`Vista previa de ${att.name}`}
                  className="w-full max-h-32 object-cover rounded-xl border border-slate-200 bg-white"
                />
              )}

              {att.kind === 'audio' && att.previewUrl && (
                <audio controls src={att.previewUrl} className="w-full h-9" />
              )}

              {att.kind === 'video' && att.previewUrl && (
                <video
                  controls
                  src={att.previewUrl}
                  className="w-full max-h-36 rounded-xl border border-slate-200 bg-black"
                />
              )}

              {att.kind === 'document' && att.textContent && (
                <p className="text-[11px] text-slate-600 bg-white/90 rounded-xl p-2 border border-slate-200 line-clamp-2">
                  {att.textContent.slice(0, 140)}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
