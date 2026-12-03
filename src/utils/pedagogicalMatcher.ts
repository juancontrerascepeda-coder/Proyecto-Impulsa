import type {
  CategoryKey,
  ComparativeTableData,
  DetailLevel,
  EducationalResource,
  ModalityKey,
  PedagogicalResponse,
  PsychosocialGuideData,
  ResourceContentType,
  ResourceImageAsset
} from '../types/impulsa.ts';
import { BASE_CONOCIMIENTO } from '../data/knowledgeBase.ts';

/**
 * Classifies a user query into one of the 4 pedagogical pillars:
 * - 'tiempo': Time management, routines, breaks, focus blocks.
 * - 'instruccion': Understanding prompts, rubrics, verbs, teacher directions.
 * - 'tarea': Planning, scaffolding and dividing long assignments.
 * - 'autonomo': Self-regulated learning strategies, visual/audio study techniques.
 */
export function classifyQuestionIntent(query: string): CategoryKey {
  if (!query || typeof query !== 'string') {
    return 'tarea';
  }

  const normalized = query.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const timeKeywords = ['tiempo', 'horario', 'hora', 'cronograma', 'calendario', 'organizar', 'pomodoro', 'bloque', 'concentr', 'distracc', 'descanso', 'reloj', 'cansad', 'agobi'];
  const instructionKeywords = ['instrucci', 'indicaci', 'consigna', 'parrafo', 'entiendo', 'pide', 'verbo', 'rubrica', 'criterio', 'profesor', 'docente', 'pregunta', 'enunciado', 'explicar', 'comparar', 'resumir', 'analiz', 'redact', 'elabor'];
  const autonomousKeywords = ['autonom', 'estudiar', 'aprender', 'memoria', 'acordar', 'repasar', 'mapa', 'feynman', 'nota de voz', 'por mi cuenta', 'solo', 'dibujo', 'visual', 'auditivo'];

  // Score match count
  const timeScore = timeKeywords.filter(k => normalized.includes(k)).length;
  const instScore = instructionKeywords.filter(k => normalized.includes(k)).length;
  const autoScore = autonomousKeywords.filter(k => normalized.includes(k)).length;

  if (timeScore > instScore && timeScore > autoScore) return 'tiempo';
  if (instScore > timeScore && instScore > autoScore) return 'instruccion';
  if (autoScore > timeScore && autoScore > instScore) return 'autonomo';

  // Default fallback is task scaffolding
  return 'tarea';
}

/**
 * Retrieves the pedagogical response for a category, optionally tailoring the title with the student's question.
 */
export function getPedagogicalResponse(category: CategoryKey, customQuery?: string): PedagogicalResponse {
  const base = BASE_CONOCIMIENTO[category] || BASE_CONOCIMIENTO.tarea;
  
  if (!customQuery || customQuery.trim().length === 0) {
    return { ...base };
  }

  const cleanQuery = customQuery.trim();
  const displayTitle = cleanQuery.length > 60 
    ? `Guía: ${cleanQuery.slice(0, 57)}...`
    : `Guía: «${cleanQuery}»`;

  return {
    ...base,
    titulo: displayTitle
  };
}

/**
 * Filters the educational repository by category, format/modality, content type and text search.
 */
export function filterEducationalResources(
  resources: EducationalResource[],
  filters: {
    categoria?: CategoryKey | 'todos';
    modalidad?: ModalityKey | 'todos';
    contentType?: ResourceContentType | 'todos';
    query?: string;
  }
): EducationalResource[] {
  return resources.filter(res => {
    // Category match
    if (filters.categoria && filters.categoria !== 'todos' && res.categoria !== filters.categoria) {
      return false;
    }

    // Modality match
    if (filters.modalidad && filters.modalidad !== 'todos' && res.modalidad !== filters.modalidad) {
      return false;
    }

    // Content type match
    if (filters.contentType && filters.contentType !== 'todos') {
      const effectiveType = res.contentType || 'general';
      if (effectiveType !== filters.contentType) {
        return false;
      }
    }

    // Text search in title, source, description
    if (filters.query && filters.query.trim().length > 0) {
      const q = filters.query.toLowerCase().trim();
      const inTitle = res.titulo.toLowerCase().includes(q);
      const inDesc = res.descripcion.toLowerCase().includes(q);
      const inSource = res.fuente.toLowerCase().includes(q);
      if (!inTitle && !inDesc && !inSource) {
        return false;
      }
    }

    return true;
  });
}

