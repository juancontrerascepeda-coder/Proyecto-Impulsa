import type {
  ActivePedagogicalResource,
  StructuredInteractiveReply
} from '../lib/aiPromptBuilder.ts';
import type {
  AiCapabilities,
  ArasaacSupportItem,
  AutonomousVideoScene,
  CategoryKey,
  ChatAttachment,
  ChatMessageAttachmentPreview,
  GeneratedStudyStrategy,
  ModalityKey,
  PedagogicalNeed,
  PreferredResponseFormat,
  PrototypeConfig
} from '../types/impulsa.ts';

export const APP_TIMEOUTS = {
  chatMs: 45000,
  strategyMs: 25000,
  apiMs: 12000,
  ttsMs: 30000,
  mediaImageMs: 45000,
  mediaVideoMs: 180000,
  deletionMs: 20000
} as const;

export const MAX_PROMPT_LENGTH = 4000;
export const MAX_ATTACHMENTS_ALLOWED = 3;

export const DEFAULT_AI_CAPABILITIES: AiCapabilities = {
  chatConnected: true,
  arasaacRepositoryConnected: true,
  liveVoiceConnected: true,
  mediaImageConnected: true,
  mediaVideoConnected: true,
  lscVideoConnected: false,
  serverTtsDownloadConnected: true,
  autonomousVisualVideoConnected: true,
  externalAgentConnected: false
};

export class ApplicationValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApplicationValidationError';
  }
}

export class ApplicationTimeoutError extends Error {
  constructor(message = 'La solicitud tardó demasiado tiempo en responder. Intenta de nuevo.') {
    super(message);
    this.name = 'ApplicationTimeoutError';
  }
}

export class ApplicationNetworkError extends Error {
  status: number;
  requiresPaidKey?: boolean;

  constructor(message: string, status = 500, requiresPaidKey?: boolean) {
    super(message);
    this.name = 'ApplicationNetworkError';
    this.status = status;
    this.requiresPaidKey = requiresPaidKey;
  }
}

export interface ValidatedChatSubmission {
  prompt: string;
  attachments: ChatAttachment[];
}

/**
 * Validates chat text and attachments before sending a request to the backend AI layer.
 */
export function validateChatSubmission(
  rawPrompt: string,
  attachments: ChatAttachment[] = []
): ValidatedChatSubmission {
  const cleanPrompt = typeof rawPrompt === 'string' ? rawPrompt.trim() : '';
  const validAttachments = Array.isArray(attachments) ? attachments.filter(Boolean) : [];

  if (validAttachments.length > MAX_ATTACHMENTS_ALLOWED) {
    throw new ApplicationValidationError(
      `Puedes adjuntar máximo ${MAX_ATTACHMENTS_ALLOWED} archivos por consulta.`
    );
  }

  if (!cleanPrompt && validAttachments.length === 0) {
    throw new ApplicationValidationError(
      'Escribe o dicta una pregunta, o adjunta un archivo antes de enviar.'
    );
  }

  if (cleanPrompt.length > MAX_PROMPT_LENGTH) {
    throw new ApplicationValidationError(
      `Tu mensaje es muy largo (${cleanPrompt.length} caracteres). Reduce la consulta a máximo ${MAX_PROMPT_LENGTH} caracteres.`
    );
  }

  return {
    prompt:
      cleanPrompt ||
      'Analiza el material adjunto (documento, imagen, video o audio) y explícame los puntos clave paso a paso en Lectura Fácil.',
    attachments: validAttachments
  };
}

/**
 * Validates custom pedagogical guidelines before saving to Cloud SQL or local governance storage.
 */
