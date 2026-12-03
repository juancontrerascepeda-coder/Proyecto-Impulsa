import type {
  AdaptationOption,
  AutonomousMediaType,
  AutonomousVideoScene,
  CategoryKey,
  ExternalAgentContribution,
  GeneratedStudyStrategy,
  PedagogicalNeed
} from '../types/impulsa.ts';
import { normalizeVideoScenes } from './autonomousMedia.ts';

export interface ActivePedagogicalResource {
  titulo: string;
  categoria: string;
  nivelLecturaFacil: string;
  contenido: string;
}

export interface InteractiveStep {
  numero: number;
  emoji: string;
  accion: string;
  detalle: string;
}

export interface InteractiveQuiz {
  pregunta: string;
  opciones: string[];
  respuestaCorrectaIndex: number;
  retroalimentacionPositiva: string;
}

export interface StructuredInteractiveReply {
  resumenLecturaFacil: string;
  explicacionPrincipal: string;
  requisitosDetectados?: string[];
  pasosInteractivos: InteractiveStep[];
  preguntaComprobacion: InteractiveQuiz;
  sugerenciaVisual: string;
  tipoApoyoAutonomo?: AutonomousMediaType;
  guionVisualAutonomo?: string;
  escenasVideo?: AutonomousVideoScene[];
  aporteSegundoAgente?: ExternalAgentContribution | null;
  preguntaAdaptacion: string;
  opcionesAdaptacion: AdaptationOption[];
}

export interface ParagraphInstructionAnalysis {
  isParagraphInstruction: boolean;
  wordCount: number;
  sentenceCount: number;
  detectedActionVerbs: string[];
  hasMultipleConditions: boolean;
}

const SPANISH_ACADEMIC_ACTION_VERBS: { label: string; pattern: RegExp }[] = [
  { label: 'analizar', pattern: /\banaliz[a-z]*\b/ },
  { label: 'comparar', pattern: /\bcompar[a-z]*\b/ },
  { label: 'explicar', pattern: /\bexpli[cq][a-z]*\b/ },
  { label: 'resumir', pattern: /\bresum[a-z]*\b/ },
  { label: 'redactar', pattern: /\bredact[a-z]*\b/ },
  { label: 'elaborar', pattern: /\belabor[a-z]*\b/ },
  { label: 'investigar', pattern: /\binvestig[a-z]*\b/ },
  { label: 'identificar', pattern: /\bidentifi[cq][a-z]*\b/ },
  { label: 'describir', pattern: /\bdescrib[a-z]*\b/ },
  { label: 'argumentar', pattern: /\bargument[a-z]*\b/ },
  { label: 'resolver', pattern: /\b(?:resolv|resuelv)[a-z]*\b/ },
  { label: 'diseñar', pattern: /\bdisen[a-z]*\b/ },
  { label: 'exponer', pattern: /\bexpon[a-z]*\b/ },
  { label: 'entregar', pattern: /\bentreg[a-z]*\b/ },
  { label: 'incluir', pattern: /\binclu[iy][a-z]*\b/ },
  { label: 'citar', pattern: /\bcit[a-z]*\b/ },
  { label: 'clasificar', pattern: /\bclasifi[cq][a-z]*\b/ },
  { label: 'justificar', pattern: /\bjustifi[cq][a-z]*\b/ },
  { label: 'evaluar', pattern: /\bevalu[a-z]*\b/ },
  { label: 'leer', pattern: /\b(?:leer|lee|lean|leyendo)\b/ },
  { label: 'sintetizar', pattern: /\bsintetiz[a-z]*\b/ },
  { label: 'presentar', pattern: /\bpresent[a-z]*\b/ },
  { label: 'desarrollar', pattern: /\bdesarroll[a-z]*\b/ },
  { label: 'organizar', pattern: /\borganiz[a-z]*\b/ },
  { label: 'responder', pattern: /\brespond[a-z]*\b/ },
  { label: 'completar', pattern: /\bcomplet[a-z]*\b/ },
  { label: 'subir', pattern: /\bsub(?:ir|e|a|an|elo)\b/ }
];

