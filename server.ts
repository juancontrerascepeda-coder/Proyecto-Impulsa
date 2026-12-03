import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, type LiveServerMessage, Modality, type Part, ThinkingLevel, Type } from '@google/genai';

import { adminAuth } from './src/lib/firebase-admin.ts';
import {
  deleteUserByUid,
  getOrCreateUser,
  updateUserAccessibilityProfile,
} from './src/db/users.ts';
import {
  appendChatMessage,
  createChatSessionForUser,
  createPedagogicalResourceForUser,
  deletePedagogicalResource,
  getChatSessionsByUid,
  getMessagesForSession,
  getPedagogicalResourcesByUid,
  togglePedagogicalResourceActive,
} from './src/db/pedagogyRepo.ts';
import { type AuthRequest, requireAuth } from './src/middleware/auth.ts';
import {
  type ActivePedagogicalResource,
  buildFallbackStrategyFromChat,
  buildParagraphInstructionUserContext,
  buildPersonalizedSystemInstruction,
  buildStrategyGenerationPrompt,
  type ChatModelId,
  getFallbackFreeTierModel,
  isAdministrativeOrNormativeQuery,
  parseGeneratedStudyStrategy,
  parseStructuredInteractiveReply,
  resolveFreeTierGeminiModel,
  sanitizeGeminiChatHistory,
} from './src/lib/aiPromptBuilder.ts';
import {
  formatArasaacContextForPrompt,
  selectRelevantArasaacEntries,
} from './src/server/arasaacRepository.ts';
import {
  buildAccessibleVisualDiagramSvg,
  sanitizeEducationalSvg,
  svgToDataUrl,
} from './src/lib/multimodalHelpers.ts';
import {
  buildCombinedVideoNarrationScript,
  buildVideoSceneSvg,
  detectAutonomousMediaIntent,
  normalizeVideoScenes,
} from './src/lib/autonomousMedia.ts';
import {
  consultExternalAgent,
  generateExternalAgentImage,
  getExternalAgentConfig,
} from './src/server/externalAgentClient.ts';
import { ServerTimeoutError, withServerTimeout } from './src/server/aiTimeout.ts';
import { classifyQuestionIntent } from './src/utils/pedagogicalMatcher.ts';
import type {
  AiCapabilities,
  AutonomousVideoScene,
  ChatAttachment,
  PedagogicalNeed,
  PrototypeConfig,
} from './src/types/impulsa.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAiClient() {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getLiveAiClient() {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      apiVersion: 'v1beta',
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractLiveErrorMessage(err: unknown): string {
  if (!err) return 'Error desconocido en Gemini Live';
  if (err instanceof Error) return err.message;
  if (typeof err === 'object') {
    const record = err as { message?: unknown; error?: { message?: unknown } };
    if (typeof record.message === 'string' && record.message) return record.message;
    if (record.error && typeof record.error.message === 'string' && record.error.message) {
      return record.error.message;
    }
  }
  return String(err);
}

function formatGeminiError(err: unknown): { status: number; message: string; requiresPaidKey?: boolean } {
  if (err instanceof ServerTimeoutError) {
    return {
      status: 504,
      message: err.message,
    };
  }
  const errStatus =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : NaN;
  const msg = err instanceof Error ? err.message : String(err);
  if (
    msg.includes('API key must be set') ||
    msg.includes('API key should be set') ||
    msg.includes('GEMINI_API_KEY')
  ) {
    return {
      status: 503,
      message:
        'La clave GEMINI_API_KEY no está configurada en el servidor. Configura tu clave gratuita de Gemini en Settings > Secrets.',
    };
  }
  if (
    errStatus === 401 ||
    errStatus === 403 ||
    msg.includes('403') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('API_KEY_INVALID')
  ) {
    return {
      status: 403,
      message:
        'La clave GEMINI_API_KEY configurada no es válida o no tiene permisos activos. Verifica tu clave gratuita de Gemini en Settings > Secrets.',
    };
  }
  if (errStatus === 429 || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Se alcanzó temporalmente el límite de solicitudes de la capa gratuita de Gemini. Espera unos segundos e intenta de nuevo.',
    };
  }
  if (
    errStatus === 503 ||
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('overloaded')
  ) {
    return {
      status: 503,
      message:
        'El servicio gratuito de Gemini está ocupado en este momento. Intenta de nuevo en unos segundos.',
    };
  }
  if (errStatus === 404 || msg.includes('404') || msg.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: 'El modelo gratuito solicitado no está disponible en este momento.',
    };
  }
  if (errStatus === 400 || msg.includes('400') || msg.includes('INVALID_ARGUMENT')) {
    return {
      status: 400,
      message:
        'No pudimos procesar el formato de la consulta o los adjuntos. Intenta enviar una pregunta más corta o sin archivos muy grandes.',
    };
  }
  return {
    status: 500,
    message: 'Ocurrió un error al comunicarse con el asistente de IA. Intenta de nuevo en unos segundos.',
  };
}