export function validateStudyResourceInput(payload: {
  titulo: string;
  categoria: CategoryKey;
  modalidad: ModalityKey;
  nivelLecturaFacil: 'basico' | 'estandar' | 'detallado';
  contenido: string;
  fuente: string;
}): {
  titulo: string;
  categoria: CategoryKey;
  modalidad: ModalityKey;
  nivelLecturaFacil: 'basico' | 'estandar' | 'detallado';
  contenido: string;
  fuente: string;
} {
  const titulo = (payload.titulo || '').trim();
  const contenido = (payload.contenido || '').trim();
  const fuente = (payload.fuente || 'Guía Pedagógica Personal').trim();

  if (titulo.length < 3) {
    throw new ApplicationValidationError(
      'Escribe un título de al menos 3 caracteres para identificar tu guía.'
    );
  }
  if (contenido.length < 8) {
    throw new ApplicationValidationError(
      'Escribe instrucciones pedagógicas claras (mínimo 8 caracteres) antes de guardar.'
    );
  }

  return {
    titulo: titulo.slice(0, 200),
    categoria: payload.categoria,
    modalidad: payload.modalidad,
    nivelLecturaFacil: payload.nivelLecturaFacil,
    contenido: contenido.slice(0, 4000),
    fuente: fuente.slice(0, 120)
  };
}

/**
 * Validates prompt and source image availability for multimedia generation actions.
 */
export function validateMediaPromptInput(
  rawPrompt: string,
  requiresImage = false,
  hasImage = false
): string {
  if (requiresImage && !hasImage) {
    throw new ApplicationValidationError(
      'Primero sube una imagen o selecciona un pictograma base para animarlo.'
    );
  }
  const cleanPrompt = typeof rawPrompt === 'string' ? rawPrompt.trim() : '';
  if (cleanPrompt.length < 4) {
    throw new ApplicationValidationError(
      'Describe con al menos 4 caracteres el apoyo visual o animación que necesitas.'
    );
  }
  return cleanPrompt.slice(0, 1000);
}

export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

/**
 * Executes fetch() with AbortController timeout management so UI callers receive
 * deterministic Spanish timeout notifications instead of hanging indefinitely.
 */