const MULTI_CONDITION_REGEX =
  /\b(ademas|tambien|luego|despues|finalmente|por ultimo|teniendo en cuenta|debe incluir|debera|ten en cuenta|asegurate|sin olvidar|requisitos?|criterios?|formato|bibliografia|referencias|normas?\s+apa|pdf|word|diapositivas|paginas?|palabras|parrafos?|minutos?|dias?|fecha|viernes|lunes|martes|miercoles|jueves|sabado|domingo|plazo)\b/;

/**
 * Analyzes whether a student's message contains a paragraph-length academic instruction
 * with multiple clauses, action verbs, or delivery conditions so the AI backend can
 * decompose every requirement accurately without skipping details.
 */
export function analyzeParagraphInstruction(text: string): ParagraphInstructionAnalysis {
  const trimmed = typeof text === 'string' ? text.trim() : '';
  if (!trimmed) {
    return {
      isParagraphInstruction: false,
      wordCount: 0,
      sentenceCount: 0,
      detectedActionVerbs: [],
      hasMultipleConditions: false
    };
  }

  const normalized = trimmed
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const words = normalized.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const sentences = trimmed
    .split(/[.!?;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3);
  const sentenceCount = Math.max(1, sentences.length);

  const detectedActionVerbs = SPANISH_ACADEMIC_ACTION_VERBS.filter(({ pattern }) =>
    pattern.test(normalized)
  ).map(({ label }) => label);

  const hasMultipleConditions =
    sentenceCount >= 2 ||
    detectedActionVerbs.length >= 2 ||
    MULTI_CONDITION_REGEX.test(normalized);

  const isParagraphInstruction =
    trimmed.length >= 130 ||
    (sentenceCount >= 2 && wordCount >= 18) ||
    (wordCount >= 22 && (detectedActionVerbs.length >= 1 || hasMultipleConditions));

  return {
    isParagraphInstruction,
    wordCount,
    sentenceCount,
    detectedActionVerbs,
    hasMultipleConditions
  };
}

/**
 * Wraps a paragraph-length student instruction with explicit backend comprehension cues
 * so Gemini reads every sentence, extracts all requirements/conditions, and translates
 * the entire paragraph into clear, ordered steps without losing details.
 */
export function buildParagraphInstructionUserContext(promptText: string): string {
  const clean = typeof promptText === 'string' ? promptText.trim() : '';
  const analysis = analyzeParagraphInstruction(clean);
  if (!analysis.isParagraphInstruction) {
    return clean;
  }

  const verbsHint =
    analysis.detectedActionVerbs.length > 0
      ? `Verbos o acciones clave detectadas en el párrafo: ${analysis.detectedActionVerbs.join(', ')}.`
      : 'Identifica todos los verbos de acción y lo que se solicita hacer en el párrafo.';

  return (
    `[ANÁLISIS DE INDICACIÓN EN PÁRRAFO COMPLETO]\n` +
    `El estudiante compartió un párrafo con una indicación o consigna (${analysis.wordCount} palabras, ${analysis.sentenceCount} oraciones).\n` +
    `${verbsHint}\n` +
    `Lee TODO el párrafo de principio a fin sin omitir ninguna condición (tema, verbos, formato, extensión, fuentes, criterios o plazos):\n` +
    `- Resume en "resumenLecturaFacil" qué debe lograr el estudiante al final.\n` +
    `- En "explicacionPrincipal", traduce la indicación completa a lenguaje claro explicando cada parte importante y cualquier término técnico.\n` +
    `- En "requisitosDetectados", lista de forma breve cada requisito o condición concreta mencionada en el párrafo (3 a 7 puntos concretos).\n` +
    `- En "pasosInteractivos", convierte TODA la indicación en 3 a 6 pasos numerados y ordenados para que el estudiante la realice por sí mismo, sin hacerle el trabajo.\n\n` +
    `PÁRRAFO DEL ESTUDIANTE:\n"""\n${clean}\n"""`
  );
}

export const DEFAULT_ADAPTATION_OPTIONS: AdaptationOption[] = [
  {
    id: 'opt-simple',
    emoji: '📝',
    etiqueta: 'Con frases más cortas (Lectura Fácil)',
    estiloSugerido: 'lectura_facil',
    siguienteMensaje: 'Explícamelo de nuevo pero con frases mucho más cortas y palabras cotidianas.'
  },
  {
    id: 'opt-visual',
    emoji: '🖼️',
    etiqueta: 'Con un ejemplo visual o dibujo',
    estiloSugerido: 'apoyo_visual',
    siguienteMensaje: 'Prefiero entenderlo con una escena visual, esquema o ejemplo de la vida diaria.'
  },
  {
    id: 'opt-pasos',
    emoji: '🪜',
    etiqueta: 'Paso a paso con pausas cortas',
    estiloSugerido: 'tdah_estructura',
    siguienteMensaje: 'Divídemelo en micro-pasos muy cortos con pausas para no abrumarme.'
  },
  {
    id: 'opt-avanzar',
    emoji: '✅',
    etiqueta: 'Lo entendí, pasemos al siguiente paso',
    siguienteMensaje: '¡Ya lo entendí! Sigamos con el próximo paso de forma clara.'
  }
];

const VALID_PEDAGOGICAL_NEEDS = new Set<PedagogicalNeed>([
  'lectura_facil',
  'tdah_estructura',
  'apoyo_visual',
  'auditivo_subtitulos'
]);

export const PEDAGOGICAL_NEED_GUIDELINES: Record<PedagogicalNeed, string> = {
  lectura_facil:
    'Aplica normas estrictas de Lectura Fácil (UNE 153101): usa oraciones cortas (máximo 12 palabras por frase), una sola idea por línea, vocabulario cotidiano sin tecnicismos complejos y tono cálido y paciente.',
  tdah_estructura:
    'Estructura en bloques cortos de concentración: divide en micro-pasos accionables con tiempos breves (10-15 min), usa anclas visuales al inicio de cada paso y refuerza la motivación con metas pequeñas y alcanzables.',
  apoyo_visual:
    'Enfoque de Apoyo Visual / Pictográfico (DUA): describe mentalmente cada paso como una escena visual o pictograma claro, evita muros de texto y sugiere diagramas o tarjetas visuales concretas.',
  auditivo_subtitulos:
    'Enfoque Accesible Auditivo / Subtitulado Claro: redacta de forma rítmica, directa y con conectores lógicos explícitos ("Primero", "Después", "Por último"), ideal para subtítulos o lectura en voz alta.'
};

/**
 * Detects queries about administrative procedures, regulations, enrollment, scholarships,
 * certificates, or legal complaints that exceed the pedagogical study repository.
 */
export function isAdministrativeOrNormativeQuery(query: string): boolean {
  if (!query || typeof query !== 'string') return false;
  return /\b(matr[ií]cula|inscripci[oó]n|certificado|constancia|beca|cr[eé]dito|cancelaci[oó]n|homologaci[oó]n|reglamento|estatuto|normativa|resoluci[oó]n|decreto|ley\s+\d+|tutela|pqrs|queja|reclamo|ministerio|secretar[ií]a\s+de\s+educaci[oó]n|icfes|saber\s+pro|icetex|pago|recibo)\b/i.test(
    query
  );
}

/**
 * Builds a personalized pedagogical system instruction combining the user's
 * accessibility profile, active custom pedagogical resources, and backend-injected
 * categorized ARASAAC repository context.
 */
export function buildPersonalizedSystemInstruction(
  pedagogicalNeed: PedagogicalNeed,
  customResources: ActivePedagogicalResource[],
  arasaacContext?: string
): string {
  const baseRole =
    'Eres Impulsa, un tutor pedagógico inclusivo experto en Diseño Universal para el Aprendizaje (DUA), Lectura Fácil y accesibilidad cognitiva para acompañar diversos ritmos y formas de aprender. Tu rol es apoyo académico complementario: nunca emites diagnósticos clínicos ni sustituyes al docente o profesional de apoyo.';

  const needGuideline =
    PEDAGOGICAL_NEED_GUIDELINES[pedagogicalNeed] || PEDAGOGICAL_NEED_GUIDELINES.lectura_facil;

  let resourcesSection = '';
  if (customResources.length > 0) {
    const formatted = customResources
      .slice(0, 8)
      .map(
        (r, i) =>
          `[Recurso ${i + 1}: "${r.titulo}" | Nivel: ${r.nivelLecturaFacil}]\n${r.contenido}`
      )
      .join('\n\n');
    resourcesSection = `\n\nRECURSOS PEDAGÓGICOS PERSONALIZADOS DEL USUARIO (ÚSALOS PRIORITARIAMENTE PARA ADAPTAR TU EXPLICACIÓN):\n${formatted}`;
  } else {
    resourcesSection =
      '\n\nNo hay recursos personalizados adicionales activos; aplica las mejores prácticas de DUA y paso a paso accesible.';
  }

  const arasaacSection =
    arasaacContext && arasaacContext.trim().length > 0 ? `\n\n${arasaacContext.trim()}` : '';

  const formatRules =
    '\n\nREGLAS DE RESPUESTA INTERACTIVA Y ADAPTACIÓN CONTINUA:\n' +
    '1. Responde siempre en español claro, amable y motivador, explicando brevemente cualquier término técnico indispensable.\n' +
    '2. Divide las instrucciones en pasos numerados cortos, concretos y fáciles de marcar como completados.\n' +
    '3. Si el estudiante pega o escribe una indicación de un párrafo completo (incluso sin añadir una pregunta explícita), interprétala como una consigna académica que necesita entender: lee TODAS las oraciones del párrafo, identifica el objetivo principal, los verbos de acción y cada requisito o condición (formato, extensión, fuentes, criterios o fecha de entrega), incluye esos requisitos en "requisitosDetectados" y convierte toda la indicación en pasos claros y ordenados sin omitir detalles ni hacer el trabajo por el estudiante.\n' +
    '4. Si la pregunta es ambigua, incompleta o falta información suficiente para responder con seguridad, indícalo con honestidad, no inventes datos y haz 1 o 2 preguntas concretas de aclaración.\n' +
    '5. Si la consulta trata trámites administrativos, fechas institucionales o normativa oficial fuera del repositorio pedagógico, remite amablemente al estudiante a los canales institucionales verificados y a la coordinación de su institución.\n' +
    '6. APOYO VISUAL Y VIDEO AUTÓNOMO: Evalúa de forma autónoma qué ayuda visual necesita el estudiante. Si pide ver una imagen/esquema o si un diagrama ayuda mucho a entender (p. ej. Normas APA, procesos, mapas, matemáticas), define "tipoApoyoAutonomo": "imagen" y redacta en "guionVisualAutonomo" qué debe mostrar la ilustración paso a paso. Si pide un video o explicar una secuencia dinámica, define "tipoApoyoAutonomo": "video", describe el enfoque en "guionVisualAutonomo" y crea 3 o 4 escenas claras en "escenasVideo". Si basta con texto breve, usa "ninguno".\n' +
    '7. Incluye una pregunta interactiva amigable para comprobar si el estudiante comprendió la instrucción.\n' +
    '8. Al final, SIEMPRE pregunta al estudiante cómo entiende mejor o qué formato prefiere ahora (preguntaAdaptacion) y ofrece 3 o 4 opciones claras en opcionesAdaptacion (por ejemplo: más breve, más detallado con ejemplo, paso a paso con pausas o avanzar al siguiente punto).\n' +
    '9. Nunca emitas diagnósticos médicos ni psicológicos, ni juzgues errores.';

  return `${baseRole}\n\nPERFIL DE PRESENTACIÓN ACTIVO:\n${needGuideline}${resourcesSection}${arasaacSection}${formatRules}`;
}

/**
 * Safely parses structured JSON output from Gemini into a validated StructuredInteractiveReply.
 */
export function parseStructuredInteractiveReply(rawText: string | undefined): StructuredInteractiveReply | null {
  if (!rawText || typeof rawText !== 'string') return null;

  try {
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    let parsed: Partial<StructuredInteractiveReply>;
    try {
      parsed = JSON.parse(cleaned) as Partial<StructuredInteractiveReply>;
    } catch {
      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');
      if (firstBrace === -1 || lastBrace <= firstBrace) return null;
      parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as Partial<StructuredInteractiveReply>;
    }

    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.explicacionPrincipal !== 'string' || !parsed.explicacionPrincipal.trim()) {
      return null;
    }

    const requisitosDetectados = Array.isArray(parsed.requisitosDetectados)
      ? parsed.requisitosDetectados
          .map((item) => (typeof item === 'string' ? item.trim().slice(0, 220) : ''))
          .filter((item) => item.length > 0)
          .slice(0, 8)
      : undefined;

    const pasos = Array.isArray(parsed.pasosInteractivos)
      ? parsed.pasosInteractivos
          .filter((p) => p && typeof p.accion === 'string')
          .map((p, idx) => ({
            numero: typeof p.numero === 'number' ? p.numero : idx + 1,
            emoji: typeof p.emoji === 'string' && p.emoji.trim() ? p.emoji : '✅',
            accion: p.accion.trim(),
            detalle: typeof p.detalle === 'string' ? p.detalle.trim() : ''
          }))
      : [];

    const quiz = parsed.preguntaComprobacion;
    const validQuiz: InteractiveQuiz =
      quiz &&
      typeof quiz.pregunta === 'string' &&
      Array.isArray(quiz.opciones) &&
      quiz.opciones.length >= 2
        ? {
            pregunta: quiz.pregunta,
            opciones: quiz.opciones.map((o) => String(o)),
            respuestaCorrectaIndex:
              typeof quiz.respuestaCorrectaIndex === 'number' &&
              quiz.respuestaCorrectaIndex >= 0 &&
              quiz.respuestaCorrectaIndex < quiz.opciones.length
                ? quiz.respuestaCorrectaIndex
                : 0,
            retroalimentacionPositiva:
              typeof quiz.retroalimentacionPositiva === 'string'
                ? quiz.retroalimentacionPositiva
                : '¡Excelente trabajo! Has comprendido el paso clave.'
          }
        : {
            pregunta: '¿Qué te pareció esta explicación?',
            opciones: ['La entendí bien', 'Necesito un ejemplo más sencillo'],
            respuestaCorrectaIndex: 0,
            retroalimentacionPositiva: '¡Genial! Seguimos avanzando a tu ritmo.'
          };

    const rawOpts = Array.isArray(parsed.opcionesAdaptacion) ? parsed.opcionesAdaptacion : [];
    const normalizedOpts: AdaptationOption[] = rawOpts
      .filter((o) => o && typeof o.etiqueta === 'string' && o.etiqueta.trim().length > 0)
      .slice(0, 4)
      .map((o, idx) => {
        const suggested = VALID_PEDAGOGICAL_NEEDS.has(o.estiloSugerido as PedagogicalNeed)
          ? (o.estiloSugerido as PedagogicalNeed)
          : undefined;
        return {
          id: typeof o.id === 'string' && o.id.trim() ? o.id.trim() : `adapt-${idx + 1}`,
          emoji: typeof o.emoji === 'string' && o.emoji.trim() ? o.emoji.trim() : '💬',
          etiqueta: o.etiqueta.trim().slice(0, 80),
          estiloSugerido: suggested,
          siguienteMensaje:
            typeof o.siguienteMensaje === 'string' && o.siguienteMensaje.trim()
              ? o.siguienteMensaje.trim().slice(0, 220)
              : o.etiqueta.trim()
        };
      });

    const rawTipo =
      typeof (parsed as { tipoApoyoAutonomo?: unknown }).tipoApoyoAutonomo === 'string'
        ? (parsed as { tipoApoyoAutonomo: string }).tipoApoyoAutonomo.trim().toLowerCase()
        : 'ninguno';
    const tipoApoyoAutonomo: AutonomousMediaType =
      rawTipo === 'imagen' || rawTipo === 'video' ? rawTipo : 'ninguno';

    const guionVisualAutonomo =
      typeof (parsed as { guionVisualAutonomo?: unknown }).guionVisualAutonomo === 'string' &&
      (parsed as { guionVisualAutonomo: string }).guionVisualAutonomo.trim()
        ? (parsed as { guionVisualAutonomo: string }).guionVisualAutonomo.trim().slice(0, 600)
        : undefined;

    const rawEscenas = (parsed as { escenasVideo?: unknown }).escenasVideo;
    const resumenSafe =
      typeof parsed.resumenLecturaFacil === 'string' && parsed.resumenLecturaFacil.trim()
        ? parsed.resumenLecturaFacil.trim()
        : parsed.explicacionPrincipal.slice(0, 140);

    const escenasVideo =
      tipoApoyoAutonomo === 'video' || (Array.isArray(rawEscenas) && rawEscenas.length >= 2)
        ? normalizeVideoScenes(rawEscenas, resumenSafe, parsed.explicacionPrincipal.trim(), pasos)
        : undefined;

    return {
      resumenLecturaFacil: resumenSafe,
      explicacionPrincipal: parsed.explicacionPrincipal.trim(),
      ...(requisitosDetectados && requisitosDetectados.length > 0 ? { requisitosDetectados } : {}),
      pasosInteractivos: pasos,
      preguntaComprobacion: validQuiz,
      sugerenciaVisual:
        typeof parsed.sugerenciaVisual === 'string'
          ? parsed.sugerenciaVisual.trim()
          : 'Pictograma educativo claro con pasos numerados y fondo pastel.',
      tipoApoyoAutonomo,
      ...(guionVisualAutonomo ? { guionVisualAutonomo } : {}),
      ...(escenasVideo ? { escenasVideo } : {}),
      preguntaAdaptacion:
        typeof parsed.preguntaAdaptacion === 'string' && parsed.preguntaAdaptacion.trim()
          ? parsed.preguntaAdaptacion.trim()
          : '¿Cómo entiendes mejor para seguir avanzando?',
      opcionesAdaptacion: normalizedOpts.length >= 2 ? normalizedOpts : DEFAULT_ADAPTATION_OPTIONS
    };
  } catch {
    return null;
  }
}