function sanitizeComparativeTable(raw: unknown): ComparativeTableData | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.titulo !== 'string' || !Array.isArray(obj.columnas) || !Array.isArray(obj.filas)) {
    return undefined;
  }
  const columnas = obj.columnas
    .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
    .map((c) => c.trim().slice(0, 80))
    .slice(0, 5);
  if (columnas.length < 2) return undefined;

  const filas = obj.filas
    .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
    .map((r) => {
      const baseRow = {
        criterio: String(r.criterio || '').trim().slice(0, 160),
        valorA: String(r.valorA || '').trim().slice(0, 300),
        valorB: String(r.valorB || '').trim().slice(0, 300)
      };
      const pista = typeof r.pista === 'string' && r.pista.trim() ? r.pista.trim().slice(0, 250) : undefined;
      return pista ? { ...baseRow, pista } : baseRow;
    })
    .filter((r) => r.criterio.length > 0)
    .slice(0, 10);

  const result: ComparativeTableData = {
    titulo: obj.titulo.trim().slice(0, 200) || 'Cuadro comparativo interactivo',
    columnas,
    filas
  };
  if (typeof obj.instruccion === 'string' && obj.instruccion.trim()) {
    result.instruccion = obj.instruccion.trim().slice(0, 500);
  }
  return result;
}

function sanitizeImageAsset(raw: unknown): ResourceImageAsset | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.url !== 'string' || obj.url.trim().length < 5) return undefined;
  if (typeof obj.altText !== 'string' || obj.altText.trim().length < 5) return undefined;
  const asset: ResourceImageAsset = {
    url: obj.url.trim().slice(0, 350000),
    altText: obj.altText.trim().slice(0, 400)
  };
  if (typeof obj.caption === 'string' && obj.caption.trim()) {
    asset.caption = obj.caption.trim().slice(0, 300);
  }
  return asset;
}

function sanitizePsychosocialGuide(raw: unknown): PsychosocialGuideData | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.climaCalma !== 'string' ||
    typeof obj.metaAprendizaje !== 'string' ||
    !Array.isArray(obj.bloquesSimples) ||
    typeof obj.pausaEmocional !== 'string' ||
    typeof obj.refuerzoPositivo !== 'string'
  ) {
    return undefined;
  }
  const bloquesSimples = obj.bloquesSimples
    .filter((b): b is string => typeof b === 'string' && b.trim().length > 0)
    .map((b) => b.trim().slice(0, 450))
    .slice(0, 8);
  if (bloquesSimples.length === 0) return undefined;

  return {
    climaCalma: obj.climaCalma.trim().slice(0, 500),
    metaAprendizaje: obj.metaAprendizaje.trim().slice(0, 400),
    bloquesSimples,
    pausaEmocional: obj.pausaEmocional.trim().slice(0, 500),
    refuerzoPositivo: obj.refuerzoPositivo.trim().slice(0, 400)
  };
}

/**
 * Validates whether a raw JSON object matches the required EducationalResource schema.
 */
export function validateRepositoryItemJson(raw: unknown): { valid: boolean; error?: string; data?: EducationalResource } {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'El contenido debe ser un objeto JSON válido.' };
  }

  const obj = raw as Record<string, unknown>;

  if (typeof obj.titulo !== 'string' || obj.titulo.trim().length < 3) {
    return { valid: false, error: 'El campo "titulo" es obligatorio y debe tener al menos 3 caracteres.' };
  }

  const validCategories: CategoryKey[] = ['tiempo', 'instruccion', 'tarea', 'autonomo'];
  if (!obj.categoria || !validCategories.includes(obj.categoria as CategoryKey)) {
    return { valid: false, error: 'El campo "categoria" debe ser uno de: tiempo, instruccion, tarea, autonomo.' };
  }

  const validModalities: ModalityKey[] = ['texto', 'imagen', 'audio', 'video'];
  if (!obj.modalidad || !validModalities.includes(obj.modalidad as ModalityKey)) {
    return { valid: false, error: 'El campo "modalidad" debe ser uno de: texto, imagen, audio, video.' };
  }

  if (typeof obj.descripcion !== 'string' || obj.descripcion.trim().length < 5) {
    return { valid: false, error: 'El campo "descripcion" es obligatorio y debe ser claro.' };
  }

  const defaultIcons: Record<ModalityKey, string> = {
    texto: '📄',
    imagen: '🖼️',
    audio: '🔊',
    video: '🎬'
  };

  const validContentTypes: ResourceContentType[] = [
    'general',
    'tutorial_comparativo',
    'imagen_educativa',
    'texto_psicosocial'
  ];
  const contentType: ResourceContentType =
    typeof obj.contentType === 'string' && validContentTypes.includes(obj.contentType as ResourceContentType)
      ? (obj.contentType as ResourceContentType)
      : 'general';

  const tutorialSteps = Array.isArray(obj.tutorialSteps)
    ? obj.tutorialSteps
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim().slice(0, 300))
        .slice(0, 12)
    : undefined;

  const validatedResource: EducationalResource = {
    id:
      typeof obj.id === 'string' && obj.id.trim().length > 0
        ? obj.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120)
        : `repo-admin-${Date.now()}`,
    titulo: obj.titulo.trim().slice(0, 200),
    categoria: obj.categoria as CategoryKey,
    modalidad: obj.modalidad as ModalityKey,
    contentType,
    icono: typeof obj.icono === 'string' && obj.icono.trim().length > 0 ? obj.icono.trim().slice(0, 16) : defaultIcons[obj.modalidad as ModalityKey],
    fuente: typeof obj.fuente === 'string' && obj.fuente.trim().length > 0 ? obj.fuente.trim().slice(0, 140) : 'Repositorio Institucional',
    descripcion: obj.descripcion.trim().slice(0, 1200),
    ideaPrincipal: typeof obj.ideaPrincipal === 'string' && obj.ideaPrincipal.trim() ? obj.ideaPrincipal.trim().slice(0, 500) : undefined,
    lmsCompatibility: Array.isArray(obj.lmsCompatibility)
      ? (obj.lmsCompatibility.slice(0, 4) as ('Moodle' | 'Google Classroom' | 'Canvas')[])
      : ['Moodle', 'Google Classroom'],
    validadorDocente: typeof obj.validadorDocente === 'string' && obj.validadorDocente.trim() ? obj.validadorDocente.trim().slice(0, 140) : 'Administración Impulsa',
    tutorialSteps: tutorialSteps && tutorialSteps.length > 0 ? tutorialSteps : undefined,
    comparativeTable: sanitizeComparativeTable(obj.comparativeTable),
    imageAsset: sanitizeImageAsset(obj.imageAsset),
    psychosocialGuide: sanitizePsychosocialGuide(obj.psychosocialGuide)
  };

  return { valid: true, data: validatedResource };
}

