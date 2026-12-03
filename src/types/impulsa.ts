export type CategoryKey = 'tiempo' | 'instruccion' | 'tarea' | 'autonomo';
export type ModalityKey = 'texto' | 'imagen' | 'audio' | 'video';
export type DetailLevel = 'breve' | 'normal' | 'detallada';
export type ResourceContentType =
  | 'general'
  | 'tutorial_comparativo'
  | 'imagen_educativa'
  | 'texto_psicosocial';

export interface PictogramItem {
  id: string;
  icono: string;
  titulo: string;
  texto: string;
  color?: string;
}

export interface VideoScene {
  step: number;
  title: string;
  icon: string;
  subtitle: string;
  signLanguageDesc: string;
  actionTip: string;
}

export interface ComparativeRow {
  criterio: string;
  valorA: string;
  valorB: string;
  pista?: string;
}

export interface ComparativeTableData {
  titulo: string;
  instruccion?: string;
  columnas: string[];
  filas: ComparativeRow[];
}

export interface ResourceImageAsset {
  url: string;
  altText: string;
  caption?: string;
}

export interface PsychosocialGuideData {
  climaCalma: string;
  metaAprendizaje: string;
  bloquesSimples: string[];
  pausaEmocional: string;
  refuerzoPositivo: string;
}

export interface EducationalResource {
  id: string;
  categoria: CategoryKey;
  modalidad: ModalityKey;
  contentType?: ResourceContentType;
  icono: string;
  titulo: string;
  fuente: string;
  descripcion: string;
  ideaPrincipal?: string;
  lmsCompatibility?: ('Moodle' | 'Google Classroom' | 'Canvas')[];
  validadorDocente?: string;
  tutorialSteps?: string[];
  comparativeTable?: ComparativeTableData;
  imageAsset?: ResourceImageAsset;
  psychosocialGuide?: PsychosocialGuideData;
  isPublished?: boolean;
  isCloudAdminManaged?: boolean;
  createdByEmail?: string;
}

export interface PedagogicalResponse {
  categoria: CategoryKey;
  categoriaLabel: string;
  titulo: string;
  ideaPrincipal: string;
  pasos: {
    breve: string[];
    normal: string[];
    detallada: string[];
  };
  pictogramas: PictogramItem[];
  audioScript: {
    guion: string;
    velocidadRecomendada: number;
  };
  videoCapsule: VideoScene[];
  recursosRelacionadosIds: string[];
  isAiGenerated?: boolean;
}

export interface HistoryItem {
  id: string;
  pregunta: string;
  fecha: string;
  modo: string;
  categoria: CategoryKey;
  detailLevel: DetailLevel;
  modality: ModalityKey;
}

export interface SavedStrategy {
  id: string;
  titulo: string;
  descripcion: string;
  formato: string;
  categoria: CategoryKey;
  fechaGuardado: string;
  pasosClave?: string[];
}

export interface FeedbackRating {
  rating: 'muy_clara' | 'confusa' | 'mas_apoyo';
  label: string;
  timestamp: string;
  comentario?: string;
}

export type PedagogicalNeed =
  | 'lectura_facil'
  | 'tdah_estructura'
  | 'apoyo_visual'
  | 'auditivo_subtitulos';

export interface AccessibilitySettings {
  fontSize: 'normal' | 'large' | 'xlarge';
  highContrast: boolean;
  dyslexiaFont: boolean;
  reduceMotion: boolean;
  defaultModality: ModalityKey;
  pedagogicalNeed: PedagogicalNeed;
}

export interface CustomPedagogicalResource {
  id: number;
  titulo: string;
  categoria: CategoryKey;
  modalidad: ModalityKey;
  nivelLecturaFacil: 'basico' | 'estandar' | 'detallado';
  contenido: string;
  fuente: string;
  isActiveInAi: boolean;
  createdAt?: string;
}

export type AttachmentKind = 'document' | 'image' | 'video' | 'audio';

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  kind: AttachmentKind;
  sizeBytes: number;
  base64Data?: string;
  textContent?: string;
  previewUrl?: string;
}

export interface ChatMessageAttachmentPreview {
  id: string;
  name: string;
  kind: AttachmentKind;
  mimeType: string;
  sizeBytes: number;
  previewUrl?: string;
}

export interface GeneratedStudyStrategy {
  titulo: string;
  descripcion: string;
  categoria: CategoryKey;
  formato: string;
  pasosClave: string[];
}

export interface AdaptationOption {
  id: string;
  emoji: string;
  etiqueta: string;
  estiloSugerido?: PedagogicalNeed;
  siguienteMensaje: string;
}

export interface ArasaacSupportItem {
  id: string;
  arasaacId: number;
  categoria: CategoryKey;
  titulo: string;
  etiquetaLecturaFacil: string;
  descripcionVisual: string;
}

export type AutonomousMediaType = 'ninguno' | 'imagen' | 'video';
export type PreferredResponseFormat = 'imagen' | 'texto' | 'video' | 'audio';

export interface AutonomousVideoScene {
  numero: number;
  titulo: string;
  guionVoz: string;
  elementoVisual: string;
  svgEscena?: string;
  duracionSeg?: number;
}

export interface ExternalAgentContribution {
  agente: string;
  resumen: string;
}

export interface AiCapabilities {
  chatConnected: boolean;
  arasaacRepositoryConnected: boolean;
  liveVoiceConnected: boolean;
  mediaImageConnected: boolean;
  mediaVideoConnected: boolean;
  lscVideoConnected: boolean;
  serverTtsDownloadConnected: boolean;
  autonomousVisualVideoConnected?: boolean;
  externalAgentConnected?: boolean;
}

export interface InstitutionalChannel {
  id: string;
  nombre: string;
  url: string;
  descripcion: string;
}

export interface PrototypeConfig {
  latencyThresholdMs: number;
  defaultPresentationProfile: PedagogicalNeed;
  institutionalChannels: InstitutionalChannel[];
}

export interface ResponseTelemetryItem {
  timestamp: string;
  endpoint: string;
  latencyMs: number;
  withinThreshold: boolean;
}

export interface ChatFormatChoiceRequest {
  originalPrompt: string;
  attachments: ChatAttachment[];
  chosenFormat?: PreferredResponseFormat;
  suggestedFormat?: PreferredResponseFormat;
}

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  modelUsed?: string;
  latencyMs?: number;
  chosenFormat?: PreferredResponseFormat;
  formatChoiceRequest?: ChatFormatChoiceRequest;
  attachments?: ChatMessageAttachmentPreview[];
  interactiveData?: {
    resumenLecturaFacil: string;
    explicacionPrincipal: string;
    pasosInteractivos: {
      numero: number;
      emoji: string;
      accion: string;
      detalle: string;
    }[];
    preguntaComprobacion: {
      pregunta: string;
      opciones: string[];
      respuestaCorrectaIndex: number;
      retroalimentacionPositiva: string;
    };
    sugerenciaVisual: string;
    tipoApoyoAutonomo?: AutonomousMediaType;
    guionVisualAutonomo?: string;
    escenasVideo?: AutonomousVideoScene[];
    aporteSegundoAgente?: ExternalAgentContribution | null;
    requisitosDetectados?: string[];
    preguntaAdaptacion?: string;
    opcionesAdaptacion?: AdaptationOption[];
    arasaacApoyos?: ArasaacSupportItem[];
    requiereCanalOficial?: boolean;
  } | null;
}