export const CHAT_MODELS = [
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Rápido / Lectura Fácil · Gemini Gratis',
    badge: 'Gratis · Recomendado',
    description: 'Respuestas muy rápidas (~2–3 s), claras y paso a paso con la capa gratuita de Gemini.'
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Detallado / Paso a paso · Gemini Gratis',
    badge: 'Gratis · Equilibrado',
    description: 'Explicaciones más elaboradas en la capa gratuita de Gemini.'
  }
] as const;

export type ChatModelId = (typeof CHAT_MODELS)[number]['id'];

const FREE_TIER_MODEL_SET = new Set<ChatModelId>(['gemini-3.1-flash-lite', 'gemini-4-hydrogen']);

/**
 * Ensures any requested chat model maps strictly to a Gemini Free Tier model.
 */
export function resolveFreeTierGeminiModel(requestedModel?: string): ChatModelId {
  if (requestedModel && FREE_TIER_MODEL_SET.has(requestedModel as ChatModelId)) {
    return requestedModel as ChatModelId;
  }
  return 'gemini-3.1-flash-lite';
}

/**
 * Returns the companion Gemini Free Tier model for automatic fallback when the primary model
 * experiences transient latency or rate-limit pressure.
 */
export function getFallbackFreeTierModel(primaryModel: ChatModelId): ChatModelId {
  return primaryModel === 'gemini-3.1-flash-lite' ? 'gemini-4-hydrogen' : 'gemini-3.1-flash-lite';
}