/**
 * Sanitizes an EducationalResource into the exact allowlisted Firestore schema shape
 * defined in firebase-blueprint.json and enforced by firestore.rules.
 */
export function buildFirestoreResourcePayload(
  resource: EducationalResource,
  adminUid: string,
  adminEmail: string
): Record<string, unknown> {
  const safeId = resource.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `res_${Date.now()}`;
  const payload: Record<string, unknown> = {
    id: safeId,
    categoria: resource.categoria,
    modalidad: resource.modalidad,
    contentType: resource.contentType || 'general',
    icono: (resource.icono || '📄').slice(0, 16),
    titulo: resource.titulo.trim().slice(0, 200),
    fuente: (resource.fuente || 'Administración Impulsa').trim().slice(0, 140),
    descripcion: resource.descripcion.trim().slice(0, 1200),
    isPublished: resource.isPublished !== false,
    createdByUid: adminUid.slice(0, 128),
    createdByEmail: adminEmail.slice(0, 256)
  };

  if (resource.ideaPrincipal?.trim()) {
    payload.ideaPrincipal = resource.ideaPrincipal.trim().slice(0, 500);
  }
  if (resource.validadorDocente?.trim()) {
    payload.validadorDocente = resource.validadorDocente.trim().slice(0, 140);
  }
  if (resource.lmsCompatibility && resource.lmsCompatibility.length > 0) {
    payload.lmsCompatibility = resource.lmsCompatibility.slice(0, 4);
  }
  if (resource.tutorialSteps && resource.tutorialSteps.length > 0) {
    payload.tutorialSteps = resource.tutorialSteps
      .map((s) => s.trim().slice(0, 300))
      .filter(Boolean)
      .slice(0, 12);
  }
  const cleanTable = sanitizeComparativeTable(resource.comparativeTable);
  if (cleanTable) {
    payload.comparativeTable = cleanTable;
  }
  const cleanImage = sanitizeImageAsset(resource.imageAsset);
  if (cleanImage) {
    payload.imageAsset = cleanImage;
  }
  const cleanPsychosocial = sanitizePsychosocialGuide(resource.psychosocialGuide);
  if (cleanPsychosocial) {
    payload.psychosocialGuide = cleanPsychosocial;
  }

  return payload;
}

/**
 * Exports a resource into clean JSON format for LMS integration.
 */
export function exportResourceToLmsJson(resource: EducationalResource): string {
  const payload = {
    schema_version: '1.0-dua',
    id: resource.id,
    categoria: resource.categoria,
    contentType: resource.contentType || 'general',
    titulo: resource.titulo,
    modalidad_dua: resource.modalidad,
    fuente: resource.fuente,
    descripcion_lectura_facil: resource.descripcion,
    tutorial_pasos: resource.tutorialSteps,
    cuadro_comparativo: resource.comparativeTable,
    guia_psicosocial: resource.psychosocialGuide,
    lms_compatibilidad: resource.lmsCompatibility || ['Moodle', 'Google Classroom'],
    validador_docente: resource.validadorDocente || 'Comité DUA',
    fecha_exportacion: new Date().toISOString()
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Computes estimated reading time and step metrics for cognitive load indicator.
 */
export function formatReadingEaseSummary(steps: string[], level: DetailLevel): { count: number; readingTimeSeconds: number; label: string } {
  const count = steps.length;
  const wordCount = steps.reduce((acc, step) => acc + step.split(/\s+/).filter(Boolean).length, 0);
  // Average reading speed: ~150 words/min (2.5 words/sec for easy-read)
  const readingTimeSeconds = Math.max(10, Math.round(wordCount / 2.5));

  const labels: Record<DetailLevel, string> = {
    breve: 'Lectura ultra rápida (1 idea por paso)',
    normal: 'Lectura estándar paso a paso',
    detallada: 'Guía exhaustiva con ejemplos prácticos'
  };

  return {
    count,
    readingTimeSeconds,
    label: labels[level]
  };
}