async function optionalAuthUser(req: Request): Promise<{ uid: string; dbUserId: number } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  try {
    const token = authHeader.split('Bearer ')[1];
    const decoded = await withServerTimeout(
      adminAuth.verifyIdToken(token),
      2500,
      'Tiempo de espera agotado verificando sesión.'
    );
    const dbUser = await withServerTimeout(
      getOrCreateUser(
        decoded.uid,
        decoded.email || 'estudiante@impulsa.edu',
        decoded.name
      ),
      2500,
      'Tiempo de espera agotado sincronizando perfil.'
    );
    return { uid: decoded.uid, dbUserId: dbUser.id };
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  const ADMIN_EMAIL = 'juancontrerascepeda@gmail.com';
  let serverPrototypeConfig: PrototypeConfig = {
    latencyThresholdMs: 5000,
    defaultPresentationProfile: 'lectura_facil',
    institutionalChannels: [
      {
        id: 'mineducacion',
        nombre: 'Ministerio de Educación Nacional · Atención al Ciudadano',
        url: 'https://www.mineducacion.gov.co/portal/atencion-al-ciudadano/',
        descripcion: 'Orientación educativa oficial, trámites académicos y normativa nacional.',
      },
      {
        id: 'sic-datos',
        nombre: 'Superintendencia de Industria y Comercio · Protección de Datos Personales (Ley 1581)',
        url: 'https://www.sic.gov.co/proteccion-de-datos-personales',
        descripcion: 'Canal oficial para consultas y derechos de Habeas Data en Colombia.',
      },
    ],
  };

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/config', (_req: Request, res: Response) => {
    res.json({ config: serverPrototypeConfig });
  });

  app.put('/api/admin/config', requireAuth, (req: AuthRequest, res: Response) => {
    if (!req.user?.email_verified || req.user.email?.toLowerCase() !== ADMIN_EMAIL) {
      return res.status(403).json({
        error: 'Solo la cuenta administrativa verificada puede actualizar la configuración del prototipo.',
      });
    }
    const { latencyThresholdMs, defaultPresentationProfile, institutionalChannels } = req.body || {};
    const nextThreshold =
      typeof latencyThresholdMs === 'number' && latencyThresholdMs >= 1000 && latencyThresholdMs <= 25000
        ? Math.round(latencyThresholdMs)
        : serverPrototypeConfig.latencyThresholdMs;
    const validProfiles = new Set(['lectura_facil', 'tdah_estructura', 'apoyo_visual', 'auditivo_subtitulos']);
    const nextProfile = validProfiles.has(defaultPresentationProfile)
      ? (defaultPresentationProfile as PedagogicalNeed)
      : serverPrototypeConfig.defaultPresentationProfile;
    const nextChannels = Array.isArray(institutionalChannels)
      ? institutionalChannels
          .filter(
            (c: unknown) =>
              Boolean(c) &&
              typeof c === 'object' &&
              typeof (c as { nombre?: string }).nombre === 'string' &&
              typeof (c as { url?: string }).url === 'string' &&
              /^https:\/\//i.test((c as { url: string }).url.trim())
          )
          .slice(0, 8)
          .map((c: { id?: string; nombre: string; url: string; descripcion?: string }, idx: number) => ({
            id: String(c.id || `channel-${idx + 1}`).slice(0, 60),
            nombre: c.nombre.trim().slice(0, 140),
            url: c.url.trim().slice(0, 300),
            descripcion: String(c.descripcion || '').trim().slice(0, 240),
          }))
      : serverPrototypeConfig.institutionalChannels;

    serverPrototypeConfig = {
      latencyThresholdMs: nextThreshold,
      defaultPresentationProfile: nextProfile,
      institutionalChannels:
        nextChannels.length > 0 ? nextChannels : serverPrototypeConfig.institutionalChannels,
    };
    res.json({ config: serverPrototypeConfig });
  });

  app.get('/api/ai/capabilities', (_req: Request, res: Response) => {
    const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
    const externalCfg = getExternalAgentConfig();
    const capabilities: AiCapabilities = {
      chatConnected: hasGeminiKey,
      arasaacRepositoryConnected: true,
      liveVoiceConnected: hasGeminiKey,
      mediaImageConnected: hasGeminiKey || Boolean(externalCfg?.imageModel),
      mediaVideoConnected: hasGeminiKey,
      lscVideoConnected: false,
      serverTtsDownloadConnected: hasGeminiKey,
      autonomousVisualVideoConnected: hasGeminiKey,
      externalAgentConnected: Boolean(externalCfg),
    };
    res.json({ capabilities });
  });

  // =========================================================================
  // 1. CLOUD SQL ROUTES: Personalized Pedagogical Resources & User Profile
  // =========================================================================
  app.get('/api/pedagogy/resources', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const list = await getPedagogicalResourcesByUid(req.user!.uid);
      res.json({ resources: list });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Error al obtener recursos';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/pedagogy/resources', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const { titulo, categoria, modalidad, nivelLecturaFacil, contenido, fuente } = req.body;
      if (!titulo || !contenido) {
        return res.status(400).json({ error: 'El título y el contenido pedagógico son obligatorios.' });
      }
      const created = await createPedagogicalResourceForUser(req.dbUserId!, {
        titulo: String(titulo).slice(0, 200),
        categoria: String(categoria || 'instruccion'),
        modalidad: String(modalidad || 'texto'),
        nivelLecturaFacil: String(nivelLecturaFacil || 'basico'),
        contenido: String(contenido).slice(0, 4000),
        fuente: String(fuente || 'Recurso Personalizado').slice(0, 120),
        isActiveInAi: true,
      });
      res.status(201).json({ resource: created });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Error al crear recurso';
      res.status(500).json({ error: msg });
    }
  });

  app.patch('/api/pedagogy/resources/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const resourceId = Number(req.params.id);
      const { isActiveInAi } = req.body;
      const updated = await togglePedagogicalResourceActive(req.dbUserId!, resourceId, Boolean(isActiveInAi));
      if (!updated) {
        return res.status(404).json({ error: 'Recurso no encontrado.' });
      }
      res.json({ resource: updated });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Error al actualizar recurso';
      res.status(500).json({ error: msg });
    }
  });

  app.delete('/api/pedagogy/resources/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const resourceId = Number(req.params.id);
      const deleted = await deletePedagogicalResource(req.dbUserId!, resourceId);
      if (!deleted) {
        return res.status(404).json({ error: 'Recurso no encontrado.' });
      }
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Error al eliminar recurso';
      res.status(500).json({ error: msg });
    }
  });

  app.put('/api/user/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const { accessibilityProfile } = req.body;
      const updated = await updateUserAccessibilityProfile(
        req.user!.uid,
        String(accessibilityProfile || 'lectura_facil')
      );
      res.json({ user: updated });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Error al actualizar perfil';
      res.status(500).json({ error: msg });
    }
  });

  // Ley 1581 de 2012 (Colombia): Supresión controlada de datos personales del titular en Cloud SQL
  app.delete('/api/user/data', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const outcome = await deleteUserByUid(req.user!.uid);
      res.json({
        ok: true,
        deletedFromCloudSql: outcome.deleted,
        message: 'Tus sesiones de chat, recursos personalizados y perfil han sido eliminados del servidor conforme a la Ley 1581 de 2012.',
      });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'No se pudieron suprimir los datos del servidor.';
      res.status(500).json({ error: msg });
    }
  });

  // =========================================================================
  // 2. MULTI-TURN GEMINI CHATBOT (4-hydrogen, 3.1-flash-lite, 4-argon, 4-carbon)
  // =========================================================================
  app.get('/api/chat/sessions', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const sessions = await getChatSessionsByUid(req.user!.uid);
      res.json({ sessions });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Error al listar sesiones';
      res.status(500).json({ error: msg });
    }
  });

  app.get('/api/chat/sessions/:id/messages', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const sessionId = Number(req.params.id);
      const messages = await getMessagesForSession(req.dbUserId!, sessionId);
      res.json({ messages });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Error al cargar mensajes';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/chat/message', async (req: Request, res: Response) => {
    const requestStartedAt = Date.now();
    try {
      const {
        message = '',
        history = [],
        modelId = 'gemini-3.1-flash-lite',
        pedagogicalNeed = 'lectura_facil',
        preferredResponseFormat,
        customResources = [],
        attachments = [],
        sessionId,
      } = req.body;

      const validAttachments: ChatAttachment[] = Array.isArray(attachments)
        ? attachments
            .filter(
              (a: unknown): a is ChatAttachment =>
                Boolean(a) &&
                typeof a === 'object' &&
                typeof (a as ChatAttachment).name === 'string' &&
                (typeof (a as ChatAttachment).textContent === 'string' ||
                  typeof (a as ChatAttachment).base64Data === 'string')
            )
            .slice(0, 3)
        : [];

      const rawMsg = typeof message === 'string' ? message.trim() : '';
      if (!rawMsg && validAttachments.length === 0) {
        return res
          .status(400)
          .json({ error: 'Escribe, dicta una pregunta o adjunta un archivo para el tutor.' });
      }

      const promptText =
        rawMsg ||
        'Analiza los archivos adjuntos (documento, imagen, video o audio) y explícame la idea principal paso a paso en Lectura Fácil.';

      if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_API_KEY.trim()) {
        return res.status(503).json({
          error:
            'La clave GEMINI_API_KEY no está configurada en el servidor. Configura tu clave gratuita de Gemini en Settings > Secrets.',
        });
      }

      const authUser = await optionalAuthUser(req);
      let activeResources: ActivePedagogicalResource[] = Array.isArray(customResources)
        ? customResources
        : [];

      // Merge personalized pedagogical resources stored in Cloud SQL when signed in (non-blocking, bounded to 2.5s)
      if (authUser) {
        try {
          const dbResources = await withServerTimeout(
            getPedagogicalResourcesByUid(authUser.uid),
            2500,
            'Consulta de recursos tardó demasiado.'
          );
          const dbActive = dbResources
            .filter((r) => r.isActiveInAi)
            .map((r) => ({
              titulo: r.titulo,
              categoria: r.categoria,
              nivelLecturaFacil: r.nivelLecturaFacil,
              contenido: r.contenido,
            }));
          if (dbActive.length > 0) {
            activeResources = [...dbActive, ...activeResources];
          }
        } catch (dbErr) {
          console.warn('Non-blocking Cloud SQL resource lookup failed in /api/chat/message:', dbErr);
        }
      }

      const requestedModel: ChatModelId = resolveFreeTierGeminiModel(modelId);

      const categoryHint = classifyQuestionIntent(promptText);
      const selectedArasaac = selectRelevantArasaacEntries(
        promptText,
        pedagogicalNeed as PedagogicalNeed,
        categoryHint,
        3
      );
      const arasaacContext = formatArasaacContextForPrompt(selectedArasaac);

      const systemInstruction = buildPersonalizedSystemInstruction(
        pedagogicalNeed as PedagogicalNeed,
        activeResources,
        arasaacContext
      );

      const responseSchema = {
        type: Type.OBJECT,
        required: [
          'resumenLecturaFacil',
          'explicacionPrincipal',
          'pasosInteractivos',
          'preguntaComprobacion',
          'sugerenciaVisual',
          'preguntaAdaptacion',
          'opcionesAdaptacion',
        ],
        properties: {
          resumenLecturaFacil: {
            type: Type.STRING,
            description: 'Resumen muy corto de 1 o 2 oraciones en Lectura Fácil.',
          },
          explicacionPrincipal: {
            type: Type.STRING,
            description: 'Explicación educativa amigable y dinámica adaptada al perfil de accesibilidad y recursos del usuario. Si recibió un párrafo completo, traduce todas sus partes sin omitir condiciones.',
          },
          requisitosDetectados: {
            type: Type.ARRAY,
            description:
              'Cuando el estudiante comparte un párrafo o consigna con varias condiciones, lista breve de 3 a 7 requisitos concretos detectados (objetivo, verbos clave, extensión, formato, fuentes o plazos).',
            items: { type: Type.STRING },
          },
          pasosInteractivos: {
            type: Type.ARRAY,
            description: 'Lista obligatoria de 3 a 6 micro-pasos accionables e interactivos para el estudiante que cubran todos los puntos importantes de su indicación.',
            items: {
              type: Type.OBJECT,
              required: ['numero', 'emoji', 'accion', 'detalle'],
              properties: {
                numero: { type: Type.INTEGER },
                emoji: { type: Type.STRING },
                accion: { type: Type.STRING, description: 'Acción corta y concreta (max 18 palabras).' },
                detalle: { type: Type.STRING, description: 'Pista o ejemplo sencillo de la vida diaria.' },
              },
            },
          },
          preguntaComprobacion: {
            type: Type.OBJECT,
            required: ['pregunta', 'opciones', 'respuestaCorrectaIndex', 'retroalimentacionPositiva'],
            description: 'Pregunta interactiva de comprensión sobre el tema explicado con 3 opciones claras.',
            properties: {
              pregunta: { type: Type.STRING },
              opciones: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              respuestaCorrectaIndex: { type: Type.INTEGER },
              retroalimentacionPositiva: { type: Type.STRING },
            },
          },
          sugerenciaVisual: {
            type: Type.STRING,
            description: 'Descripción breve de un pictograma o imagen educativa para ilustrar esta respuesta.',
          },
          tipoApoyoAutonomo: {
            type: Type.STRING,
            description:
              'Decisión autónoma del apoyo visual necesario: "imagen" si un esquema/ilustración ayuda a comprender, "video" si pide video o conviene una secuencia animada paso a paso, o "ninguno".',
          },
          guionVisualAutonomo: {
            type: Type.STRING,
            description:
              'Prompt concreto en español describiendo qué elementos debe mostrar la imagen o el video explicativo para ayudar al estudiante.',
          },
          escenasVideo: {
            type: Type.ARRAY,
            description:
              'Cuando tipoApoyoAutonomo es "video", lista de 3 o 4 escenas cortas para construir el video explicativo.',
            items: {
              type: Type.OBJECT,
              required: ['numero', 'titulo', 'guionVoz', 'elementoVisual'],
              properties: {
                numero: { type: Type.INTEGER },
                titulo: { type: Type.STRING },
                guionVoz: { type: Type.STRING },
                elementoVisual: { type: Type.STRING },
                duracionSeg: { type: Type.INTEGER },
              },
            },
          },
          preguntaAdaptacion: {
            type: Type.STRING,
            description:
              'Pregunta empática al estudiante sobre cómo entiende mejor o qué apoyo prefiere en el siguiente paso (ej. "¿Cómo entiendes mejor para seguir?").',
          },
          opcionesAdaptacion: {
            type: Type.ARRAY,
            description:
              '3 o 4 opciones cortas y clicables para adaptar la explicación o avanzar en la conversación.',
            items: {
              type: Type.OBJECT,
              required: ['id', 'emoji', 'etiqueta', 'siguienteMensaje'],
              properties: {
                id: { type: Type.STRING },
                emoji: { type: Type.STRING },
                etiqueta: {
                  type: Type.STRING,
                  description: 'Texto corto del botón para el estudiante (ej. "Con frases más cortas", "Con un ejemplo visual", "Siguiente paso").',
                },
                estiloSugerido: {
                  type: Type.STRING,
                  description:
                    'Opcional: uno de lectura_facil, tdah_estructura, apoyo_visual, auditivo_subtitulos si la opción cambia el estilo pedagógico.',
                },
                siguienteMensaje: {
                  type: Type.STRING,
                  description: 'Mensaje claro que se enviará al tutor si el estudiante elige esta opción.',
                },
              },
            },
          },
        },
      };

      const ai = getAiClient();

      const formattedHistory = sanitizeGeminiChatHistory(history);

      const userParts: Part[] = [];
      for (const att of validAttachments) {
        if (att.textContent && att.textContent.trim()) {
          userParts.push({
            text: `[Documento adjunto "${att.name.slice(0, 120)}"]:\n${att.textContent.slice(0, 24000)}`,
          });
        } else if (att.base64Data && att.mimeType) {
          const safeMime = String(att.mimeType).slice(0, 100);
          userParts.push({
            inlineData: {
              mimeType: safeMime,
              data: String(att.base64Data),
            },
          });

          if (att.kind === 'audio' || safeMime.startsWith('audio/')) {
            let transcriptText = '';
            try {
              const transcribeRes = await withServerTimeout(
                ai.models.generateContent({
                  model: 'gemini-3.5-transcribe',
                  contents: {
                    parts: [
                      { inlineData: { mimeType: safeMime, data: String(att.base64Data) } },
                      {
                        text: 'Transcribe exactamente las palabras habladas en español u otro idioma presente en este audio. Si solo hay silencio, ruido o no se escuchan palabras claras, responde exactamente: SIN_VOZ_CLARA.',
                      },
                    ],
                  },
                }),
                6000,
                'Transcripción de audio superó el tiempo de espera.'
              );
              transcriptText = (transcribeRes.text || '').trim();
            } catch {
              transcriptText = '';
            }

            if (transcriptText === 'SIN_VOZ_CLARA') {
              userParts.push({
                text: `[Audio adjunto "${att.name.slice(0, 120)}"]: El detector de voz indica que este archivo está en silencio o no contiene palabras audibles claras. NO inventes ni supongas lo que dice el audio; informa con amabilidad al estudiante que no se escuchan palabras claras y pídele que grabe de nuevo más cerca o escriba su duda.`,
              });
            } else if (transcriptText.length > 0) {
              userParts.push({
                text: `[Audio adjunto "${att.name.slice(0, 120)}" · Transcripción detectada]: "${transcriptText.slice(0, 4000)}". Explica paso a paso el contenido real de esta transcripción.`,
              });
            } else {
              userParts.push({
                text: `[Archivo de audio adjunto: ${att.name.slice(0, 120)}]. Escucha atentamente el audio; si no contiene habla comprensible o está en silencio, indícalo con honestidad sin inventar temas.`,
              });
            }
          } else if (att.kind === 'image' || safeMime.startsWith('image/')) {
            userParts.push({
              text: `[Imagen adjunta: ${att.name.slice(0, 120)}]. Describe fielmente únicamente los elementos, textos, fórmulas o diagramas visibles en la imagen y explícalos paso a paso sin inventar contenido que no aparezca allí.`,
            });
          } else {
            userParts.push({
              text: `[Archivo adjunto (${att.kind || 'archivo'}): ${att.name.slice(0, 120)}]`,
            });
          }
        }
      }
      const validPreferredFormat =
        preferredResponseFormat === 'imagen' ||
        preferredResponseFormat === 'texto' ||
        preferredResponseFormat === 'video' ||
        preferredResponseFormat === 'audio'
          ? preferredResponseFormat
          : undefined;
      const formatInstructionHint =
        validPreferredFormat === 'imagen'
          ? '\n\n[FORMATO ELEGIDO POR EL ESTUDIANTE: IMAGEN / ESQUEMA VISUAL] Debes responder con claridad e indicar tipoApoyoAutonomo="imagen" y un guionVisualAutonomo muy concreto para generar la imagen o esquema educativo.'
          : validPreferredFormat === 'video'
          ? '\n\n[FORMATO ELEGIDO POR EL ESTUDIANTE: VIDEO EXPLICATIVO] Debes indicar tipoApoyoAutonomo="video" y generar 3 o 4 escenasVideo claras en español para construir una cápsula de video paso a paso.'
          : validPreferredFormat === 'audio'
          ? '\n\n[FORMATO ELEGIDO POR EL ESTUDIANTE: AUDIO HABLADO] Redacta frases muy claras, rítmicas y naturales para escuchar en voz alta (con conectores como Primero, Luego, Por último) y tipoApoyoAutonomo="ninguno".'
          : validPreferredFormat === 'texto'
          ? '\n\n[FORMATO ELEGIDO POR EL ESTUDIANTE: TEXTO PASO A PASO] Prioriza una explicación clara con pasos numerados sencillos y accionables, con tipoApoyoAutonomo="ninguno".'
          : '';
      const modelPromptText = buildParagraphInstructionUserContext(promptText) + formatInstructionHint;
      userParts.push({ text: modelPromptText });

      let usedModel: ChatModelId = requestedModel;
      let fallbackNotice: string | null = null;
      let rawOutputText: string | undefined;

      const callModel = async (
        targetModel: ChatModelId,
        timeoutMs = 20000,
        historyToUse = formattedHistory
      ) => {
        const chat = ai.chats.create({
          model: targetModel,
          history: historyToUse,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema,
            ...(targetModel === 'gemini-4-hydrogen'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
          },
        });
        const response = await withServerTimeout(
          chat.sendMessage({ message: userParts }),
          timeoutMs,
          'El tutor de IA tardó más de lo esperado (tiempo de espera agotado). Por favor intenta con una pregunta más corta.'
        );
        return response.text;
      };

      try {
        rawOutputText = await callModel(requestedModel, 18000, formattedHistory);
      } catch (primaryErr: unknown) {
        console.warn(`Primary free-tier model (${requestedModel}) failed, retrying with companion:`, primaryErr);
        const errInfo = formatGeminiError(primaryErr);
        if (errInfo.status === 403) {
          throw primaryErr;
        }
        const companionModel = getFallbackFreeTierModel(requestedModel);
        const retryHistory = errInfo.status === 400 ? [] : formattedHistory;
        usedModel = companionModel;
        fallbackNotice = `Cambiamos automáticamente al modelo gratuito alternativo (${companionModel}) para responder sin interrumpir tu estudio.`;
        rawOutputText = await callModel(companionModel, 18000, retryHistory);
      }

      const arasaacApoyos = selectedArasaac.map((entry) => ({
        id: entry.id,
        arasaacId: entry.arasaacId,
        categoria: entry.categoria,
        titulo: entry.titulo,
        etiquetaLecturaFacil: entry.etiquetaLecturaFacil,
        descripcionVisual: entry.descripcionVisual,
      }));

      const parsedReply = parseStructuredInteractiveReply(rawOutputText);
      const requiereCanalOficial = isAdministrativeOrNormativeQuery(promptText);

      if (parsedReply) {
        const autonomousType =
          validPreferredFormat === 'imagen'
            ? 'imagen'
            : validPreferredFormat === 'video'
            ? 'video'
            : validPreferredFormat === 'texto' || validPreferredFormat === 'audio'
            ? 'ninguno'
            : detectAutonomousMediaIntent(
                promptText,
                pedagogicalNeed as PedagogicalNeed,
                parsedReply.tipoApoyoAutonomo
              );
        parsedReply.tipoApoyoAutonomo = autonomousType;
        if (autonomousType !== 'ninguno' && !parsedReply.guionVisualAutonomo) {
          parsedReply.guionVisualAutonomo =
            parsedReply.sugerenciaVisual || parsedReply.resumenLecturaFacil;
        }
        if (
          autonomousType === 'video' &&
          (!parsedReply.escenasVideo || parsedReply.escenasVideo.length < 2)
        ) {
          parsedReply.escenasVideo = normalizeVideoScenes(
            parsedReply.escenasVideo,
            parsedReply.resumenLecturaFacil,
            parsedReply.explicacionPrincipal,
            parsedReply.pasosInteractivos
          );
        }
        if (getExternalAgentConfig()) {
          const secondContribution = await consultExternalAgent({
            studentPrompt: promptText,
            primarySummary: parsedReply.resumenLecturaFacil,
            timeoutMs: 5500,
          });
          if (secondContribution) {
            parsedReply.aporteSegundoAgente = secondContribution;
          }
        }
      }

      const interactiveData = parsedReply
        ? { ...parsedReply, arasaacApoyos, requiereCanalOficial }
        : null;
      const plainContent = interactiveData
        ? `${interactiveData.resumenLecturaFacil}\n\n${interactiveData.explicacionPrincipal}`
        : rawOutputText || 'No se recibió respuesta del tutor.';

      const persistedUserText =
        validAttachments.length > 0
          ? `${promptText}\n[Adjuntos: ${validAttachments.map((a) => a.name).join(', ')}]`
          : promptText;

      // Persist session and messages in Cloud SQL if authenticated (non-blocking)
      let persistedSessionId = sessionId ? Number(sessionId) : null;
      if (authUser) {
        try {
          if (!persistedSessionId) {
            const newSession = await createChatSessionForUser(
              authUser.dbUserId,
              promptText.slice(0, 80),
              usedModel,
              pedagogicalNeed
            );
            persistedSessionId = newSession.id;
          }
          await appendChatMessage(persistedSessionId, 'user', persistedUserText);
          await appendChatMessage(
            persistedSessionId,
            'assistant',
            plainContent,
            interactiveData ? JSON.stringify(interactiveData) : undefined,
            usedModel
          );
        } catch (dbErr) {
          console.warn('Non-blocking Cloud SQL chat persistence failed:', dbErr);
        }
      }

      const latencyMs = Math.max(1, Date.now() - requestStartedAt);
      const thresholdMs = serverPrototypeConfig.latencyThresholdMs;
      console.info(
        `[metrics] /api/chat/message model=${usedModel} latencyMs=${latencyMs} thresholdMs=${thresholdMs} withinThreshold=${latencyMs <= thresholdMs}`
      );

      res.json({
        content: plainContent,
        interactiveData,
        arasaacApoyos,
        requiereCanalOficial,
        modelUsed: usedModel,
        fallbackNotice,
        sessionId: persistedSessionId,
        latencyMs,
        thresholdMs,
      });
    } catch (error: unknown) {
      console.error('Error in /api/chat/message:', error);
      const errInfo = formatGeminiError(error);
      res.status(errInfo.status).json({
        error: errInfo.message,
        requiresPaidKey: errInfo.requiresPaidKey,
      });
    }
  });

  // =========================================================================
  // 2B. GENERATE PEDAGOGICAL STUDY GUIDELINE ("PAUTA DE ESTUDIO") FROM CHAT
  // =========================================================================
  app.post('/api/strategies/generate-from-chat', async (req: Request, res: Response) => {
    try {
      const { messages = [], pedagogicalNeed = 'lectura_facil', customResources = [] } = req.body;
      if (!Array.isArray(messages) || messages.length === 0) {
        return res
          .status(400)
          .json({ error: 'Conversa primero con el Tutor IA para generar una pauta de estudio.' });
      }

      const cleanMessages = messages
        .filter((m: unknown) => Boolean(m) && typeof m === 'object')
        .map((m: { role?: string; content?: string }) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: String(m.content || ''),
        }));

      const activeResources: ActivePedagogicalResource[] = Array.isArray(customResources)
        ? customResources
        : [];
      const strategyArasaac = selectRelevantArasaacEntries(
        cleanMessages.map((m) => m.content).join(' '),
        pedagogicalNeed as PedagogicalNeed,
        undefined,
        2
      );
      const systemInstruction = buildPersonalizedSystemInstruction(
        pedagogicalNeed as PedagogicalNeed,
        activeResources,
        formatArasaacContextForPrompt(strategyArasaac)
      );
      const generationPrompt = buildStrategyGenerationPrompt(
        cleanMessages,
        pedagogicalNeed as PedagogicalNeed
      );

      const strategySchema = {
        type: Type.OBJECT,
        required: ['titulo', 'descripcion', 'categoria', 'formato', 'pasosClave'],
        properties: {
          titulo: { type: Type.STRING },
          descripcion: { type: Type.STRING },
          categoria: {
            type: Type.STRING,
            description: 'Uno de: tiempo, instruccion, tarea, autonomo',
          },
          formato: { type: Type.STRING },
          pasosClave: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
      };

      try {
        const ai = getAiClient();
        const generateWithModel = async (targetModel: ChatModelId) => {
          const response = await withServerTimeout(
            ai.models.generateContent({
              model: targetModel,
              contents: generationPrompt,
              config: {
                systemInstruction,
                responseMimeType: 'application/json',
                responseSchema: strategySchema,
                ...(targetModel === 'gemini-4-hydrogen'
                  ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                  : {}),
              },
            }),
            15000,
            'Tiempo de espera agotado al generar pauta con IA.'
          );
          return parseGeneratedStudyStrategy(response.text);
        };

        let parsed: ReturnType<typeof parseGeneratedStudyStrategy> = null;
        try {
          parsed = await generateWithModel('gemini-3.1-flash-lite');
        } catch {
          parsed = await generateWithModel('gemini-4-hydrogen');
        }
        if (parsed) {
          return res.json({ strategy: parsed, source: 'gemini' });
        }
      } catch (aiErr) {
        console.warn('Fallback to deterministic strategy generation:', aiErr);
      }

      const fallbackStrategy = buildFallbackStrategyFromChat(
        cleanMessages,
        pedagogicalNeed as PedagogicalNeed
      );
      return res.json({ strategy: fallbackStrategy, source: 'fallback' });
    } catch (error: unknown) {
      console.error('Error in /api/strategies/generate-from-chat:', error);
      res.status(500).json({ error: 'No se pudo generar la pauta de estudio desde este chat.' });
    }
  });

  // =========================================================================
  // 3. AUDIO TTS EXPLANATION (gemini-3.8-flash-lite-tts -> WAV)
  // =========================================================================
  app.post('/api/media/tts', async (req: Request, res: Response) => {
    try {
      const { text, pedagogicalNeed = 'auditivo_subtitulos' } = req.body || {};
      const cleanText = typeof text === 'string' ? text.trim() : '';
      if (!cleanText) {
        return res.status(400).json({ error: 'No hay texto para convertir en explicación hablada.' });
      }
      if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_API_KEY.trim()) {
        return res.status(503).json({
          error:
            'La clave GEMINI_API_KEY no está configurada en el servidor. Configura tu clave en Settings > Secrets.',
        });
      }

      const stylePrompt =
        pedagogicalNeed === 'lectura_facil'
          ? 'Warm, calm, patient Spanish tutor speaking slowly with clear pauses between simple sentences.'
          : 'Clear, encouraging, well-paced Spanish educational tutor explaining step by step.';

      const ttsText = cleanText.slice(0, 2200);
      const ai = getAiClient();
      const ttsConfig = {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      };

      const callTts = async (client: ReturnType<typeof getAiClient>, useMetadata: boolean) =>
        withServerTimeout(
          client.models.generateContent({
            model: 'gemini-3.8-flash-lite-tts',
            contents: [
              {
                role: 'user',
                parts: [
                  useMetadata
                    ? {
                        text: ttsText,
                        speechMetadata: { style: stylePrompt },
                      }
                    : {
                        text: `${
                          pedagogicalNeed === 'lectura_facil'
                            ? 'Lee despacio y con calma en español: '
                            : 'Explica con voz clara en español: '
                        }${ttsText}`,
                      },
                ],
              },
            ],
            config: ttsConfig,
          }),
          22000,
          'La síntesis de audio en el servidor tardó demasiado.'
        );

      let ttsResponse;
      try {
        ttsResponse = await callTts(ai, true);
      } catch (firstErr: unknown) {
        const firstMsg = firstErr instanceof Error ? firstErr.message : String(firstErr);
        console.warn('TTS with speechMetadata failed, retrying plain TTS:', firstMsg);
        try {
          ttsResponse = await callTts(ai, false);
        } catch (secondErr: unknown) {
          const secondMsg = secondErr instanceof Error ? secondErr.message : String(secondErr);
          console.warn('TTS plain on default client failed, trying v1beta:', secondMsg);
          ttsResponse = await callTts(getLiveAiClient(), false);
        }
      }

      const audioPart = (ttsResponse.candidates?.[0]?.content?.parts ?? []).find(
        (p) => Boolean(p.inlineData?.data)
      );
      const base64Audio = audioPart?.inlineData?.data;
      const mimeType = audioPart?.inlineData?.mimeType || 'audio/wav';

      if (!base64Audio) {
        return res.status(502).json({
          error: 'El servicio de audio no devolvió datos reproducibles. Puedes usar la voz del navegador.',
        });
      }

      res.json({
        audioDataUrl: `data:${mimeType};base64,${base64Audio}`,
        mimeType,
        modelUsed: 'gemini-3.8-flash-lite-tts',
      });
    } catch (error: unknown) {
      const rawMsg = error instanceof Error ? error.message : String(error);
      console.error('Error in /api/media/tts:', rawMsg, error);
      const errInfo = formatGeminiError(error);
      res.status(errInfo.status).json({
        error:
          errInfo.status === 400
            ? `No se pudo generar el audio en el servidor (${rawMsg.slice(0, 120)}).`
            : errInfo.message,
        requiresPaidKey: errInfo.requiresPaidKey,
      });
    }
  });

  let rasterQuotaCooldownUntil = 0;

  async function generateAccessibleDiagramPayload(opts: {
    prompt: string;
    title?: string;
    summary?: string;
    steps?: unknown[];
    pedagogicalNeed?: string;
  }) {
    const cleanPrompt = opts.prompt.trim();
    const title = opts.title || 'Esquema visual paso a paso';
    const summary = opts.summary || '';
    const pedagogicalNeed = opts.pedagogicalNeed || 'apoyo_visual';
    const safeSteps = Array.isArray(opts.steps)
      ? opts.steps
          .filter((s: unknown): s is { numero: number; accion: string } =>
            Boolean(s && typeof s === 'object')
          )
          .slice(0, 4)
      : [];

    if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
      try {
        const ai = getAiClient();
        const stepsText =
          safeSteps.length > 0
            ? safeSteps.map((s) => `${s.numero}. ${s.accion}`).join('\n')
            : 'Organiza en 3 o 4 bloques visuales numerados';

        const svgPrompt =
          `Genera únicamente un código <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 460" width="800" height="460"> limpio, de alto contraste y accesible (estilo tarjeta educativa DUA en español).\n` +
          `Tema: ${cleanPrompt.slice(0, 500)}\n` +
          `Título: ${String(title).slice(0, 120)}\n` +
          `Resumen: ${String(summary).slice(0, 220)}\n` +
          `Pasos:\n${stepsText}\n` +
          `Requisitos de diseño:\n` +
          `- Fondo blanco (#FFFFFF), cabecera azul (#1E40AF) con título legible en blanco.\n` +
          `- Tarjetas o bloques conectados con flechas claras, círculos numerados (1, 2, 3...), iconos geométricos SVG simples (sin imágenes externas ni scripts).\n` +
          `- Texto corto (máximo 6-8 palabras por línea) con font-family="Arial, sans-serif" sin recortes ni superposiciones.\n` +
          `- Devuelve SOLO el elemento <svg>...</svg> válido sin texto adicional.`;

        const svgResponse = await withServerTimeout(
          ai.models.generateContent({
            model: 'gemini-3.1-flash-lite',
            contents: svgPrompt,
          }),
          15000,
          'La generación del esquema visual tardó demasiado.'
        );

        const safeSvg = sanitizeEducationalSvg(svgResponse.text);
        if (safeSvg) {
          return {
            imageUrl: svgToDataUrl(safeSvg),
            svg: safeSvg,
            caption: cleanPrompt,
            modelUsed: 'gemini-3.1-flash-lite',
            source: 'gemini' as const,
          };
        }
      } catch (aiErr) {
        console.warn('Fallback to deterministic visual SVG diagram:', aiErr);
      }
    }

    const fallbackSvg = buildAccessibleVisualDiagramSvg({
      title: String(title || cleanPrompt),
      summary: String(summary || cleanPrompt),
      steps: safeSteps,
      pedagogicalNeed: pedagogicalNeed as PedagogicalNeed,
    });
    return {
      imageUrl: svgToDataUrl(fallbackSvg),
      svg: fallbackSvg,
      caption: cleanPrompt,
      modelUsed: 'impulsa-svg-dua',
      source: 'fallback' as const,
    };
  }

  // =========================================================================
  // 3B. FREE-TIER ACCESSIBLE VISUAL DIAGRAM SVG (gemini-3.1-flash-lite)
  // =========================================================================
  app.post('/api/media/visual-diagram', async (req: Request, res: Response) => {
    try {
      const {
        prompt,
        title = 'Esquema visual paso a paso',
        summary = '',
        steps = [],
        pedagogicalNeed = 'apoyo_visual',
      } = req.body || {};

      const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';
      if (cleanPrompt.length < 3) {
        return res.status(400).json({ error: 'Describe el esquema visual que deseas generar.' });
      }

      const payload = await generateAccessibleDiagramPayload({
        prompt: cleanPrompt,
        title,
        summary,
        steps,
        pedagogicalNeed,
      });
      res.json(payload);
    } catch (error: unknown) {
      console.error('Error in /api/media/visual-diagram:', error);
      res.status(500).json({ error: 'No se pudo generar el esquema visual en este momento.' });
    }
  });

  // =========================================================================
  // 3C. CREATE & EDIT IMAGES (gemini-3.1-flash-lite-image via generateContent)
  // =========================================================================
  app.post('/api/media/image', async (req: Request, res: Response) => {
    const {
      prompt,
      baseImageBase64,
      baseImageMimeType,
      aspectRatio = '1:1',
      allowDiagramFallback = false,
      title,
      summary,
      steps,
      pedagogicalNeed,
    } = req.body || {};

    try {
      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        return res.status(400).json({ error: 'Describe el pictograma o la edición que deseas crear.' });
      }
      if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_API_KEY.trim()) {
        if (allowDiagramFallback) {
          const diagram = await generateAccessibleDiagramPayload({
            prompt,
            title,
            summary,
            steps,
            pedagogicalNeed,
          });
          return res.json(diagram);
        }
        return res.status(503).json({
          error:
            'La clave GEMINI_API_KEY no está configurada en el servidor. Configura tu clave en Settings > Secrets.',
        });
      }

      if (allowDiagramFallback && rasterQuotaCooldownUntil > Date.now() && !baseImageBase64) {
        const externalImg = await generateExternalAgentImage({
          prompt: prompt.trim(),
        }).catch(() => null);
        if (externalImg?.imageUrl) {
          return res.json({
            imageUrl: externalImg.imageUrl,
            caption: prompt.trim(),
            modelUsed: externalImg.modelUsed,
            source: 'raster',
          });
        }
        const diagram = await generateAccessibleDiagramPayload({
          prompt,
          title,
          summary,
          steps,
          pedagogicalNeed,
        });
        return res.json(diagram);
      }

      const allowedRatios = new Set(['1:1', '3:4', '4:3', '9:16', '16:9']);
      const safeRatio = allowedRatios.has(String(aspectRatio)) ? String(aspectRatio) : '1:1';

      const ai = getAiClient();
      const parts: Part[] = [];
      if (baseImageBase64) {
        parts.push({
          inlineData: {
            mimeType: String(baseImageMimeType || 'image/png'),
            data: String(baseImageBase64),
          },
        });
        parts.push({
          text: `Edita esta imagen manteniendo un estilo educativo claro, accesible y fácil de entender en español: ${prompt.trim()}`,
        });
      } else {
        parts.push({
          text: `Crea una ilustración o pictograma educativo de estilo limpio, alto contraste y fácil de comprender para apoyar el aprendizaje visual: ${prompt.trim()}`,
        });
      }

      const response = await withServerTimeout(
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite-image',
          contents: { parts },
          config: {
            imageConfig: {
              aspectRatio: safeRatio,
            },
          },
        }),
        35000,
        'La generación de imagen superó el tiempo máximo de espera.'
      );

      let imageDataUrl: string | null = null;
      let assistantText = '';

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data && !imageDataUrl) {
          const mime = part.inlineData.mimeType || 'image/png';
          imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
        } else if (part.text) {
          assistantText += part.text;
        }
      }

      if (!imageDataUrl) {
        if (allowDiagramFallback) {
          const diagram = await generateAccessibleDiagramPayload({
            prompt,
            title,
            summary,
            steps,
            pedagogicalNeed,
          });
          return res.json(diagram);
        }
        return res.status(502).json({ error: 'El modelo no devolvió una imagen. Intenta reformular la descripción.' });
      }

      res.json({
        imageUrl: imageDataUrl,
        caption: assistantText || prompt.trim(),
        modelUsed: 'gemini-3.1-flash-lite-image',
        source: 'raster',
      });
    } catch (error: unknown) {
      const errInfo = formatGeminiError(error);
      if (errInfo.status === 403 || errInfo.status === 429) {
        rasterQuotaCooldownUntil = Date.now() + 60_000;
      }
      console.warn('Raster image generation unavailable, trying external agent or diagram fallback:', errInfo.status);
      const externalImg = await generateExternalAgentImage({
        prompt: String(prompt || ''),
      }).catch(() => null);
      if (externalImg?.imageUrl) {
        return res.json({
          imageUrl: externalImg.imageUrl,
          caption: String(prompt || '').trim(),
          modelUsed: externalImg.modelUsed,
          source: 'raster',
        });
      }
      if (allowDiagramFallback && typeof prompt === 'string' && prompt.trim().length >= 3) {
        const diagram = await generateAccessibleDiagramPayload({
          prompt,
          title,
          summary,
          steps,
          pedagogicalNeed,
        });
        return res.json(diagram);
      }
      const requiresPaidKey =
        errInfo.status === 403 || errInfo.status === 429 || Boolean(errInfo.requiresPaidKey);
      res.status(errInfo.status).json({
        error: requiresPaidKey
          ? 'La generación de imágenes raster con Gemini requiere una clave con facturación activa (o una API externa de imágenes configurada en Settings > Secrets). Usa «Esquema visual gratuito (SVG)».'
          : errInfo.message,
        requiresPaidKey,
      });
    }
  });

  // =========================================================================
  // 4. GENERATE OR ANIMATE EXPLANATORY VIDEO (gemini-omni-1.2-flash + Free Capsule)
  // =========================================================================
  app.post('/api/media/video', async (req: Request, res: Response) => {
    try {
      const { prompt, imageBase64, imageMimeType, aspectRatio = '16:9' } = req.body || {};
      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        return res.status(400).json({ error: 'Describe qué debe explicar o animar el video educativo.' });
      }
      if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_API_KEY.trim()) {
        return res.status(503).json({
          error:
            'La clave GEMINI_API_KEY no está configurada en el servidor. Configura tu clave en Settings > Secrets.',
        });
      }

      const validRatio = aspectRatio === '9:16' ? '9:16' : '16:9';
      const ai = getAiClient();
      const educationalPrompt = `Crea un video educativo claro, pausado, visual y fácil de entender en español para explicar: ${prompt.trim()}`;

      const interactionInput = imageBase64
        ? [
            {
              type: 'image' as const,
              mime_type: String(imageMimeType || 'image/png'),
              data: String(imageBase64),
            },
            {
              type: 'text' as const,
              text: educationalPrompt,
            },
          ]
        : educationalPrompt;

      const interaction = await ai.interactions.create(
        {
          model: 'gemini-omni-1.2-flash',
          input: interactionInput,
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: validRatio,
            duration: '8s',
            resolution: '720p',
          },
        },
        { timeout: 300000 }
      );

      const videoPart = interaction.output_video;
      if (!videoPart || (!videoPart.data && !videoPart.uri)) {
        return res.status(502).json({ error: 'No se pudo generar el video educativo.' });
      }

      const videoUrl = videoPart.data
        ? `data:${videoPart.mime_type || 'video/mp4'};base64,${videoPart.data}`
        : videoPart.uri;

      res.json({
        videoUrl,
        aspectRatio: validRatio,
        modelUsed: 'gemini-omni-1.2-flash',
      });
    } catch (error: unknown) {
      console.error('Error in /api/media/video:', error);
      const errInfo = formatGeminiError(error);
      const requiresPaidKey =
        errInfo.status === 403 || errInfo.status === 429 || Boolean(errInfo.requiresPaidKey);
      res.status(errInfo.status).json({
        error: requiresPaidKey
          ? 'La generación de video MP4 con Gemini Omni Flash requiere una clave con facturación activa. Usa «Cápsula de video animada gratuita» para generar la explicación en escenas con voz IA.'
          : errInfo.message,
        requiresPaidKey,
      });
    }
  });

  // =========================================================================
  // 4B. FREE-TIER AUTONOMOUS EXPLANATORY VIDEO CAPSULE (Storyboard SVG + TTS)
  // =========================================================================
  app.post('/api/media/explanatory-video', async (req: Request, res: Response) => {
    try {
      const {
        prompt,
        title = 'Video explicativo paso a paso',
        summary = '',
        steps = [],
        scenes: providedScenes,
        pedagogicalNeed = 'apoyo_visual',
        includeAudio = true,
      } = req.body || {};

      const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';
      if (cleanPrompt.length < 3) {
        return res.status(400).json({ error: 'Describe el tema que deseas explicar en video.' });
      }

      const safeSteps = Array.isArray(steps)
        ? steps
            .filter(
              (s: unknown): s is { numero: number; accion: string; detalle?: string } =>
                Boolean(s && typeof s === 'object')
            )
            .slice(0, 4)
        : [];

      let scenes: AutonomousVideoScene[] = Array.isArray(providedScenes) && providedScenes.length >= 2
        ? normalizeVideoScenes(providedScenes, String(title), String(summary || cleanPrompt), safeSteps)
        : [];

      let modelUsed = 'impulsa-video-dua';

      if (
        scenes.length === 0 &&
        process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY.trim()
      ) {
        try {
          const ai = getAiClient();
          const sceneSchema = {
            type: Type.OBJECT,
            required: ['titulo', 'escenas'],
            properties: {
              titulo: { type: Type.STRING },
              escenas: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  required: ['numero', 'titulo', 'guionVoz', 'elementoVisual', 'duracionSeg'],
                  properties: {
                    numero: { type: Type.INTEGER },
                    titulo: { type: Type.STRING },
                    guionVoz: { type: Type.STRING },
                    elementoVisual: { type: Type.STRING },
                    duracionSeg: { type: Type.INTEGER },
                  },
                },
              },
            },
          };

          const storyboardRes = await withServerTimeout(
            ai.models.generateContent({
              model: 'gemini-3.1-flash-lite',
              contents:
                `Crea un guion de cápsula de video educativo de 3 a 4 escenas cortas en español claro (Lectura Fácil) para explicar:\n` +
                `Tema: ${cleanPrompt.slice(0, 500)}\n` +
                `Título sugerido: ${String(title).slice(0, 120)}\n` +
                `Resumen: ${String(summary).slice(0, 260)}\n` +
                `En cada escena indica: titulo breve, guionVoz (1-2 frases claras para narrar), elementoVisual (ejemplo concreto o diagrama que se ve en pantalla) y duracionSeg (entre 5 y 8).`,
              config: {
                responseMimeType: 'application/json',
                responseSchema: sceneSchema,
              },
            }),
            15000,
            'La planeación de escenas del video tardó demasiado.'
          );

          const parsedStoryboard = JSON.parse((storyboardRes.text || '{}').trim()) as {
            titulo?: string;
            escenas?: unknown[];
          };
          if (Array.isArray(parsedStoryboard.escenas) && parsedStoryboard.escenas.length >= 2) {
            scenes = normalizeVideoScenes(
              parsedStoryboard.escenas,
              parsedStoryboard.titulo || String(title),
              String(summary || cleanPrompt),
              safeSteps
            );
            modelUsed = 'gemini-3.1-flash-lite';
          }
        } catch (aiErr) {
          console.warn('Storyboard fallback in /api/media/explanatory-video:', aiErr);
        }
      }

      if (scenes.length === 0) {
        scenes = normalizeVideoScenes(
          undefined,
          String(title || cleanPrompt),
          String(summary || cleanPrompt),
          safeSteps
        );
      }

      const topicTitle = String(title || cleanPrompt).slice(0, 120);
      const renderedScenes = scenes.map((sc) => ({
        ...sc,
        svgEscena: svgToDataUrl(buildVideoSceneSvg(sc, scenes.length, topicTitle)),
      }));

      let audioDataUrl: string | undefined;
      if (
        includeAudio &&
        process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY.trim()
      ) {
        try {
          const ai = getAiClient();
          const narration = buildCombinedVideoNarrationScript(topicTitle, renderedScenes);
          const ttsRes = await withServerTimeout(
            ai.models.generateContent({
              model: 'gemini-3.8-flash-lite-tts',
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: `${
                        pedagogicalNeed === 'lectura_facil'
                          ? 'Narra con calma y claridad en español: '
                          : 'Narra de forma educativa y clara en español: '
                      }${narration}`,
                    },
                  ],
                },
              ],
              config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: 'Kore' },
                  },
                },
              },
            }),
            16000,
            'Tiempo agotado generando narración de video.'
          );

          const audioPart = (ttsRes.candidates?.[0]?.content?.parts ?? []).find((p) =>
            Boolean(p.inlineData?.data)
          );
          if (audioPart?.inlineData?.data) {
            const mime = audioPart.inlineData.mimeType || 'audio/wav';
            audioDataUrl = `data:${mime};base64,${audioPart.inlineData.data}`;
          }
        } catch (ttsErr) {
          console.warn('Non-blocking TTS narration skip in /api/media/explanatory-video:', ttsErr);
        }
      }

      res.json({
        title: topicTitle,
        scenes: renderedScenes,
        audioDataUrl,
        modelUsed,
      });
    } catch (error: unknown) {
      console.error('Error in /api/media/explanatory-video:', error);
      res.status(500).json({ error: 'No se pudo generar la cápsula de video explicativo.' });
    }
  });

  // =========================================================================
  // 5. VITE MIDDLEWARE (DEV) OR STATIC ASSETS (PROD)
  // =========================================================================
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath, { index: false }));
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);

  // =========================================================================
  // 6. REAL-TIME VOICE CONVERSATIONS (gemini-3.8-live via WebSocket Bridge)
  // =========================================================================
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const urlPath = (request.url || '').split('?')[0];
    if (urlPath === '/api/live-voice') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', async (clientWs: WebSocket, req) => {
    const reqUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
    const needParam = (reqUrl.searchParams.get('need') || 'lectura_facil') as PedagogicalNeed;
    const customContextParam = reqUrl.searchParams.get('context') || '';

    const liveArasaac = selectRelevantArasaacEntries(
      customContextParam,
      needParam,
      undefined,
      2
    );

    const systemInstruction =
      buildPersonalizedSystemInstruction(
        needParam,
        customContextParam
          ? [
              {
                titulo: 'Instrucciones Pedagógicas Activas',
                categoria: 'instruccion',
                nivelLecturaFacil: 'basico',
                contenido: customContextParam.slice(0, 1500),
              },
            ]
          : [],
        formatArasaacContextForPrompt(liveArasaac)
      ) +
      '\nHabla de forma pausada, cálida, paciente y con frases cortas. Pausa entre ideas para que el estudiante procese bien.';

    if (!process.env.GEMINI_API_KEY) {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(
          JSON.stringify({
            error: 'No hay una clave GEMINI_API_KEY configurada en el servidor para iniciar Voz en Vivo.',
          })
        );
        clientWs.close();
      }
      return;
    }

    const ai = getLiveAiClient();
    let liveSession: Awaited<ReturnType<typeof ai.live.connect>> | null = null;
    let setupCompleted = false;
    let clientClosed = false;
    let errorAlreadySent = false;

    clientWs.on('close', () => {
      clientClosed = true;
      try {
        liveSession?.close();
      } catch {}
    });

    try {
      liveSession = await ai.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          outputAudioTranscription: {},
          inputAudioTranscription: {},
          systemInstruction,
        },
        callbacks: {
          onopen: () => {
            setupCompleted = true;
            if (!clientClosed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ status: 'connected' }));
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (clientClosed || clientWs.readyState !== WebSocket.OPEN) return;

            const parts = message.serverContent?.modelTurn?.parts || [];
            for (const part of parts) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
            if (message.serverContent?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  outputTranscript: message.serverContent.outputTranscription.text,
                })
              );
            }
            if (message.serverContent?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  inputTranscript: message.serverContent.inputTranscription.text,
                })
              );
            }
            if (message.serverContent?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          },
          onerror: (err) => {
            const detail = extractLiveErrorMessage(err);
            console.error('Gemini Live error:', detail);
            if (!setupCompleted) return;
            if (!errorAlreadySent && clientWs.readyState === WebSocket.OPEN) {
              errorAlreadySent = true;
              const info = formatGeminiError(new Error(detail));
              clientWs.send(
                JSON.stringify({
                  error:
                    info.status === 500
                      ? 'No se pudo mantener la conexión de voz con Gemini Live.'
                      : info.message,
                })
              );
              clientWs.close();
            }
          },
          onclose: () => {
            if (!clientClosed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ status: 'closed' }));
            }
          },
        },
      });

      if (clientClosed) {
        try {
          liveSession.close();
        } catch {}
        return;
      }
    } catch (err: unknown) {
      const detail = extractLiveErrorMessage(err);
      console.error('Gemini Live connect failed:', detail);
      const info = formatGeminiError(new Error(detail));
      if (!errorAlreadySent && clientWs.readyState === WebSocket.OPEN) {
        errorAlreadySent = true;
        clientWs.send(JSON.stringify({ error: info.message }));
        clientWs.close();
      }
      return;
    }

    clientWs.on('message', (raw) => {
      if (!liveSession || clientClosed) return;
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.audio) {
          liveSession.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (msg.text) {
          liveSession.sendRealtimeInput({
            text: String(msg.text),
          });
        }
      } catch (e) {
        console.error('Error forwarding message to Live API:', e);
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Impulsa server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