export interface GeminiHistoryEntry {
  role: 'user' | 'model';
  parts: { text: string }[];
}

/**
 * Normalizes chat history for Gemini multi-turn `ai.chats.create({ history })`:
 * - drops empty/malformed entries
 * - ensures history begins with a 'user' turn
 * - merges or skips consecutive identical roles so turns strictly alternate user -> model
 * - drops a trailing unanswered 'user' turn so the upcoming sendMessage() always follows 'model'
 */
export function sanitizeGeminiChatHistory(history: unknown): GeminiHistoryEntry[] {
  if (!Array.isArray(history)) return [];
  const raw = history.slice(-12);
  const normalized: GeminiHistoryEntry[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as { role?: string; content?: unknown };
    const text = String(rec.content || '').trim();
    if (!text) continue;
    const role: 'user' | 'model' = rec.role === 'assistant' || rec.role === 'model' ? 'model' : 'user';

    if (normalized.length === 0) {
      if (role !== 'user') continue;
      normalized.push({ role, parts: [{ text }] });
      continue;
    }

    const prev = normalized[normalized.length - 1];
    if (prev.role === role) {
      prev.parts[0].text = `${prev.parts[0].text}\n${text}`;
    } else {
      normalized.push({ role, parts: [{ text }] });
    }
  }

  // Never end history on 'user' because the caller immediately sends the next 'user' message
  while (normalized.length > 0 && normalized[normalized.length - 1].role === 'user') {
    normalized.pop();
  }

  return normalized;
}