export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs: number = APP_TIMEOUTS.apiMs,
  timeoutMessage = 'El servidor tardó demasiado tiempo en responder. Por favor intenta de nuevo.',
  fetchFn: FetchLike = fetch
): Promise<Response> {
  const controller = new AbortController();
  const timerId = setTimeout(() => {
    controller.abort(new ApplicationTimeoutError(timeoutMessage));
  }, timeoutMs);

  const externalSignal = init.signal;
  const onExternalAbort = () => controller.abort(externalSignal?.reason);
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timerId);
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  try {
    return await fetchFn(input, {
      ...init,
      signal: controller.signal
    });
  } catch (err: unknown) {
    if (err instanceof ApplicationTimeoutError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApplicationTimeoutError(timeoutMessage);
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApplicationTimeoutError(timeoutMessage);
    }
    throw new ApplicationNetworkError(
      'Error de conexión con el servidor. Verifica tu internet e intenta de nuevo.',
      0
    );
  } finally {
    clearTimeout(timerId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export async function fetchAiCapabilities(fetchFn: FetchLike = fetch): Promise<AiCapabilities> {
  try {
    const res = await fetchWithTimeout(
      '/api/ai/capabilities',
      { method: 'GET' },
      APP_TIMEOUTS.apiMs,
      'Tiempo de espera agotado al consultar capacidades disponibles.',
      fetchFn
    );
    if (!res.ok) return DEFAULT_AI_CAPABILITIES;
    const data = (await res.json()) as { capabilities?: Partial<AiCapabilities> };
    return {
      ...DEFAULT_AI_CAPABILITIES,
      ...(data.capabilities || {})
    };
  } catch {
    return DEFAULT_AI_CAPABILITIES;
  }
}

export async function fetchPrototypeConfig(
  fallback: PrototypeConfig,
  fetchFn: FetchLike = fetch
): Promise<PrototypeConfig> {
  try {
    const res = await fetchWithTimeout(
      '/api/config',
      { method: 'GET' },
      APP_TIMEOUTS.apiMs,
      'Tiempo de espera agotado al consultar configuración del prototipo.',
      fetchFn
    );
    if (!res.ok) return fallback;
    const data = (await res.json()) as { config?: PrototypeConfig };
    return data.config || fallback;
  } catch {
    return fallback;
  }
}

export async function saveAdminPrototypeConfig(
  config: PrototypeConfig,
  token: string,
  fetchFn: FetchLike = fetch
): Promise<PrototypeConfig> {
  const res = await fetchWithTimeout(
    '/api/admin/config',
    {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(config)
    },
    APP_TIMEOUTS.apiMs,
    'Tiempo de espera agotado al guardar configuración administrativa.',
    fetchFn
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApplicationNetworkError(
      data.error || 'No se pudo actualizar la configuración administrativa.',
      res.status
    );
  }
  return (data.config || config) as PrototypeConfig;
}

export interface TutorDispatchResponse {
  content: string;
  interactiveData: (StructuredInteractiveReply & {
    arasaacApoyos?: ArasaacSupportItem[];
    requiereCanalOficial?: boolean;
  }) | null;
  arasaacApoyos?: ArasaacSupportItem[];
  requiereCanalOficial?: boolean;
  modelUsed?: string;
  fallbackNotice?: string | null;
  sessionId?: number | null;
  latencyMs?: number;
  thresholdMs?: number;
}

export const PILOT_LATENCY_THRESHOLD_MS = 5000;

export async function dispatchTutorMessage(
  params: {
    rawPrompt: string;
    attachments: ChatAttachment[];
    history: { role: 'user' | 'assistant'; content: string }[];
    modelId: string;
    pedagogicalNeed: PedagogicalNeed;
    customResources: ActivePedagogicalResource[];
    sessionId: number | null;
    token?: string | null;
    preferredResponseFormat?: PreferredResponseFormat;
  },
  fetchFn: FetchLike = fetch
): Promise<{
  validated: ValidatedChatSubmission;
  response: TutorDispatchResponse;
  latencyMs: number;
}> {
  const validated = validateChatSubmission(params.rawPrompt, params.attachments);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.token) {
    headers.Authorization = `Bearer ${params.token}`;
  }

  const startedAt = Date.now();
  const res = await fetchWithTimeout(
    '/api/chat/message',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        message: validated.prompt,
        history: params.history,
        modelId: params.modelId,
        pedagogicalNeed: params.pedagogicalNeed,
        preferredResponseFormat: params.preferredResponseFormat,
        attachments: validated.attachments.map((f) => ({
          id: f.id,
          name: f.name,
          mimeType: f.mimeType,
          kind: f.kind,
          sizeBytes: f.sizeBytes,
          base64Data: f.base64Data,
          textContent: f.textContent
        })),
        customResources: params.customResources,
        sessionId: params.sessionId
      })
    },
    APP_TIMEOUTS.chatMs,
    'El tutor de IA superó el tiempo máximo de espera (45 s). Intenta de nuevo en unos segundos.',
    fetchFn
  );
  const latencyMs = Math.max(1, Date.now() - startedAt);

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApplicationNetworkError(
      data.error || 'No se pudo obtener respuesta del tutor en este momento.',
      res.status,
      Boolean(data.requiresPaidKey)
    );
  }

  return {
    validated,
    response: data as TutorDispatchResponse,
    latencyMs
  };
}

export async function dispatchGenerateStrategyFromChat(
  params: {
    messages: {
      role: 'user' | 'assistant';
      content: string;
      attachments?: ChatMessageAttachmentPreview[];
    }[];
    pedagogicalNeed: PedagogicalNeed;
    customResources: ActivePedagogicalResource[];
  },
  fetchFn: FetchLike = fetch
): Promise<{ strategy?: GeneratedStudyStrategy; source?: string }> {
  if (!params.messages || params.messages.length === 0) {
    throw new ApplicationValidationError(
      'Conversa primero con el Tutor IA para poder crear una pauta de estudio.'
    );
  }

  const res = await fetchWithTimeout(
    '/api/strategies/generate-from-chat',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: params.messages.map((m) => ({
          role: m.role,
          content:
            m.attachments && m.attachments.length > 0
              ? `${m.content} [Adjuntos: ${m.attachments.map((a) => a.name).join(', ')}]`
              : m.content
        })),
        pedagogicalNeed: params.pedagogicalNeed,
        customResources: params.customResources
      })
    },
    APP_TIMEOUTS.strategyMs,
    'La creación de tu pauta de estudio superó el tiempo de espera. Generaremos una pauta de respaldo.',
    fetchFn
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApplicationNetworkError(
      data.error || 'No se pudo generar la pauta de estudio desde el servidor.',
      res.status
    );
  }

  return data as { strategy?: GeneratedStudyStrategy; source?: string };
}

