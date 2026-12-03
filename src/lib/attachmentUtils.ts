import { AttachmentKind, ChatAttachment } from '../types/impulsa.ts';

export const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB per file
export const MAX_ATTACHMENTS_PER_MESSAGE = 3;

const TEXT_DOC_EXTENSIONS = ['.txt', '.md', '.csv', '.json', '.rtf'];
const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.webm', '.m4a', '.aac', '.flac'];
const VIDEO_EXTENSIONS = ['.mp4', '.webm', '.mov', '.m4v'];

export function isPlainTextDocument(mimeType: string, fileName: string): boolean {
  const lowerMime = mimeType.toLowerCase();
  const lowerName = fileName.toLowerCase();
  if (
    lowerMime.startsWith('text/') ||
    lowerMime === 'application/json' ||
    lowerMime === 'application/rtf'
  ) {
    return true;
  }
  return TEXT_DOC_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
}

export function classifyAttachmentKind(mimeType: string, fileName: string): AttachmentKind | null {
  const lowerMime = mimeType.toLowerCase();
  const lowerName = fileName.toLowerCase();

  if (lowerMime.startsWith('image/') || IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
    return 'image';
  }
  if (lowerMime.startsWith('video/') || VIDEO_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
    return 'video';
  }
  if (lowerMime.startsWith('audio/') || AUDIO_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
    return 'audio';
  }
  if (
    lowerMime === 'application/pdf' ||
    isPlainTextDocument(lowerMime, lowerName) ||
    lowerName.endsWith('.pdf')
  ) {
    return 'document';
  }
  return null;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getAttachmentKindLabel(kind: AttachmentKind): string {
  switch (kind) {
    case 'document':
      return 'Documento';
    case 'image':
      return 'Imagen';
    case 'video':
      return 'Video';
    case 'audio':
      return 'Audio';
  }
}

export async function readBrowserFileAsAttachment(file: File): Promise<ChatAttachment> {
  const kind = classifyAttachmentKind(file.type, file.name);
  if (!kind) {
    throw new Error(
      `El archivo "${file.name}" no es compatible. Usa documentos (.pdf, .txt, .md, .csv), imágenes, videos o audios.`
    );
  }

  if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
    throw new Error(
      `El archivo "${file.name}" supera el límite de 10 MB (${formatFileSize(file.size)}).`
    );
  }

  const id = `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  if (kind === 'document' && isPlainTextDocument(file.type, file.name)) {
    const rawText = await file.text();
    const normalizedText = rawText.trim().slice(0, 24000);
    if (!normalizedText) {
      throw new Error(`El documento "${file.name}" está vacío.`);
    }
    return {
      id,
      name: file.name,
      mimeType: file.type || 'text/plain',
      kind,
      sizeBytes: file.size,
      textContent: normalizedText
    };
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`No se pudo leer "${file.name}".`));
    reader.readAsDataURL(file);
  });

  const commaIdx = dataUrl.indexOf(',');
  const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
  const inferredMime =
    file.type ||
    (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream');

  const previewUrl =
    kind === 'image' || kind === 'audio' || kind === 'video' ? dataUrl : undefined;

  return {
    id,
    name: file.name,
    mimeType: inferredMime,
    kind,
    sizeBytes: file.size,
    base64Data,
    previewUrl
  };
}