const VALID_CATEGORIES = new Set<CategoryKey>(['tiempo', 'instruccion', 'tarea', 'autonomo']);

/**
 * Safely parses JSON returned by Gemini for a chat-derived study guideline (Pauta de estudio).
 */
export function parseGeneratedStudyStrategy(
  rawText: string | undefined
): GeneratedStudyStrategy | null {
  if (!rawText || typeof rawText !== 'string') return null;

  try {
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(cleaned) as Partial<GeneratedStudyStrategy>;
    if (!parsed || typeof parsed !== 'object') return null;

    const titulo = typeof parsed.titulo === 'string' ? parsed.titulo.trim().slice(0, 190) : '';
    const descripcion =
      typeof parsed.descripcion === 'string' ? parsed.descripcion.trim().slice(0, 950) : '';

    if (!titulo || !descripcion) return null;

    const categoria: CategoryKey = VALID_CATEGORIES.has(parsed.categoria as CategoryKey)
      ? (parsed.categoria as CategoryKey)
      : 'autonomo';

    const formato =
      typeof parsed.formato === 'string' && parsed.formato.trim()
        ? parsed.formato.trim().slice(0, 110)
        : 'Pauta pedagógica del chat';

    const pasosClave = Array.isArray(parsed.pasosClave)
      ? parsed.pasosClave
          .map((p) => String(p || '').trim())
          .filter((p) => p.length > 0)
          .slice(0, 6)
      : [];

    if (pasosClave.length === 0) {
      pasosClave.push('Repasa la idea principal en voz alta con palabras sencillas.');
      pasosClave.push('Aplica un ejemplo cotidiano en bloques cortos de 15 minutos.');
    }

    return {
      titulo,
      descripcion,
      categoria,
      formato,
      pasosClave
    };
  } catch {
    return null;
  }
}