export async function loadChatSessions(
  token: string,
  fetchFn: FetchLike = fetch
): Promise<{ id: number; title: string; modelId: string }[]> {
  const res = await fetchWithTimeout(
    '/api/chat/sessions',
    { headers: { Authorization: `Bearer ${token}` } },
    APP_TIMEOUTS.apiMs,
    'Tiempo de espera agotado al cargar tu historial.',
    fetchFn
  );
  if (!res.ok) return [];
  const data = (await res.json()) as {
    sessions?: { id: number; title: string; modelId: string }[];
  };
  return Array.isArray(data.sessions) ? data.sessions : [];
}

export async function loadSessionMessages(
  sessionId: number,
  token: string,
  fetchFn: FetchLike = fetch
): Promise<
  {
    id: number;
    role: 'user' | 'assistant';
    content: string;
    structuredJson?: string | null;
    modelUsed?: string | null;
  }[]
> {
  const res = await fetchWithTimeout(
    `/api/chat/sessions/${sessionId}/messages`,
    { headers: { Authorization: `Bearer ${token}` } },
    APP_TIMEOUTS.apiMs,
    'Tiempo de espera agotado al abrir la conversación.',
    fetchFn
  );
  if (!res.ok) return [];
  const data = (await res.json()) as {
    messages?: {
      id: number;
      role: 'user' | 'assistant';
      content: string;
      structuredJson?: string | null;
      modelUsed?: string | null;
    }[];
  };
  return Array.isArray(data.messages) ? data.messages : [];
}

export async function dispatchGenerateTtsAudio(
  params: {
    text: string;
    pedagogicalNeed?: PedagogicalNeed;
  },
  fetchFn: FetchLike = fetch
): Promise<{ audioDataUrl: string; mimeType: string; modelUsed: string }> {
  const cleanText = typeof params.text === 'string' ? params.text.trim() : '';
  if (!cleanText) {
    throw new ApplicationValidationError('No hay texto disponible para convertir a audio.');
  }

  const res = await fetchWithTimeout(
    '/api/media/tts',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: cleanText.slice(0, 2200),
        pedagogicalNeed: params.pedagogicalNeed || 'auditivo_subtitulos'
      })
    },
    APP_TIMEOUTS.ttsMs,
    'La generación de audio tardó demasiado tiempo en responder.',
    fetchFn
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.audioDataUrl) {
    throw new ApplicationNetworkError(
      data.error || 'No se pudo generar el audio hablado en el servidor.',
      res.status,
      Boolean(data.requiresPaidKey)
    );
  }

  return data as { audioDataUrl: string; mimeType: string; modelUsed: string };
}

export async function dispatchGenerateVisualDiagram(
  params: {
    prompt: string;
    title?: string;
    summary?: string;
    steps?: { numero: number; accion: string }[];
    pedagogicalNeed?: PedagogicalNeed;
  },
  fetchFn: FetchLike = fetch
): Promise<{ imageUrl: string; caption: string; modelUsed: string; source: 'gemini' | 'fallback' }> {
  const cleanPrompt = typeof params.prompt === 'string' ? params.prompt.trim() : '';
  if (cleanPrompt.length < 3) {
    throw new ApplicationValidationError('Describe el esquema visual que deseas generar.');
  }

  const res = await fetchWithTimeout(
    '/api/media/visual-diagram',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: cleanPrompt.slice(0, 1200),
        title: params.title?.slice(0, 140),
        summary: params.summary?.slice(0, 300),
        steps: Array.isArray(params.steps) ? params.steps.slice(0, 4) : [],
        pedagogicalNeed: params.pedagogicalNeed || 'apoyo_visual'
      })
    },
    APP_TIMEOUTS.strategyMs,
    'La generación del esquema visual tardó demasiado.',
    fetchFn
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.imageUrl) {
    throw new ApplicationNetworkError(
      data.error || 'No se pudo generar el esquema visual en este momento.',
      res.status
    );
  }

  return data as {
    imageUrl: string;
    caption: string;
    modelUsed: string;
    source: 'gemini' | 'fallback';
  };
}

/**
 * Autonomously generates an explanatory image for a student prompt:
 * tries raster AI generation first when requested, and seamlessly falls back
 * to a free-tier Gemini SVG educational diagram so the visual explanation always succeeds.
 */