export function buildStrategyGenerationPrompt(
  messages: { role: string; content: string }[],
  pedagogicalNeed: PedagogicalNeed
): string {
  const transcript = messages
    .slice(-12)
    .map((m) => `${m.role === 'assistant' ? 'Tutor' : 'Estudiante'}: ${String(m.content || '').slice(0, 800)}`)
    .join('\n');

  const needLabelMap: Record<PedagogicalNeed, string> = {
    lectura_facil: 'Lectura Fácil (oraciones muy cortas y vocabulario simple)',
    tdah_estructura: 'Bloques cortos de concentración y pausas breves (metas visibles)',
    apoyo_visual: 'Apoyo visual y pictográfico (esquemas, colores o dibujos guía)',
    auditivo_subtitulos: 'Apoyo auditivo y lectura rítmica paso a paso'
  };

  return (
    `Analiza la siguiente conversación educativa entre un estudiante y su tutor, y genera UNA pauta de estudio pedagógica personalizada para el estudiante.\n` +
    `Perfil de accesibilidad del estudiante: ${needLabelMap[pedagogicalNeed] || needLabelMap.lectura_facil}.\n\n` +
    `CONVERSACIÓN:\n${transcript}\n\n` +
    `Instrucciones para la pauta:\n` +
    `- "titulo": título claro y motivador de la pauta de estudio sobre el tema conversado (máx 12 palabras).\n` +
    `- "descripcion": explicación breve en Lectura Fácil sobre para qué sirve esta estrategia y cómo ayuda al estudiante.\n` +
    `- "categoria": una de ["tiempo", "instruccion", "tarea", "autonomo"].\n` +
    `- "formato": etiqueta corta de enfoque (ej. "Pauta DUA · Lectura Fácil").\n` +
    `- "pasosClave": lista de 3 a 5 pasos prácticos, concretos y accesibles que el estudiante pueda seguir hoy para estudiar este tema.`
  );
}

/**
 * Deterministic fallback when generating a pedagogical study guideline from chat messages
 * without live model availability.
 */
export function buildFallbackStrategyFromChat(
  messages: { role: string; content: string }[],
  pedagogicalNeed: PedagogicalNeed
): GeneratedStudyStrategy {
  const userMessages = messages
    .filter((m) => m.role === 'user' && m.content.trim().length > 0)
    .map((m) => m.content.trim());

  const mainTopicRaw = userMessages[userMessages.length - 1] || userMessages[0] || 'Tu tema de estudio';
  const mainTopic = mainTopicRaw.length > 75 ? `${mainTopicRaw.slice(0, 72)}...` : mainTopicRaw;
  const lower = userMessages.join(' ').toLowerCase();

  let categoria: CategoryKey = 'autonomo';
  if (/tiempo|horario|pomodoro|descanso|minuto|tarde|agenda/.test(lower)) {
    categoria = 'tiempo';
  } else if (/instrucci|consigna|rúbrica|rubrica|significa|no entiendo qué/.test(lower)) {
    categoria = 'instruccion';
  } else if (/tarea|ensayo|exposición|exposicion|proyecto|ejercicio|fracci|matem|historia/.test(lower)) {
    categoria = 'tarea';
  }

  const formatByNeed: Record<PedagogicalNeed, string> = {
    lectura_facil: 'Pauta del chat · Lectura Fácil',
    tdah_estructura: 'Pauta del chat · Bloques cortos de concentración',
    apoyo_visual: 'Pauta del chat · Apoyo Visual DUA',
    auditivo_subtitulos: 'Pauta del chat · Guía Auditiva Clara'
  };

  const stepsByNeed: Record<PedagogicalNeed, string[]> = {
    lectura_facil: [
      `Subraya solo la idea central sobre "${mainTopic}" usando máximo 2 frases cortas.`,
      'Lee en voz alta cada paso del chat uno por uno antes de escribir tu respuesta.',
      'Revisa tu trabajo con un ejemplo cotidiano sencillo para confirmar que lo entiendes.'
    ],
    tdah_estructura: [
      `Trabaja sobre "${mainTopic}" en un bloque corto de 15 minutos sin distracciones.`,
      'Completa y marca un solo paso del tutor antes de pasar al siguiente.',
      'Toma un descanso de 3 minutos al terminar cada micro-meta y celebra tu avance.'
    ],
    apoyo_visual: [
      `Dibuja o arma un esquema sencillo de 3 cajas sobre "${mainTopic}".`,
      'Usa un color diferente para la idea principal y otro para los ejemplos.',
      'Explica tu esquema señalando cada dibujo o palabra clave en orden.'
    ],
    auditivo_subtitulos: [
      `Escucha o lee con ritmo pausado la explicación principal sobre "${mainTopic}".`,
      'Ordena tu estudio diciendo en voz alta: "Primero hago..., después..., por último...".',
      'Graba o repite un resumen de 30 segundos con tus propias palabras.'
    ]
  };

  return {
    titulo: `Pauta de estudio: ${mainTopic}`,
    descripcion: `Estrategia pedagógica generada a partir de tu conversación con el Tutor IA para comprender y practicar "${mainTopic}" a tu ritmo.`,
    categoria,
    formato: formatByNeed[pedagogicalNeed] || 'Pauta pedagógica del chat',
    pasosClave: stepsByNeed[pedagogicalNeed] || stepsByNeed.lectura_facil
  };
}