export async function dispatchGenerateAutonomousVisual(
  params: {
    prompt: string;
    title?: string;
    summary?: string;
    steps?: { numero: number; accion: string }[];
    pedagogicalNeed?: PedagogicalNeed;
    preferRaster?: boolean;
  },
  fetchFn: FetchLike = fetch
): Promise<{ imageUrl: string; caption: string; modelUsed: string; source: 'raster' | 'gemini' | 'fallback' }> {
  const cleanPrompt = typeof params.prompt === 'string' ? params.prompt.trim() : '';
  if (cleanPrompt.length < 3) {
    throw new ApplicationValidationError('Describe el apoyo visual que deseas generar.');
  }

  if (params.preferRaster) {
    try {
      const rasterRes = await fetchWithTimeout(
        '/api/media/image',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: cleanPrompt.slice(0, 1000),
            aspectRatio: '16:9',
            allowDiagramFallback: true,
            title: params.title?.slice(0, 140),
            summary: params.summary?.slice(0, 300),
            steps: Array.isArray(params.steps) ? params.steps.slice(0, 4) : [],
            pedagogicalNeed: params.pedagogicalNeed || 'apoyo_visual'
          })
        },
        APP_TIMEOUTS.mediaImageMs,
        'La generación de imagen ilustrada superó el tiempo de espera.',
        fetchFn
      );
      const rasterData = (await rasterRes.json().catch(() => ({}))) as {
        imageUrl?: string;
        caption?: string;
        modelUsed?: string;
        source?: 'raster' | 'gemini' | 'fallback';
      };
      if (rasterRes.ok && rasterData.imageUrl) {
        return {
          imageUrl: rasterData.imageUrl,
          caption: rasterData.caption || cleanPrompt,
          modelUsed: rasterData.modelUsed || 'gemini-3.1-flash-lite-image',
          source: rasterData.source || 'raster'
        };
      }
    } catch {
      // Fall through gracefully to free-tier Gemini SVG diagram
    }
  }

  return await dispatchGenerateVisualDiagram(
    {
      prompt: cleanPrompt,
      title: params.title,
      summary: params.summary,
      steps: params.steps,
      pedagogicalNeed: params.pedagogicalNeed
    },
    fetchFn
  );
}

/**
 * Generates an accessible multi-scene explanatory video capsule (SVG storyboard + synchronized voiceover)
 * on the backend using Gemini free-tier models.
 */
export async function dispatchGenerateExplanatoryVideo(
  params: {
    prompt: string;
    title?: string;
    summary?: string;
    steps?: { numero: number; accion: string; detalle?: string }[];
    scenes?: AutonomousVideoScene[];
    pedagogicalNeed?: PedagogicalNeed;
    includeAudio?: boolean;
  },
  fetchFn: FetchLike = fetch
): Promise<{
  title: string;
  scenes: AutonomousVideoScene[];
  audioDataUrl?: string;
  modelUsed: string;
}> {
  const cleanPrompt = typeof params.prompt === 'string' ? params.prompt.trim() : '';
  if (cleanPrompt.length < 3) {
    throw new ApplicationValidationError('Describe el tema del video explicativo.');
  }

  const res = await fetchWithTimeout(
    '/api/media/explanatory-video',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: cleanPrompt.slice(0, 1200),
        title: params.title?.slice(0, 140),
        summary: params.summary?.slice(0, 400),
        steps: Array.isArray(params.steps) ? params.steps.slice(0, 4) : [],
        scenes: Array.isArray(params.scenes) ? params.scenes.slice(0, 4) : undefined,
        pedagogicalNeed: params.pedagogicalNeed || 'apoyo_visual',
        includeAudio: params.includeAudio !== false
      })
    },
    APP_TIMEOUTS.mediaImageMs,
    'La creación de la cápsula de video explicativo tardó demasiado.',
    fetchFn
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !Array.isArray(data.scenes) || data.scenes.length === 0) {
    throw new ApplicationNetworkError(
      data.error || 'No se pudo crear la cápsula de video explicativo en este momento.',
      res.status
    );
  }

  return data as {
    title: string;
    scenes: AutonomousVideoScene[];
    audioDataUrl?: string;
    modelUsed: string;
  };
}


