import React, { useEffect, useRef, useState } from 'react';
import type {
  AdaptationOption,
  AiCapabilities,
  AutonomousVideoScene,
  CategoryKey,
  ChatAttachment,
  ChatMessageItem,
  CustomPedagogicalResource,
  GeneratedStudyStrategy,
  InstitutionalChannel,
  ModalityKey,
  PedagogicalNeed,
  PreferredResponseFormat
} from '../types/impulsa.ts';
import {
  buildFallbackStrategyFromChat,
  CHAT_MODELS,
  ChatModelId,
  DEFAULT_ADAPTATION_OPTIONS
} from '../lib/aiPromptBuilder.ts';
import {
  formatPreferredFormatLabel,
  mapResponseFormatToPedagogicalNeed,
  suggestFormatFromPrompt
} from '../lib/autonomousMedia.ts';
import {
  DEFAULT_AI_CAPABILITIES,
  dispatchGenerateAutonomousVisual,
  dispatchGenerateExplanatoryVideo,
  dispatchGenerateStrategyFromChat,
  dispatchGenerateTtsAudio,
  dispatchTutorMessage,
  fetchAiCapabilities,
  loadChatSessions,
  loadSessionMessages,
  PILOT_LATENCY_THRESHOLD_MS
} from '../application/applicationLogic.ts';
import {
  buildAccessibleVisualDiagramSvg,
  buildSpokenExplanationScript,
  getArasaacPictogramImageUrl,
  svgToDataUrl
} from '../lib/multimodalHelpers.ts';
import {
  DEFAULT_INSTITUTIONAL_CHANNELS,
  recordResponseLatency,
  saveExperienceFeedback
} from '../services/dataGovernanceService.ts';
import { BASE_CONOCIMIENTO } from '../data/knowledgeBase.ts';
import { formatFileSize, getAttachmentKindLabel } from '../lib/attachmentUtils.ts';
import { AttachmentUploaderBar } from './AttachmentUploaderBar.tsx';
import { AutonomousVideoPlayer } from './AutonomousVideoPlayer.tsx';
import { PedagogyPersonalizer } from './PedagogyPersonalizer.tsx';
import { LiveVoiceTutor } from './LiveVoiceTutor.tsx';
import {
  BookmarkPlus,
  BookHeart,
  BookOpen,
  CheckCircle2,
  Circle,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Film,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Send,
  Sparkles,
  ThumbsUp,
  Volume2
} from 'lucide-react';

interface ChatSessionSummary {
  id: number;
  title: string;
  modelId: string;
}

const NEED_DISPLAY_LABELS: Record<PedagogicalNeed, string> = {
  lectura_facil: 'Lectura Fácil',
  tdah_estructura: 'Paso a paso',
  apoyo_visual: 'Con ejemplos visuales',
  auditivo_subtitulos: 'Explicado para escuchar con calma'
};

const INITIAL_STYLE_OPTIONS: {
  id: string;
  emoji: string;
  etiqueta: string;
  need: PedagogicalNeed;
  confirmText: string;
}[] = [
  {
    id: 'style-lectura',
    emoji: '📝',
    etiqueta: 'Lectura Fácil (frases muy cortas)',
    need: 'lectura_facil',
    confirmText: 'Prefiero presentación en Lectura Fácil: frases cortas y palabras sencillas.'
  },
  {
    id: 'style-tdah',
    emoji: '🪜',
    etiqueta: 'Paso a paso (bloques cortos con pausas)',
    need: 'tdah_estructura',
    confirmText: 'Prefiero presentación paso a paso en bloques cortos con pausas.'
  },
  {
    id: 'style-visual',
    emoji: '🖼️',
    etiqueta: 'Con ejemplos visuales',
    need: 'apoyo_visual',
    confirmText: 'Entiendo mejor con ejemplos visuales, esquemas o dibujos.'
  },
  {
    id: 'style-audio',
    emoji: '🔊',
    etiqueta: 'Explicado para escuchar con calma',
    need: 'auditivo_subtitulos',
    confirmText: 'Prefiero explicaciones claras y rítmicas para escuchar en voz alta.'
  }
];

const STARTER_TOPIC_OPTIONS: { id: string; emoji: string; etiqueta: string; prompt: string }[] = [
  {
    id: 'topic-tiempo',
    emoji: '⏱️',
    etiqueta: 'Organizar mi tiempo de estudio',
    prompt: 'Ayúdame a organizar mi tiempo de estudio hoy con bloques cortos y descansos.'
  },
  {
    id: 'topic-instruccion',
    emoji: '📘',
    etiqueta: 'Entender una instrucción difícil',
    prompt: 'No entiendo bien una instrucción de clase. Ayúdame a entender qué me piden paso a paso.'
  },
  {
    id: 'topic-tarea',
    emoji: '✅',
    etiqueta: 'Dividir una tarea larga en pasos',
    prompt: 'Tengo una tarea larga y no sé por dónde empezar. Divídela en pasos pequeños.'
  }
];

interface TutorChatViewProps {
  pedagogicalNeed: PedagogicalNeed;
  onChangePedagogicalNeed: (need: PedagogicalNeed) => void;
  customResources: CustomPedagogicalResource[];
  onCreateResource: (payload: {
    titulo: string;
    categoria: CategoryKey;
    modalidad: ModalityKey;
    nivelLecturaFacil: 'basico' | 'estandar' | 'detallado';
    contenido: string;
    fuente: string;
  }) => Promise<void>;
  onToggleResourceActive: (id: number, nextActive: boolean) => Promise<void>;
  onDeleteResource: (id: number) => Promise<void>;
  isSignedIn: boolean;
  getIdToken: () => Promise<string | null>;
  onRequestSignIn: () => void;
  initialSubTab?: 'chat' | 'pedagogia' | 'voz';
  embeddedMode?: boolean;
  onChangeSubTab?: (tab: 'chat' | 'pedagogia' | 'voz') => void;
  pendingPrompt?: string | null;
  onConsumedPendingPrompt?: () => void;
  pendingAttachments?: ChatAttachment[] | null;
  onConsumedPendingAttachments?: () => void;
  onMessagesChange?: (msgs: ChatMessageItem[]) => void;
  onSaveStudyGuideline?: (strategy: GeneratedStudyStrategy) => void;
  onSwitchToStrategiesTab?: () => void;
  onOpenLegalNotice?: () => void;
  onRecordHistory?: (queryText: string, need: PedagogicalNeed) => void;
  onRateFeedback?: (rating: 'muy_clara' | 'confusa' | 'mas_apoyo', categoria: CategoryKey) => void;
  institutionalChannels?: InstitutionalChannel[];
  latencyThresholdMs?: number;
}

export const TutorChatView: React.FC<TutorChatViewProps> = ({
  pedagogicalNeed,
  onChangePedagogicalNeed,
  customResources,
  onCreateResource,
  onToggleResourceActive,
  onDeleteResource,
  isSignedIn,
  getIdToken,
  onRequestSignIn,
  initialSubTab = 'chat',
  embeddedMode = false,
  onChangeSubTab,
  pendingPrompt = null,
  onConsumedPendingPrompt,
  pendingAttachments = null,
  onConsumedPendingAttachments,
  onMessagesChange,
  onSaveStudyGuideline,
  onSwitchToStrategiesTab,
  onOpenLegalNotice,
  onRecordHistory,
  onRateFeedback,
  institutionalChannels = DEFAULT_INSTITUTIONAL_CHANNELS,
  latencyThresholdMs = PILOT_LATENCY_THRESHOLD_MS
}) => {
  const [internalSubTab, setInternalSubTab] = useState<'chat' | 'pedagogia' | 'voz'>(initialSubTab);
  const subTab = embeddedMode ? initialSubTab : internalSubTab;
  const setSubTab = (next: 'chat' | 'pedagogia' | 'voz') => {
    setInternalSubTab(next);
    onChangeSubTab?.(next);
  };

  const [selectedModel, setSelectedModel] = useState<ChatModelId>('gemini-3.1-flash-lite');
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [inputText, setInputText] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isDelayed, setIsDelayed] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [lastFailedPayload, setLastFailedPayload] = useState<{
    prompt: string;
    attachments: ChatAttachment[];
    need: PedagogicalNeed;
    preferredFormat?: PreferredResponseFormat;
  } | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [isGeneratingStrategy, setIsGeneratingStrategy] = useState(false);
  const [generatedStrategyTitle, setGeneratedStrategyTitle] = useState<string | null>(null);
  const [isDictating, setIsDictating] = useState(false);
  const [dictationNotice, setDictationNotice] = useState<string | null>(null);
  const [capabilities, setCapabilities] = useState<AiCapabilities>(DEFAULT_AI_CAPABILITIES);
  const [nvdaAnnouncement, setNvdaAnnouncement] = useState('');
  const [unconnectedNotice, setUnconnectedNotice] = useState<string | null>(null);
  const [showStrategyRepo, setShowStrategyRepo] = useState(false);
  const [repoCategory, setRepoCategory] = useState<CategoryKey>('tiempo');

  // Interactive progress & evaluation state per message
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [ratedMessages, setRatedMessages] = useState<
    Record<string, { clarity?: 'muy_clara' | 'confusa' | 'mas_apoyo'; satisfaction?: 'satisfecho' | 'mejorable' }>
  >({});
  const [audioMap, setAudioMap] = useState<
    Record<
      string,
      {
        url?: string;
        loading?: boolean;
        notice?: string;
        rate: number;
        playingBrowser?: boolean;
      }
    >
  >({});
  const [visualMap, setVisualMap] = useState<
    Record<
      string,
      {
        url?: string;
        caption?: string;
        loading?: boolean;
        source?: string;
      }
    >
  >({});
  const [videoCapsuleMap, setVideoCapsuleMap] = useState<
    Record<
      string,
      {
        title?: string;
        scenes?: AutonomousVideoScene[];
        audioDataUrl?: string;
        modelUsed?: string;
        loading?: boolean;
        error?: string;
      }
    >
  >({});

  // Cloud SQL sessions when authenticated
  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);

  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const inputTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const audioElementRefs = useRef<Record<string, HTMLAudioElement | null>>({});
  const autoTriggeredMsgIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const el = inputTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [inputText]);

  useEffect(() => {
    setInternalSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    onMessagesChange?.(messages);
  }, [messages, onMessagesChange]);

  useEffect(() => {
    if (messages.length > 0) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages.length, isSending]);

  useEffect(() => {
    const hasPrompt = Boolean(pendingPrompt && pendingPrompt.trim());
    const hasFiles = Boolean(pendingAttachments && pendingAttachments.length > 0);
    if (hasPrompt || hasFiles) {
      const promptToSend = (pendingPrompt || '').trim();
      const filesToSend = pendingAttachments ? [...pendingAttachments] : [];
      if (hasPrompt) onConsumedPendingPrompt?.();
      if (hasFiles) onConsumedPendingAttachments?.();
      requestFormatChoice(promptToSend, filesToSend);
    }
  }, [pendingPrompt, pendingAttachments]);

  useEffect(() => {
    fetchAiCapabilities().then(setCapabilities).catch(() => {});
  }, []);

  useEffect(() => {
    if (!isSignedIn) {
      setSessions([]);
      setActiveSessionId(null);
      return;
    }
    (async () => {
      try {
        const token = await getIdToken();
        if (!token) return;
        const list = await loadChatSessions(token);
        setSessions(list);
      } catch {}
    })();
  }, [isSignedIn]);

  const activeCustomResources = customResources.filter((r) => r.isActiveInAi);

  const handleLoadSession = async (sessionId: number) => {
    try {
      const token = await getIdToken();
      if (!token) return;
      const rawMessages = await loadSessionMessages(sessionId, token);
      const loaded: ChatMessageItem[] = rawMessages.map((m) => ({
        id: String(m.id),
        role: m.role,
        content: m.content,
        modelUsed: m.modelUsed || undefined,
        interactiveData: m.structuredJson ? JSON.parse(m.structuredJson) : null
      }));
      setMessages(loaded);
      setActiveSessionId(sessionId);
      setNvdaAnnouncement(`Conversación cargada con ${loaded.length} mensajes.`);
    } catch {
      setChatError('No pudimos cargar esa conversación por tiempo de espera agotado.');
    }
  };

  const handleNewChat = () => {
    setMessages([]);
    setAttachments([]);
    setAttachmentError(null);
    setActiveSessionId(null);
    setChatError(null);
    setFallbackNotice(null);
    setGeneratedStrategyTitle(null);
  };

  const speakInBrowser = (msgId: string, scriptText: string, rate = 0.95) => {
    if (!('speechSynthesis' in window)) {
      setAudioMap((prev) => ({
        ...prev,
        [msgId]: {
          ...prev[msgId],
          rate,
          loading: false,
          playingBrowser: false,
          notice: 'Tu navegador no admite síntesis de voz local; lee los pasos en pantalla.'
        }
      }));
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(scriptText);
    utterance.lang = 'es-ES';
    utterance.rate = rate;
    utterance.onend = () => {
      setAudioMap((prev) => ({
        ...prev,
        [msgId]: { ...prev[msgId], rate, playingBrowser: false }
      }));
    };
    utterance.onerror = () => {
      setAudioMap((prev) => ({
        ...prev,
        [msgId]: { ...prev[msgId], rate, playingBrowser: false }
      }));
    };
    setAudioMap((prev) => ({
      ...prev,
      [msgId]: {
        ...prev[msgId],
        rate,
        loading: false,
        playingBrowser: true,
        notice: 'Reproduciendo explicación con voz del navegador.'
      }
    }));
    window.speechSynthesis.speak(utterance);
  };

  const handlePlayOrGenerateAudio = async (msg: ChatMessageItem, requestedRate?: number) => {
    const current = audioMap[msg.id];
    const rate = requestedRate ?? current?.rate ?? (pedagogicalNeed === 'lectura_facil' ? 0.85 : 1.0);
    const scriptText = buildSpokenExplanationScript({
      content: msg.content,
      resumenLecturaFacil: msg.interactiveData?.resumenLecturaFacil,
      explicacionPrincipal: msg.interactiveData?.explicacionPrincipal,
      requisitosDetectados: msg.interactiveData?.requisitosDetectados,
      pasosInteractivos: msg.interactiveData?.pasosInteractivos
    });

    if (current?.url) {
      setAudioMap((prev) => ({
        ...prev,
        [msg.id]: { ...prev[msg.id], rate }
      }));
      const audioEl = audioElementRefs.current[msg.id];
      if (audioEl) {
        audioEl.playbackRate = rate;
        if (audioEl.paused || requestedRate !== undefined) {
          audioEl.play().catch(() => {});
        } else {
          audioEl.pause();
        }
      }
      return;
    }

    if (current?.loading) return;

    setAudioMap((prev) => ({
      ...prev,
      [msg.id]: { ...prev[msg.id], loading: true, rate, notice: undefined }
    }));
    setNvdaAnnouncement('Generando explicación en audio.');

    try {
      const tts = await dispatchGenerateTtsAudio({
        text: scriptText,
        pedagogicalNeed
      });
      setAudioMap((prev) => ({
        ...prev,
        [msg.id]: {
          url: tts.audioDataUrl,
          loading: false,
          rate,
          playingBrowser: false,
          notice: `Audio generado con ${tts.modelUsed}. Puedes reproducirlo o descargarlo.`
        }
      }));
      setNvdaAnnouncement('Audio de la explicación listo para reproducir o descargar.');
      setTimeout(() => {
        const el = audioElementRefs.current[msg.id];
        if (el) {
          el.playbackRate = rate;
          el.play().catch(() => {});
        }
      }, 60);
    } catch (err) {
      const reason =
        err instanceof Error
          ? err.message
          : 'El audio del servidor no estuvo disponible; activamos la voz del navegador.';
      speakInBrowser(msg.id, scriptText, rate);
      setAudioMap((prev) => ({
        ...prev,
        [msg.id]: {
          ...prev[msg.id],
          loading: false,
          rate,
          notice: `${reason} Reproduciendo con voz del navegador.`
        }
      }));
    }
  };

  const handleGenerateInlineVisual = async (msg: ChatMessageItem, preferRaster = false) => {
    const existing = visualMap[msg.id];
    if (existing?.loading) return;

    const data = msg.interactiveData;
    const visualPrompt =
      data?.guionVisualAutonomo ||
      data?.sugerenciaVisual ||
      data?.resumenLecturaFacil ||
      msg.content.slice(0, 220);

    setVisualMap((prev) => ({
      ...prev,
      [msg.id]: { ...prev[msg.id], loading: true }
    }));
    setNvdaAnnouncement('Creando apoyo visual explicativo de forma autónoma.');

    try {
      const result = await dispatchGenerateAutonomousVisual({
        prompt: visualPrompt,
        title: data?.resumenLecturaFacil || 'Esquema visual de apoyo',
        summary: data?.explicacionPrincipal || msg.content,
        steps: (data?.pasosInteractivos || []).map((s) => ({
          numero: s.numero,
          accion: s.accion
        })),
        pedagogicalNeed,
        preferRaster
      });
      setVisualMap((prev) => ({
        ...prev,
        [msg.id]: {
          url: result.imageUrl,
          caption: result.caption,
          loading: false,
          source: result.source
        }
      }));
      setNvdaAnnouncement('Imagen o esquema visual explicativo listo en pantalla.');
    } catch {
      const fallbackSvg = buildAccessibleVisualDiagramSvg({
        title: data?.resumenLecturaFacil || 'Esquema visual de apoyo',
        summary: data?.explicacionPrincipal || msg.content,
        steps: (data?.pasosInteractivos || []).map((s) => ({
          numero: s.numero,
          accion: s.accion
        })),
        pedagogicalNeed
      });
      setVisualMap((prev) => ({
        ...prev,
        [msg.id]: {
          url: svgToDataUrl(fallbackSvg),
          caption: visualPrompt,
          loading: false,
          source: 'fallback'
        }
      }));
      setNvdaAnnouncement('Esquema visual accesible creado en pantalla.');
    }
  };

  const handleGenerateInlineVideo = async (msg: ChatMessageItem) => {
    const existing = videoCapsuleMap[msg.id];
    if (existing?.loading) return;

    const data = msg.interactiveData;
    const videoPrompt =
      data?.guionVisualAutonomo ||
      data?.sugerenciaVisual ||
      data?.resumenLecturaFacil ||
      msg.content.slice(0, 220);

    setVideoCapsuleMap((prev) => ({
      ...prev,
      [msg.id]: { ...prev[msg.id], loading: true, error: undefined }
    }));
    setNvdaAnnouncement('Creando video explicativo paso a paso con voz e imágenes.');

    try {
      const result = await dispatchGenerateExplanatoryVideo({
        prompt: videoPrompt,
        title: data?.resumenLecturaFacil || 'Video explicativo paso a paso',
        summary: data?.explicacionPrincipal || msg.content,
        steps: (data?.pasosInteractivos || []).map((s) => ({
          numero: s.numero,
          accion: s.accion,
          detalle: s.detalle
        })),
        scenes: data?.escenasVideo,
        pedagogicalNeed,
        includeAudio: true
      });
      setVideoCapsuleMap((prev) => ({
        ...prev,
        [msg.id]: {
          title: result.title,
          scenes: result.scenes,
          audioDataUrl: result.audioDataUrl,
          modelUsed: result.modelUsed,
          loading: false
        }
      }));
      setNvdaAnnouncement('Cápsula de video explicativo lista para reproducir.');
    } catch (err) {
      const errMsg =
        err instanceof Error ? err.message : 'No se pudo generar la cápsula de video explicativo.';
      setVideoCapsuleMap((prev) => ({
        ...prev,
        [msg.id]: { ...prev[msg.id], loading: false, error: errMsg }
      }));
      setNvdaAnnouncement(errMsg);
    }
  };

  useEffect(() => {
    const latest = messages[messages.length - 1];
    if (!latest || latest.role !== 'assistant' || latest.formatChoiceRequest) return;
    if (autoTriggeredMsgIdsRef.current.has(latest.id)) return;

    const chosen = latest.chosenFormat;
    const autoType = latest.interactiveData?.tipoApoyoAutonomo;
    if (chosen === 'audio') {
      autoTriggeredMsgIdsRef.current.add(latest.id);
      handlePlayOrGenerateAudio(latest);
    } else if (chosen === 'video' || autoType === 'video') {
      autoTriggeredMsgIdsRef.current.add(latest.id);
      handleGenerateInlineVideo(latest);
    } else if (chosen === 'imagen' || autoType === 'imagen') {
      autoTriggeredMsgIdsRef.current.add(latest.id);
      handleGenerateInlineVisual(latest, true);
    }
  }, [messages]);

  const handleDictate = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setDictationNotice('Tu navegador no admite dictado directo; puedes escribir o usar «Voz en vivo».');
      setTimeout(() => setDictationNotice(null), 3500);
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'es-ES';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      setIsDictating(true);
      setDictationNotice('Escuchando tu voz...');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
        setIsDictating(false);
        setDictationNotice('Texto dictado listo para enviar.');
        setTimeout(() => setDictationNotice(null), 2500);
      };
      recognition.onerror = () => {
        setIsDictating(false);
        setDictationNotice('No pudimos escucharte con claridad. Intenta de nuevo o escribe.');
        setTimeout(() => setDictationNotice(null), 3000);
      };
      recognition.onend = () => setIsDictating(false);
      recognition.start();
    } catch {
      setIsDictating(false);
    }
  };

  const handleSelectInitialStyle = (opt: (typeof INITIAL_STYLE_OPTIONS)[number]) => {
    onChangePedagogicalNeed(opt.need);
    const now = Date.now();
    const userMsg: ChatMessageItem = {
      id: `user-${now}`,
      role: 'user',
      content: opt.confirmText
    };
    const assistantMsg: ChatMessageItem = {
      id: `ai-${now + 1}`,
      role: 'assistant',
      content: `¡Listo! Adapté mis respuestas a ${NEED_DISPLAY_LABELS[opt.need]}. Cuéntame qué tema, tarea o archivo quieres trabajar hoy.`,
      modelUsed: 'Adaptación DUA',
      interactiveData: {
        resumenLecturaFacil: `Perfecto, a partir de ahora te explicaré en modo ${NEED_DISPLAY_LABELS[opt.need]}.`,
        explicacionPrincipal:
          'Puedes escribir tu pregunta abajo, subir un documento, imagen, video o audio, o elegir una de estas opciones para empezar.',
        pasosInteractivos: [],
        preguntaComprobacion: {
          pregunta: '¿Qué prefieres hacer ahora?',
          opciones: [
            'Elegir un tema rápido abajo',
            'Subir un documento, video o audio',
            'Escribir mi propia pregunta'
          ],
          respuestaCorrectaIndex: 0,
          retroalimentacionPositiva: '¡Muy bien! Estoy listo para ayudarte a tu ritmo.'
        },
        sugerenciaVisual: 'Estudiante comenzando su estudio con pasos claros.',
        preguntaAdaptacion: '¿Sobre qué tema empezamos o cómo prefieres continuar?',
        opcionesAdaptacion: STARTER_TOPIC_OPTIONS.map((t) => ({
          id: t.id,
          emoji: t.emoji,
          etiqueta: t.etiqueta,
          siguienteMensaje: t.prompt
        }))
      }
    };
    setMessages([userMsg, assistantMsg]);
  };

  const requestFormatChoice = (
    overrideText?: string,
    overrideAttachments?: ChatAttachment[]
  ) => {
    if (isSending) return;
    const rawPrompt = overrideText !== undefined ? overrideText : inputText;
    const rawFiles = overrideAttachments !== undefined ? overrideAttachments : attachments;

    if (!rawPrompt.trim() && rawFiles.length === 0) {
      setChatError('Escribe o dicta una pregunta, o adjunta un archivo antes de enviar.');
      return;
    }

    setAttachmentError(null);
    setChatError(null);
    setLastFailedPayload(null);

    const displayPrompt =
      rawPrompt.trim() ||
      'Analiza el material adjunto (documento, imagen, video o audio) y explícame los puntos clave.';
    const now = Date.now();
    const userMsg: ChatMessageItem = {
      id: `user-${now}`,
      role: 'user',
      content: displayPrompt,
      attachments: rawFiles.map((f) => ({
        id: f.id,
        name: f.name,
        kind: f.kind,
        mimeType: f.mimeType,
        sizeBytes: f.sizeBytes,
        previewUrl: f.previewUrl
      }))
    };

    const choiceMsg: ChatMessageItem = {
      id: `choice-${now + 1}`,
      role: 'assistant',
      content: '¿Cómo quieres que te responda sobre esta consulta? Elige imagen, texto paso a paso, video o audio.',
      modelUsed: 'Tutor Impulsa',
      formatChoiceRequest: {
        originalPrompt: displayPrompt,
        attachments: rawFiles,
        suggestedFormat: suggestFormatFromPrompt(displayPrompt)
      }
    };

    setMessages((prev) => [...prev, userMsg, choiceMsg]);
    if (overrideText === undefined) setInputText('');
    if (overrideAttachments === undefined) setAttachments([]);
    setNvdaAnnouncement(
      'Pregunta recibida. Elige en la conversación si prefieres la respuesta en imagen, texto paso a paso, video o audio.'
    );
  };

  const handleSelectFormatChoice = (choiceMsgId: string, format: PreferredResponseFormat) => {
    if (isSending) return;
    const targetMsg = messages.find((m) => m.id === choiceMsgId);
    const req = targetMsg?.formatChoiceRequest;
    if (!req) return;

    const effectiveNeed = mapResponseFormatToPedagogicalNeed(format, pedagogicalNeed);
    onChangePedagogicalNeed(effectiveNeed);
    setMessages((prev) =>
      prev.map((m) =>
        m.id === choiceMsgId && m.formatChoiceRequest
          ? {
              ...m,
              formatChoiceRequest: {
                ...m.formatChoiceRequest,
                chosenFormat: format
              }
            }
          : m
      )
    );
    setNvdaAnnouncement(
      `Formato seleccionado: ${formatPreferredFormatLabel(format)}. Preparando tu respuesta.`
    );
    handleSendMessage(req.originalPrompt, req.attachments, effectiveNeed, format, true);
  };

  const handleSendMessage = async (
    overrideText?: string,
    overrideAttachments?: ChatAttachment[],
    overrideNeed?: PedagogicalNeed,
    preferredFormat?: PreferredResponseFormat,
    skipUserEcho = false
  ) => {
    if (isSending) return;
    const rawPrompt = overrideText !== undefined ? overrideText : inputText;
    const rawFiles = overrideAttachments !== undefined ? overrideAttachments : attachments;
    const effectiveNeed = overrideNeed || pedagogicalNeed;

    if (!rawPrompt.trim() && rawFiles.length === 0) {
      setChatError('Escribe o dicta una pregunta, o adjunta un archivo antes de enviar.');
      return;
    }

    const filteredMessages = messages.filter((m) => !m.formatChoiceRequest);
    const historySource =
      skipUserEcho &&
      filteredMessages.length > 0 &&
      filteredMessages[filteredMessages.length - 1].role === 'user'
        ? filteredMessages.slice(0, -1)
        : filteredMessages;
    const historySnapshot = historySource.map((m) => ({ role: m.role, content: m.content }));
    const activeResourcesPayload = activeCustomResources.map((r) => ({
      titulo: r.titulo,
      categoria: r.categoria,
      nivelLecturaFacil: r.nivelLecturaFacil,
      contenido: r.contenido
    }));

    setAttachmentError(null);
    setChatError(null);
    setLastFailedPayload(null);
    setFallbackNotice(null);
    setGeneratedStrategyTitle(null);
    setUnconnectedNotice(null);

    let token: string | null = null;
    try {
      token = isSignedIn ? await getIdToken() : null;
    } catch {
      token = null;
    }

    const userMsgId = `user-${Date.now()}`;
    const userMsg: ChatMessageItem = {
      id: userMsgId,
      role: 'user',
      content:
        rawPrompt.trim() ||
        'Analiza el material adjunto (documento, imagen, video o audio) y explícame los puntos clave paso a paso en Lectura Fácil.',
      attachments: rawFiles.map((f) => ({
        id: f.id,
        name: f.name,
        kind: f.kind,
        mimeType: f.mimeType,
        sizeBytes: f.sizeBytes,
        previewUrl: f.previewUrl
      }))
    };

    const requestPromise = dispatchTutorMessage({
      rawPrompt,
      attachments: rawFiles,
      history: historySnapshot,
      modelId: selectedModel,
      pedagogicalNeed: effectiveNeed,
      preferredResponseFormat: preferredFormat,
      customResources: activeResourcesPayload,
      sessionId: activeSessionId,
      token
    });

    if (!skipUserEcho) {
      setMessages((prev) => [...prev, userMsg]);
    }
    if (overrideText === undefined) setInputText('');
    if (overrideAttachments === undefined) setAttachments([]);
    setIsSending(true);
    setIsDelayed(false);
    setNvdaAnnouncement('Enviando consulta al tutor pedagógico.');
    onRecordHistory?.(userMsg.content, effectiveNeed);

    const delayTimer = setTimeout(() => {
      setIsDelayed(true);
      setNvdaAnnouncement('La respuesta está tardando más de lo habitual. Seguimos procesándola.');
    }, latencyThresholdMs);

    try {
      const { response: data, latencyMs } = await requestPromise;
      const measuredMs = typeof data.latencyMs === 'number' ? data.latencyMs : latencyMs;
      recordResponseLatency({
        endpoint: '/api/chat/message',
        latencyMs: measuredMs,
        withinThreshold: measuredMs <= (data.thresholdMs || latencyThresholdMs)
      });

      if (data.fallbackNotice) {
        setFallbackNotice(data.fallbackNotice);
      }
      if (data.sessionId && !activeSessionId) {
        setActiveSessionId(data.sessionId);
      }

      const assistantMsg: ChatMessageItem = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: data.content,
        modelUsed: data.modelUsed,
        latencyMs: measuredMs,
        chosenFormat: preferredFormat,
        interactiveData: data.interactiveData || null
      };
      setMessages((prev) => [...prev, assistantMsg]);
      setNvdaAnnouncement(
        data.interactiveData?.resumenLecturaFacil
          ? `Tutor Impulsa respondió: ${data.interactiveData.resumenLecturaFacil}`
          : 'Tutor Impulsa envió una nueva respuesta.'
      );
    } catch (err) {
      if (!skipUserEcho) {
        // Remove orphaned failed user bubble so retrying never duplicates messages or breaks history
        setMessages((prev) => prev.filter((m) => m.id !== userMsgId));
      }
      setLastFailedPayload({
        prompt: rawPrompt,
        attachments: rawFiles,
        need: effectiveNeed,
        preferredFormat
      });
      if (!skipUserEcho && !inputText.trim() && rawPrompt.trim()) {
        setInputText(rawPrompt);
      }
      const msg =
        err instanceof Error
          ? err.message
          : 'Error de conexión con el servidor del tutor. Intenta de nuevo.';
      setChatError(msg);
      setNvdaAnnouncement(`Aviso de error: ${msg}`);
    } finally {
      clearTimeout(delayTimer);
      setIsDelayed(false);
      setIsSending(false);
    }
  };

  const handleChooseAdaptationOption = (opt: AdaptationOption) => {
    if (isSending) return;
    if (opt.estiloSugerido) {
      onChangePedagogicalNeed(opt.estiloSugerido);
    }
    handleSendMessage(opt.siguienteMensaje, [], opt.estiloSugerido);
  };

  const handleGenerateStudyGuideline = async () => {
    if (messages.length === 0 || isGeneratingStrategy) return;
    setIsGeneratingStrategy(true);
    setChatError(null);

    try {
      const data = await dispatchGenerateStrategyFromChat({
        messages: messages.map((m) => ({
          role: m.role,
          content: m.content,
          attachments: m.attachments
        })),
        pedagogicalNeed,
        customResources: activeCustomResources.map((r) => ({
          titulo: r.titulo,
          categoria: r.categoria,
          nivelLecturaFacil: r.nivelLecturaFacil,
          contenido: r.contenido
        }))
      });

      const strategy =
        data.strategy ||
        buildFallbackStrategyFromChat(
          messages.map((m) => ({ role: m.role, content: m.content })),
          pedagogicalNeed
        );

      onSaveStudyGuideline?.(strategy);
      setGeneratedStrategyTitle(strategy.titulo);
      setNvdaAnnouncement(`Pauta de estudio guardada: ${strategy.titulo}.`);
    } catch {
      const fallback = buildFallbackStrategyFromChat(
        messages.map((m) => ({ role: m.role, content: m.content })),
        pedagogicalNeed
      );
      onSaveStudyGuideline?.(fallback);
      setGeneratedStrategyTitle(fallback.titulo);
      setNvdaAnnouncement(`Pauta de estudio guardada: ${fallback.titulo}.`);
    } finally {
      setIsGeneratingStrategy(false);
    }
  };

  const toggleStepDone = (msgId: string, stepNum: number, totalSteps: number) => {
    const key = `${msgId}-${stepNum}`;
    const nextDone = !checkedSteps[key];
    setCheckedSteps((prev) => ({ ...prev, [key]: nextDone }));
    setNvdaAnnouncement(
      nextDone
        ? `Paso ${stepNum} de ${totalSteps} marcado como completado.`
        : `Paso ${stepNum} de ${totalSteps} desmarcado.`
    );
  };

  return (
    <div className={embeddedMode ? 'max-w-3xl mx-auto px-4 sm:px-6 space-y-4' : 'max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-4'}>
      {/* Región aria-live dedicada para lectores de pantalla como NVDA */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {nvdaAnnouncement}
      </div>

      {/* Barra de retorno discreta cuando se abre una herramienta secundaria (Voz o Guías) */}
      {subTab !== 'chat' && (
        <div className="flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl px-4 py-2.5 hc-card">
          <span className="text-xs font-bold text-slate-700">
            {subTab === 'voz' && 'Conversación por Voz en Vivo'}
            {subTab === 'pedagogia' && 'Guías Pedagógicas Personalizadas'}
          </span>
          <button
            type="button"
            onClick={() => setSubTab('chat')}
            className="text-xs font-bold text-blue-700 hover:underline whitespace-nowrap shrink-0"
          >
            ← Volver a la conversación
          </button>
        </div>
      )}

      {/* FLUJO CONVERSACIONAL UNIFICADO */}
      {subTab === 'chat' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-6 hc-card space-y-4">
          {/* Cabecera compacta de la conversación */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-800">
                Estilo: {NEED_DISPLAY_LABELS[pedagogicalNeed]}
              </span>
              <span aria-hidden="true">·</span>
              <label htmlFor="model-select" className="sr-only">
                Modo de inteligencia
              </label>
              <select
                id="model-select"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value as ChatModelId)}
                className="border border-slate-200 rounded-lg px-2 py-1 bg-slate-50 text-slate-800 text-xs font-medium focus:ring-2 focus:ring-blue-500"
              >
                {CHAT_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
              {activeCustomResources.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => setSubTab('pedagogia')}
                    className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium"
                  >
                    <BookHeart className="w-3.5 h-3.5" />
                    <span>{activeCustomResources.length} guía(s) activa(s)</span>
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-expanded={showStrategyRepo}
                onClick={() => setShowStrategyRepo((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-xs font-semibold text-blue-800 whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{showStrategyRepo ? 'Ocultar repositorio' : 'Repositorio de estrategias'}</span>
              </button>
              {sessions.length > 0 && (
                <select
                  aria-label="Cargar conversación guardada"
                  value={activeSessionId || ''}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    if (id) handleLoadSession(id);
                  }}
                  className="border border-slate-200 rounded-lg px-2 py-1 bg-white text-slate-800 text-xs max-w-[180px]"
                >
                  <option value="">Historial...</option>
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              )}
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nueva charla</span>
                </button>
              )}
            </div>
          </div>

          {showStrategyRepo && (
            <section
              aria-label="Repositorio revisado de estrategias de estudio"
              className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                    Repositorio revisado de estrategias de estudio, planificación y comprensión
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    Consulta pautas verificadas sin sustituir tus propias decisiones de estudio.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Categorías del repositorio">
                  {(
                    [
                      ['tiempo', 'Tiempo'],
                      ['instruccion', 'Instrucciones'],
                      ['tarea', 'Dividir tareas'],
                      ['autonomo', 'Estudio autónomo']
                    ] as [CategoryKey, string][]
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setRepoCategory(key)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                        repoCategory === key
                          ? 'bg-blue-600 text-white border-blue-700'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              {(() => {
                const entry = BASE_CONOCIMIENTO[repoCategory];
                return (
                  <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2 text-xs">
                    <p className="font-bold text-slate-900">{entry.titulo}</p>
                    <p className="text-slate-700">{entry.ideaPrincipal}</p>
                    <ol className="list-decimal pl-5 space-y-1 text-slate-700">
                      {entry.pasos.normal.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                    <button
                      type="button"
                      onClick={() => {
                        setShowStrategyRepo(false);
                        handleSendMessage(`Explícame cómo aplicar la estrategia "${entry.titulo}" en mi estudio de hoy.`);
                      }}
                      className="text-blue-700 font-bold hover:underline"
                    >
                      Practicar esta estrategia en el chat →
                    </button>
                  </div>
                );
              })()}
            </section>
          )}

          {fallbackNotice && (
            <div
              role="status"
              aria-live="polite"
              className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold"
            >
              {fallbackNotice}
            </div>
          )}

          {/* Hilo de conversación */}
          <div className="space-y-4 max-h-[520px] overflow-y-auto pr-1">
            {messages.length === 0 ? (
              <div className="bg-slate-50/80 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-blue-700">Tutor Impulsa</p>
                  <h2 className="font-bold text-slate-900 text-base sm:text-lg">
                    ¿Cómo entiendes mejor hoy?
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 hc-muted leading-relaxed">
                    Elige una preferencia de presentación para adaptar mis respuestas a tu ritmo. Luego seguiremos conversando paso a paso, o puedes subir documentos, imágenes, videos o audios abajo.
                  </p>
                </div>

                {/* Opciones interactivas iniciales de presentación (no son diagnósticos) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="group" aria-label="¿Cómo entiendes mejor?">
                  {INITIAL_STYLE_OPTIONS.map((opt) => {
                    const isCurrent = pedagogicalNeed === opt.need;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectInitialStyle(opt)}
                        className={`text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 ${
                          isCurrent
                            ? 'bg-blue-50 border-blue-400 text-blue-950'
                            : 'bg-white border-slate-200 text-slate-800 hover:border-blue-300 hover:bg-blue-50/50'
                        }`}
                      >
                        <span aria-hidden="true">{opt.emoji}</span>
                        <span>{opt.etiqueta}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500 hc-muted leading-snug">
                  Nota: estas opciones son preferencias de presentación y no clasificaciones por diagnóstico. La opción «Lectura Fácil» orienta un estilo de redacción claro y no constituye certificación del contenido.
                </p>

                {/* Atajos temáticos suaves */}
                <div className="pt-2 border-t border-slate-200/80 space-y-2">
                  <p className="text-xs font-semibold text-slate-600">
                    O empieza directamente con una ayuda rápida:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {STARTER_TOPIC_OPTIONS.map((topic) => (
                      <button
                        key={topic.id}
                        type="button"
                        onClick={() => requestFormatChoice(topic.prompt, [])}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 text-slate-800 transition-colors"
                      >
                        <span aria-hidden="true">{topic.emoji}</span>
                        <span>{topic.etiqueta}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg, msgIndex) => {
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-xl bg-blue-600 text-white px-4 py-3 rounded-2xl rounded-br-sm text-sm font-medium space-y-2">
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="space-y-2 pb-1">
                            {msg.attachments.map((att) => (
                              <div
                                key={att.id}
                                className="bg-blue-700/70 border border-blue-400/50 rounded-xl p-2 text-xs"
                              >
                                <div className="flex items-center gap-1.5 font-bold">
                                  <FileText className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">{att.name}</span>
                                  <span className="text-[11px] opacity-90 shrink-0">
                                    {getAttachmentKindLabel(att.kind)} · {formatFileSize(att.sizeBytes)}
                                  </span>
                                </div>
                                {att.kind === 'image' && att.previewUrl && (
                                  <img
                                    src={att.previewUrl}
                                    alt={att.name}
                                    className="mt-1.5 max-h-36 rounded-lg object-cover bg-white"
                                  />
                                )}
                                {att.kind === 'audio' && att.previewUrl && (
                                  <audio controls src={att.previewUrl} className="mt-1.5 w-full h-8" />
                                )}
                                {att.kind === 'video' && att.previewUrl && (
                                  <video controls src={att.previewUrl} className="mt-1.5 max-h-40 w-full rounded-lg bg-black" />
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      </div>
                    </div>
                  );
                }

                const formatReq = msg.formatChoiceRequest;
                if (formatReq) {
                  const chosen = formatReq.chosenFormat;
                  const formatCards: {
                    format: PreferredResponseFormat;
                    emoji: string;
                    title: string;
                    desc: string;
                    activeClass: string;
                  }[] = [
                    {
                      format: 'imagen',
                      emoji: '🖼️',
                      title: 'Imagen',
                      desc: 'Esquema visual o ilustración clara paso a paso',
                      activeClass: 'border-sky-600 bg-sky-50 text-sky-950'
                    },
                    {
                      format: 'texto',
                      emoji: '📝',
                      title: 'Texto paso a paso',
                      desc: 'Pasos numerados sencillos y lista interactiva',
                      activeClass: 'border-blue-600 bg-blue-50 text-blue-950'
                    },
                    {
                      format: 'video',
                      emoji: '🎬',
                      title: 'Video',
                      desc: 'Cápsula animada con escenas, subtítulos y voz',
                      activeClass: 'border-indigo-600 bg-indigo-50 text-indigo-950'
                    },
                    {
                      format: 'audio',
                      emoji: '🔊',
                      title: 'Audio',
                      desc: 'Explicación narrada para escuchar con calma',
                      activeClass: 'border-emerald-600 bg-emerald-50 text-emerald-950'
                    }
                  ];

                  return (
                    <div key={msg.id} className="flex justify-start">
                      <div
                        className="w-full bg-blue-50/60 border-2 border-blue-200 rounded-2xl p-4 sm:p-5 space-y-3 hc-card"
                        aria-label="Selector de formato de respuesta en el chat"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-blue-800">Tutor Impulsa</p>
                            <h3 className="text-sm sm:text-base font-bold text-slate-900">
                              ¿Cómo quieres que te responda esta consulta?
                            </h3>
                          </div>
                          {chosen && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold">
                              Elegiste: {formatPreferredFormatLabel(chosen)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-700 hc-muted">
                          Elige un formato para responder directamente aquí en el chat (luego podrás cambiar a cualquier otro):
                        </p>
                        <div
                          className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                          role="group"
                          aria-label="Elige el formato de respuesta: imagen, texto paso a paso, video o audio"
                        >
                          {formatCards.map((card) => {
                            const isSelected = chosen === card.format;
                            const isSuggested = !chosen && formatReq.suggestedFormat === card.format;
                            return (
                              <button
                                key={card.format}
                                type="button"
                                disabled={isSending}
                                aria-pressed={isSelected}
                                onClick={() => handleSelectFormatChoice(msg.id, card.format)}
                                className={`text-left px-3.5 py-3 rounded-xl border-2 transition-colors flex items-start gap-2.5 disabled:opacity-60 ${
                                  isSelected
                                    ? card.activeClass
                                    : isSuggested
                                    ? 'bg-white border-blue-400 hover:bg-blue-50/70 text-slate-900'
                                    : 'bg-white border-slate-200 hover:border-blue-400 hover:bg-slate-50 text-slate-900'
                                }`}
                              >
                                <span className="text-lg leading-none mt-0.5" aria-hidden="true">
                                  {card.emoji}
                                </span>
                                <span className="flex-1 min-w-0">
                                  <span className="flex items-center gap-2 font-bold text-xs sm:text-sm">
                                    <span>{card.title}</span>
                                    {isSuggested && (
                                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 border border-blue-200">
                                        Sugerido
                                      </span>
                                    )}
                                  </span>
                                  <span className="block text-[11px] text-slate-600 hc-muted mt-0.5 leading-snug">
                                    {card.desc}
                                  </span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                }

                const data = msg.interactiveData;
                const steps = data?.pasosInteractivos || [];
                const completedCount = steps.filter((s) => checkedSteps[`${msg.id}-${s.numero}`]).length;
                const chosenQuizIdx = quizAnswers[msg.id];
                const isLatestAssistant = msgIndex === messages.length - 1;
                const adaptationOptions =
                  data?.opcionesAdaptacion && data.opcionesAdaptacion.length > 0
                    ? data.opcionesAdaptacion
                    : DEFAULT_ADAPTATION_OPTIONS;

                return (
                  <div key={msg.id} className="flex justify-start">
                    <div className="w-full bg-slate-50/90 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 hc-card">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-blue-800">
                            Tutor Impulsa · {msg.modelUsed || 'IA'}
                          </span>
                          {msg.chosenFormat && (
                            <span className="text-[11px] px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 font-semibold">
                              Formato: {formatPreferredFormatLabel(msg.chosenFormat)}
                            </span>
                          )}
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-200/70 text-slate-700 font-medium">
                            Generado por IA · Puede contener errores
                          </span>
                          {typeof msg.latencyMs === 'number' && (
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              {(msg.latencyMs / 1000).toFixed(1)} s
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handlePlayOrGenerateAudio(msg)}
                            disabled={Boolean(audioMap[msg.id]?.loading)}
                            aria-label="Escuchar explicación en audio"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-xs font-semibold text-blue-800 whitespace-nowrap shrink-0 disabled:opacity-60"
                          >
                            {audioMap[msg.id]?.loading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {audioMap[msg.id]?.loading
                                ? 'Creando audio...'
                                : audioMap[msg.id]?.url
                                ? 'Reproducir audio'
                                : 'Escuchar'}
                            </span>
                          </button>
                        </div>
                      </div>

                      {(audioMap[msg.id]?.url || audioMap[msg.id]?.notice || audioMap[msg.id]?.playingBrowser) && (
                        <div
                          className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-3 space-y-2"
                          aria-label="Reproductor de explicación en audio"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-indigo-950 flex items-center gap-1.5">
                              <Volume2 className="w-3.5 h-3.5 text-indigo-700" />
                              <span>Explicación en audio</span>
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] text-slate-600">Velocidad:</span>
                              {[0.8, 1.0].map((rateOpt) => (
                                <button
                                  key={rateOpt}
                                  type="button"
                                  onClick={() => handlePlayOrGenerateAudio(msg, rateOpt)}
                                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                    (audioMap[msg.id]?.rate ?? 1.0) === rateOpt
                                      ? 'bg-indigo-600 text-white border-indigo-700'
                                      : 'bg-white text-slate-700 border-slate-300'
                                  }`}
                                >
                                  {rateOpt === 0.8 ? '0.8x Lenta' : '1x Normal'}
                                </button>
                              ))}
                              {audioMap[msg.id]?.playingBrowser && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    window.speechSynthesis?.cancel();
                                    setAudioMap((prev) => ({
                                      ...prev,
                                      [msg.id]: { ...prev[msg.id], playingBrowser: false }
                                    }));
                                  }}
                                  className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-white border border-slate-300 text-slate-700"
                                >
                                  Detener voz
                                </button>
                              )}
                            </div>
                          </div>

                          {audioMap[msg.id]?.url && (
                            <div className="space-y-1.5">
                              <audio
                                ref={(el) => {
                                  audioElementRefs.current[msg.id] = el;
                                }}
                                controls
                                src={audioMap[msg.id].url}
                                className="w-full h-9"
                              />
                              <div className="flex justify-end">
                                <a
                                  href={audioMap[msg.id].url}
                                  download={`impulsa-explicacion-${msg.id}.wav`}
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-800 hover:underline"
                                >
                                  <Download className="w-3 h-3" />
                                  <span>Descargar audio (.wav)</span>
                                </a>
                              </div>
                            </div>
                          )}

                          {audioMap[msg.id]?.notice && (
                            <p role="status" aria-live="polite" className="text-[11px] text-indigo-900 font-medium">
                              {audioMap[msg.id].notice}
                            </p>
                          )}
                        </div>
                      )}

                      {data ? (
                        <>
                          {/* Resumen Lectura Fácil */}
                          <div className="bg-white border border-blue-200/80 rounded-xl p-3.5">
                            <span className="block text-xs font-bold text-blue-800 mb-1">
                              Idea clave
                            </span>
                            <p className="text-sm font-semibold text-slate-900 leading-relaxed">
                              {data.resumenLecturaFacil}
                            </p>
                          </div>

                          {/* Explicación principal */}
                          <p className="text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                            {data.explicacionPrincipal}
                          </p>

                          {/* Requisitos detectados cuando el estudiante comparte una indicación de un párrafo */}
                          {Array.isArray(data.requisitosDetectados) && data.requisitosDetectados.length > 0 && (
                            <div
                              className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-3.5 space-y-1.5"
                              aria-label="Requisitos detectados en tu indicación"
                            >
                              <span className="block text-xs font-bold text-indigo-900">
                                Qué te pide esta indicación (requisitos detectados)
                              </span>
                              <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-slate-800 leading-relaxed">
                                {data.requisitosDetectados.map((req, reqIdx) => (
                                  <li key={reqIdx}>{req}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Pasos interactivos marcables */}
                          {steps.length > 0 && (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                                <span>Pasos para avanzar</span>
                                <span className="text-blue-700 tabular-nums">
                                  {completedCount} de {steps.length} listos
                                </span>
                              </div>
                              <div className="space-y-2">
                                {steps.map((step) => {
                                  const done = !!checkedSteps[`${msg.id}-${step.numero}`];
                                  return (
                                      <button
                                        key={step.numero}
                                        type="button"
                                        aria-pressed={done}
                                        onClick={() => toggleStepDone(msg.id, step.numero, steps.length)}
                                        className={`w-full text-left p-3 rounded-xl border flex items-start gap-2.5 transition-colors ${
                                          done
                                            ? 'border-emerald-400 bg-emerald-50/70'
                                            : 'border-slate-200 bg-white hover:border-blue-300'
                                        }`}
                                      >
                                        {done ? (
                                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                                        ) : (
                                          <Circle className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                                        )}
                                        <div className="flex-1">
                                          <p className={`text-sm font-semibold ${done ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                                            {step.emoji} Paso {step.numero}: {step.accion}
                                          </p>
                                          {step.detalle && (
                                            <p className="text-xs text-slate-600 hc-muted mt-0.5 leading-relaxed">
                                              {step.detalle}
                                            </p>
                                          )}
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {/* Apoyos pictográficos ARASAAC con imagen visual real + esquema visual */}
                            {Array.isArray(data.arasaacApoyos) && data.arasaacApoyos.length > 0 && (
                              <div
                                className="bg-amber-50/60 border border-amber-200 rounded-xl p-3.5 space-y-2.5"
                                aria-label="Apoyos pictográficos ARASAAC recomendados"
                              >
                                <p className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                                  Apoyos visuales y pictogramas ARASAAC
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                  {data.arasaacApoyos.map((arasaac) => (
                                    <div
                                      key={arasaac.id}
                                      className="bg-white border border-amber-200/80 rounded-xl p-2.5 text-xs flex items-start gap-2.5"
                                    >
                                      <img
                                        src={getArasaacPictogramImageUrl(arasaac.arasaacId)}
                                        alt={arasaac.descripcionVisual || arasaac.titulo}
                                        loading="lazy"
                                        onError={(e) => {
                                          const img = e.currentTarget;
                                          if (img.dataset.fallbackApplied) return;
                                          img.dataset.fallbackApplied = 'true';
                                          img.src = svgToDataUrl(
                                            buildAccessibleVisualDiagramSvg({
                                              title: arasaac.titulo,
                                              summary: arasaac.etiquetaLecturaFacil
                                            })
                                          );
                                        }}
                                        className="w-14 h-14 object-contain rounded-lg bg-slate-50 border border-amber-200 shrink-0 p-1"
                                      />
                                      <div className="min-w-0 space-y-1">
                                        <span className="inline-block text-[10px] font-bold uppercase text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded-full border border-amber-200">
                                          {arasaac.categoria} · #{arasaac.arasaacId}
                                        </span>
                                        <p className="font-bold text-slate-900 leading-tight">{arasaac.titulo}</p>
                                        <p className="text-slate-700 leading-snug">{arasaac.etiquetaLecturaFacil}</p>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Aporte de segundo agente externo por API (cuando está configurado en Settings > Secrets) */}
                            {data.aporteSegundoAgente && (
                              <div
                                className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 space-y-1 text-xs"
                                aria-label="Aporte complementario de segundo agente de IA"
                              >
                                <p className="font-bold text-emerald-900 flex items-center gap-1.5">
                                  <Sparkles className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                  <span>Colaboración · {data.aporteSegundoAgente.agente}</span>
                                </p>
                                <p className="text-slate-800 leading-relaxed">
                                  {data.aporteSegundoAgente.resumen}
                                </p>
                              </div>
                            )}

                            {/* Tarjeta de explicación visual autónoma (imagen ilustrada o esquema SVG + video explicativo) */}
                            {(data.sugerenciaVisual ||
                              data.tipoApoyoAutonomo === 'imagen' ||
                              visualMap[msg.id]?.url ||
                              visualMap[msg.id]?.loading) && (
                              <div
                                className="bg-sky-50/70 border border-sky-200 rounded-xl p-3.5 space-y-2.5"
                                aria-label="Explicación con esquema e imagen visual"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-sky-950 flex items-center gap-1.5">
                                      <Sparkles className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                                      <span>
                                        {data.tipoApoyoAutonomo === 'imagen'
                                          ? 'Apoyo visual generado automáticamente'
                                          : 'Explicación visual sugerida'}
                                      </span>
                                    </p>
                                    {(data.guionVisualAutonomo || data.sugerenciaVisual) && (
                                      <p className="text-xs text-slate-700 mt-0.5 leading-snug">
                                        {data.guionVisualAutonomo || data.sugerenciaVisual}
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleGenerateInlineVisual(msg, true)}
                                      disabled={Boolean(visualMap[msg.id]?.loading)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold disabled:opacity-60"
                                    >
                                      {visualMap[msg.id]?.loading ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <Eye className="w-3.5 h-3.5" />
                                      )}
                                      <span>
                                        {visualMap[msg.id]?.loading
                                          ? 'Creando imagen...'
                                          : visualMap[msg.id]?.url
                                          ? 'Regenerar imagen'
                                          : 'Ver imagen explicativa'}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleGenerateInlineVideo(msg)}
                                      disabled={Boolean(videoCapsuleMap[msg.id]?.loading)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold disabled:opacity-60"
                                    >
                                      <Film className="w-3.5 h-3.5" />
                                      <span>
                                        {videoCapsuleMap[msg.id]?.loading ? 'Creando video...' : 'Explicar en video'}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handlePlayOrGenerateAudio(msg)}
                                      disabled={Boolean(audioMap[msg.id]?.loading)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-sky-300 bg-white hover:bg-sky-100 text-sky-900 text-xs font-semibold disabled:opacity-60"
                                    >
                                      <Volume2 className="w-3.5 h-3.5" />
                                      <span>Escuchar audio</span>
                                    </button>
                                  </div>
                                </div>

                                {visualMap[msg.id]?.loading && !visualMap[msg.id]?.url && (
                                  <div
                                    role="status"
                                    aria-live="polite"
                                    className="bg-white rounded-xl border border-sky-200 p-4 flex items-center justify-center gap-2 text-xs font-semibold text-sky-900"
                                  >
                                    <Loader2 className="w-4 h-4 animate-spin text-sky-700" />
                                    <span>Creando imagen explicativa paso a paso de forma autónoma...</span>
                                  </div>
                                )}

                                {visualMap[msg.id]?.url && (
                                  <div className="bg-white rounded-xl border border-sky-200 p-2.5 space-y-2">
                                    <img
                                      src={visualMap[msg.id].url}
                                      alt={visualMap[msg.id].caption || data.sugerenciaVisual || 'Esquema visual'}
                                      className="w-full max-w-lg mx-auto rounded-lg border border-slate-200"
                                    />
                                    <div className="flex justify-end">
                                      <a
                                        href={visualMap[msg.id].url}
                                        download={
                                          visualMap[msg.id].url?.startsWith('data:image/svg+xml')
                                            ? `impulsa-esquema-${msg.id}.svg`
                                            : `impulsa-ilustracion-${msg.id}.png`
                                        }
                                        className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-800 hover:underline"
                                      >
                                        <Download className="w-3 h-3" />
                                        <span>Descargar apoyo visual</span>
                                      </a>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Cápsula de video educativo autónomo */}
                            {(data.tipoApoyoAutonomo === 'video' ||
                              videoCapsuleMap[msg.id]?.loading ||
                              videoCapsuleMap[msg.id]?.scenes ||
                              videoCapsuleMap[msg.id]?.error) && (
                              <div className="space-y-2" aria-label="Video explicativo generado automáticamente">
                                {videoCapsuleMap[msg.id]?.loading && (
                                  <div
                                    role="status"
                                    aria-live="polite"
                                    className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 flex items-center gap-2.5 text-xs font-semibold text-indigo-950"
                                  >
                                    <Loader2 className="w-4 h-4 animate-spin text-indigo-700 shrink-0" />
                                    <span>Creando video educativo con escenas visuales y narración en español...</span>
                                  </div>
                                )}
                                {videoCapsuleMap[msg.id]?.error && (
                                  <p role="alert" className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
                                    {videoCapsuleMap[msg.id].error}
                                  </p>
                                )}
                                {videoCapsuleMap[msg.id]?.scenes && (
                                  <AutonomousVideoPlayer
                                    title={videoCapsuleMap[msg.id].title || data.resumenLecturaFacil}
                                    scenes={videoCapsuleMap[msg.id].scenes || []}
                                    audioDataUrl={videoCapsuleMap[msg.id].audioDataUrl}
                                    modelUsed={videoCapsuleMap[msg.id].modelUsed}
                                    compact={true}
                                  />
                                )}
                              </div>
                            )}

                            {/* Mini-reto de comprensión interactivo */}
                            {data.preguntaComprobacion && steps.length > 0 && (
                              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 space-y-2">
                                <p className="text-xs font-bold text-amber-900">
                                  Comprueba lo aprendido
                                </p>
                                <p className="text-sm font-semibold text-slate-900">
                                  {data.preguntaComprobacion.pregunta}
                                </p>
                                <div className="grid grid-cols-1 gap-1.5">
                                  {data.preguntaComprobacion.opciones.map((opt, idx) => {
                                    const isChosen = chosenQuizIdx === idx;
                                    const isCorrect = idx === data.preguntaComprobacion.respuestaCorrectaIndex;
                                    let btnStyle = 'bg-white border-slate-200 text-slate-800 hover:border-amber-400';
                                    if (chosenQuizIdx !== undefined) {
                                      if (isCorrect) btnStyle = 'bg-emerald-100 border-emerald-500 text-emerald-950 font-bold';
                                      else if (isChosen) btnStyle = 'bg-rose-100 border-rose-400 text-rose-900';
                                    }
                                    return (
                                      <button
                                        key={idx}
                                        type="button"
                                        onClick={() => {
                                          setQuizAnswers((prev) => ({ ...prev, [msg.id]: idx }));
                                          setNvdaAnnouncement(
                                            idx === data.preguntaComprobacion.respuestaCorrectaIndex
                                              ? data.preguntaComprobacion.retroalimentacionPositiva
                                              : `Pista: ${data.preguntaComprobacion.retroalimentacionPositiva}`
                                          );
                                        }}
                                        className={`text-left px-3 py-2 rounded-lg border text-xs sm:text-sm font-medium transition-colors ${btnStyle}`}
                                      >
                                        {opt}
                                      </button>
                                    );
                                  })}
                                </div>
                                {chosenQuizIdx !== undefined && (
                                  <p
                                    role="status"
                                    aria-live="polite"
                                    className="text-xs font-semibold text-emerald-900 bg-white/90 p-2 rounded-lg border border-emerald-200"
                                  >
                                    {chosenQuizIdx === data.preguntaComprobacion.respuestaCorrectaIndex
                                      ? data.preguntaComprobacion.retroalimentacionPositiva
                                      : `Pista: ${data.preguntaComprobacion.retroalimentacionPositiva}`}
                                  </p>
                                )}
                              </div>
                            )}

                            {/* Pregunta progresiva: ¿Cómo entiendes mejor? + opciones sucesivas */}
                            <div className="bg-white border border-blue-200 rounded-xl p-3.5 space-y-2.5">
                              <p className="text-xs sm:text-sm font-bold text-slate-900">
                                {data.preguntaAdaptacion || '¿Cómo entiendes mejor para seguir avanzando?'}
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {adaptationOptions.map((opt) => (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    disabled={isSending}
                                    onClick={() => handleChooseAdaptationOption(opt)}
                                    className={`text-left px-3 py-2 rounded-xl border text-xs font-semibold transition-colors flex items-center gap-2 disabled:opacity-50 ${
                                      isLatestAssistant
                                        ? 'bg-blue-50/60 hover:bg-blue-100/80 border-blue-200 text-slate-900'
                                        : 'bg-slate-50 hover:bg-blue-50 border-slate-200 text-slate-700'
                                    }`}
                                  >
                                    <span aria-hidden="true">{opt.emoji}</span>
                                    <span>{opt.etiqueta}</span>
                                  </button>
                                ))}
                              </div>

                               <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                                 {/* Controles rápidos de extensión y ejemplo */}
                                 <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Ajustar nivel de detalle">
                                   <button
                                     type="button"
                                     disabled={isSending}
                                     onClick={() =>
                                       handleSendMessage(
                                         'Resume tu explicación anterior de forma más breve, en máximo 3 frases simples.'
                                       )
                                     }
                                     className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 text-slate-700 font-semibold"
                                   >
                                     Más breve
                                   </button>
                                   <button
                                     type="button"
                                     disabled={isSending}
                                     onClick={() =>
                                       handleSendMessage(
                                         'Explícame el punto anterior con más detalle y paso a paso.'
                                       )
                                     }
                                     className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 text-slate-700 font-semibold"
                                   >
                                     Más detallada
                                   </button>
                                   <button
                                     type="button"
                                     disabled={isSending}
                                     onClick={() =>
                                       handleSendMessage(
                                         'Dame un ejemplo concreto y cotidiano de lo que acabas de explicar.'
                                       )
                                     }
                                     className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 text-slate-700 font-semibold"
                                   >
                                     Con un ejemplo
                                   </button>
                                 </div>

                                 <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Cambiar formato de esta respuesta">
                                   <button
                                     type="button"
                                     onClick={() => handleGenerateInlineVisual(msg, true)}
                                     disabled={Boolean(visualMap[msg.id]?.loading)}
                                     className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-900 font-semibold whitespace-nowrap shrink-0 disabled:opacity-60"
                                   >
                                     <Eye className="w-3.5 h-3.5" />
                                     <span>
                                       {visualMap[msg.id]?.loading
                                         ? 'Creando imagen...'
                                         : 'Ver en Imagen'}
                                     </span>
                                   </button>

                                   <button
                                     type="button"
                                     disabled={isSending}
                                     onClick={() =>
                                       handleSendMessage(
                                         'Explícame esta misma respuesta en texto paso a paso numerado con frases claras.',
                                         [],
                                         'tdah_estructura',
                                         'texto'
                                       )
                                     }
                                     className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900 font-semibold whitespace-nowrap shrink-0 disabled:opacity-60"
                                   >
                                     <FileText className="w-3.5 h-3.5" />
                                     <span>Texto paso a paso</span>
                                   </button>

                                   <button
                                     type="button"
                                     onClick={() => handleGenerateInlineVideo(msg)}
                                     disabled={Boolean(videoCapsuleMap[msg.id]?.loading)}
                                     className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-violet-200 bg-violet-50 hover:bg-violet-100 text-violet-900 font-semibold whitespace-nowrap shrink-0 disabled:opacity-60"
                                   >
                                     <Film className="w-3.5 h-3.5" />
                                     <span>
                                       {videoCapsuleMap[msg.id]?.loading
                                         ? 'Creando video...'
                                         : 'Ver en Video'}
                                     </span>
                                   </button>

                                   <button
                                     type="button"
                                     onClick={() => handlePlayOrGenerateAudio(msg)}
                                     disabled={Boolean(audioMap[msg.id]?.loading)}
                                     className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 font-semibold whitespace-nowrap shrink-0 disabled:opacity-60"
                                   >
                                     <Volume2 className="w-3.5 h-3.5" />
                                     <span>
                                       {audioMap[msg.id]?.loading
                                         ? 'Generando audio...'
                                         : audioMap[msg.id]?.url
                                         ? 'Escuchar Audio (.wav)'
                                         : 'Escuchar en Audio'}
                                     </span>
                                   </button>

                                   <button
                                     type="button"
                                     aria-disabled={!capabilities.lscVideoConnected}
                                     aria-describedby="tutor-unconnected-multimodal-note"
                                     onClick={() => {
                                       const notice =
                                         'La interpretación automática en Lengua de Señas (LSC) aún no está disponible (sin backend conectado).';
                                       setUnconnectedNotice(notice);
                                       setNvdaAnnouncement(notice);
                                     }}
                                     className="px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-100 text-slate-600 font-semibold cursor-not-allowed"
                                   >
                                     Video LSC (Sin backend)
                                   </button>
                                 </div>
                               </div>

                               {/* Remisión a canales institucionales verificados si es consulta administrativa/normativa */}
                               {data.requiereCanalOficial && institutionalChannels.length > 0 && (
                                 <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 space-y-1.5 text-xs">
                                   <p className="font-bold text-indigo-950">
                                     Consulta fuera del repositorio pedagógico · Canales oficiales verificados:
                                   </p>
                                   <ul className="space-y-1">
                                     {institutionalChannels.map((ch) => (
                                       <li key={ch.id}>
                                         <a
                                           href={ch.url}
                                           target="_blank"
                                           rel="noopener noreferrer"
                                           className="inline-flex items-center gap-1 font-semibold text-blue-800 hover:underline"
                                         >
                                           <span>{ch.nombre}</span>
                                           <ExternalLink className="w-3 h-3 shrink-0" />
                                         </a>
                                       </li>
                                     ))}
                                   </ul>
                                 </div>
                               )}

                               {/* Valoración de claridad, utilidad y satisfacción */}
                               <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                                 <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Valorar claridad y utilidad de la respuesta">
                                   <span className="font-semibold text-slate-700 flex items-center gap-1">
                                     <ThumbsUp className="w-3 h-3 text-blue-600" />
                                     <span>¿Fue clara y útil?</span>
                                   </span>
                                   {(
                                     [
                                       ['muy_clara', 'Muy clara y útil'],
                                       ['confusa', 'Confusa'],
                                       ['mas_apoyo', 'Necesito más apoyo']
                                     ] as ['muy_clara' | 'confusa' | 'mas_apoyo', string][]
                                   ).map(([val, label]) => {
                                     const selected = ratedMessages[msg.id]?.clarity === val;
                                     return (
                                       <button
                                         key={val}
                                         type="button"
                                         aria-pressed={selected}
                                         onClick={() => {
                                           const current = ratedMessages[msg.id] || {};
                                           setRatedMessages((prev) => ({
                                             ...prev,
                                             [msg.id]: { ...current, clarity: val }
                                           }));
                                           saveExperienceFeedback({
                                             id: msg.id,
                                             messageId: msg.id,
                                             clarityRating: val,
                                             satisfactionRating: current.satisfaction,
                                             timestamp: new Date().toISOString()
                                           });
                                           onRateFeedback?.(val, 'autonomo');
                                           setNvdaAnnouncement(`Gracias por tu valoración: ${label}.`);
                                         }}
                                         className={`px-2 py-0.5 rounded-lg border font-semibold ${
                                           selected
                                             ? 'bg-emerald-100 border-emerald-400 text-emerald-950'
                                             : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                         }`}
                                       >
                                         {label}
                                       </button>
                                     );
                                   })}
                                 </div>

                                 <div className="flex items-center gap-1.5" role="group" aria-label="Satisfacción con la experiencia">
                                   <span className="font-semibold text-slate-700">Experiencia:</span>
                                   {(
                                     [
                                       ['satisfecho', 'Satisfecho'],
                                       ['mejorable', 'Mejorable']
                                     ] as ['satisfecho' | 'mejorable', string][]
                                   ).map(([sat, label]) => {
                                     const selected = ratedMessages[msg.id]?.satisfaction === sat;
                                     return (
                                       <button
                                         key={sat}
                                         type="button"
                                         aria-pressed={selected}
                                         onClick={() => {
                                           const current = ratedMessages[msg.id] || {};
                                           setRatedMessages((prev) => ({
                                             ...prev,
                                             [msg.id]: { ...current, satisfaction: sat }
                                           }));
                                           saveExperienceFeedback({
                                             id: msg.id,
                                             messageId: msg.id,
                                             clarityRating: current.clarity || 'muy_clara',
                                             satisfactionRating: sat,
                                             timestamp: new Date().toISOString()
                                           });
                                           setNvdaAnnouncement(`Satisfacción registrada: ${label}.`);
                                         }}
                                         className={`px-2 py-0.5 rounded-lg border font-semibold ${
                                           selected
                                             ? 'bg-blue-100 border-blue-400 text-blue-950'
                                             : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                         }`}
                                       >
                                         {label}
                                       </button>
                                     );
                                   })}
                                 </div>
                               </div>
                            </div>
                          </>
                        ) : (
                          <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                            {msg.content}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {isSending && (
                <div
                  role="status"
                  aria-live="polite"
                  className="text-xs font-semibold text-blue-800 bg-blue-50 border border-blue-200 rounded-xl p-3"
                >
                  {isDelayed
                    ? `La respuesta está tardando más del umbral de referencia (${Math.round(latencyThresholdMs / 1000)} s). Seguimos procesándola; no tienes límite de tiempo para leer.`
                    : 'Preparando explicación adaptada a tu ritmo...'}
                </div>
              )}
              <div ref={threadEndRef} />
          </div>

          {/* Guardar pauta de estudio desde la conversación */}
          {messages.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
              <span className="text-slate-600 hc-muted">
                Convierte esta charla en una pauta paso a paso en <strong>Pautas de estudio</strong>.
              </span>
              <button
                type="button"
                onClick={handleGenerateStudyGuideline}
                disabled={isGeneratingStrategy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>{isGeneratingStrategy ? 'Creando pauta...' : 'Guardar pauta de estudio'}</span>
              </button>
            </div>
          )}

          <p id="tutor-unconnected-multimodal-note" className="text-[11px] text-slate-500">
            Nota de transparencia: las funciones marcadas como «Sin backend» (como el video interpretado en LSC) conservan foco de teclado (<code>aria-disabled</code>) hasta completar su conexión en servidor.
          </p>

          {unconnectedNotice && (
            <div
              role="status"
              aria-live="polite"
              className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold"
            >
              {unconnectedNotice}
            </div>
          )}

          {generatedStrategyTitle && (
            <div
              role="status"
              aria-live="polite"
              className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-emerald-900"
            >
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Guardada en Pautas de estudio: «{generatedStrategyTitle}»</span>
              </span>
              {onSwitchToStrategiesTab && (
                <button
                  type="button"
                  onClick={onSwitchToStrategiesTab}
                  className="text-blue-700 hover:underline font-bold shrink-0"
                >
                  Ver pautas →
                </button>
              )}
            </div>
          )}

          {chatError && (
            <div
              role="alert"
              aria-live="assertive"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex flex-wrap items-center justify-between gap-2"
            >
              <span>{chatError}</span>
              {lastFailedPayload && (
                <button
                  type="button"
                  disabled={isSending}
                  onClick={() =>
                    handleSendMessage(
                      lastFailedPayload.prompt,
                      lastFailedPayload.attachments,
                      lastFailedPayload.need,
                      lastFailedPayload.preferredFormat,
                      Boolean(lastFailedPayload.preferredFormat)
                    )
                  }
                  className="px-3 py-1 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs shrink-0 disabled:opacity-50"
                >
                  Reintentar
                </button>
              )}
            </div>
          )}

          {attachmentError && (
            <div
              role="alert"
              aria-live="assertive"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold"
            >
              {attachmentError}
            </div>
          )}

          {dictationNotice && (
            <div
              role="status"
              aria-live="polite"
              className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-medium"
            >
              {dictationNotice}
            </div>
          )}

          {/* Subida multimodal (Documento, Imagen, Video, Audio) */}
          <div className="pt-2 border-t border-slate-100">
            <AttachmentUploaderBar
              attachments={attachments}
              onChangeAttachments={setAttachments}
              onError={setAttachmentError}
              compact={false}
            />
          </div>

          {/* Caja de entrada unificada (multilínea para pegar indicaciones de un párrafo completo) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              requestFormatChoice();
            }}
            className="flex flex-col sm:flex-row sm:items-end gap-2"
          >
            <div className="flex-1 space-y-1">
              <label htmlFor="tutor-chat-input" className="sr-only">
                Escribe tu duda, pega un párrafo de instrucción o comenta qué archivo subiste
              </label>
              <textarea
                ref={inputTextareaRef}
                id="tutor-chat-input"
                rows={2}
                maxLength={4000}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (!isSending && (inputText.trim() || attachments.length > 0)) {
                      requestFormatChoice();
                    }
                  }
                }}
                placeholder="Escribe tu duda, pega un párrafo completo de una instrucción o comenta qué archivo subiste..."
                className="w-full resize-none border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 leading-relaxed focus:ring-2 focus:ring-blue-500 focus:outline-none min-h-[56px] max-h-[160px] overflow-y-auto"
              />
              {inputText.length > 200 && (
                <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
                  <span>Párrafo detectado: Impulsa analizará todas las condiciones paso a paso.</span>
                  <span className="tabular-nums">{inputText.length}/4000</span>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDictate}
                aria-label="Dictar pregunta con el micrófono"
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold whitespace-nowrap transition-colors ${
                  isDictating
                    ? 'bg-red-50 text-red-700 border-red-300'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {isDictating ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{isDictating ? 'Escuchando...' : 'Dictar'}</span>
              </button>
              <button
                type="submit"
                disabled={isSending || (!inputText.trim() && attachments.length === 0)}
                className="hc-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-xs whitespace-nowrap disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>Enviar</span>
              </button>
            </div>
          </form>

          {/* Aviso de protección de datos de Colombia (recopilación mínima, sin entrenamiento externo no autorizado) */}
          <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 hc-muted flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Protección de datos (Colombia · Ley 1581 de 2012):</strong> Recopilación mínima sin entrenamiento externo no autorizado. Evita incluir datos sensibles.
            </span>
            {onOpenLegalNotice && (
              <button
                type="button"
                onClick={onOpenLegalNotice}
                className="font-semibold text-blue-700 hover:underline shrink-0"
              >
                Derechos y privacidad
              </button>
            )}
          </div>
        </div>
      )}

      {/* PANEL SECUNDARIO: PERSONALIZADOR MANUAL DE GUÍAS PEDAGÓGICAS */}
      {subTab === 'pedagogia' && (
        <PedagogyPersonalizer
          pedagogicalNeed={pedagogicalNeed}
          onChangePedagogicalNeed={onChangePedagogicalNeed}
          customResources={customResources}
          onCreateResource={onCreateResource}
          onToggleResourceActive={onToggleResourceActive}
          onDeleteResource={onDeleteResource}
          isSignedIn={isSignedIn}
          onRequestSignIn={onRequestSignIn}
        />
      )}

      {/* PANEL SECUNDARIO: VOZ EN TIEMPO REAL */}
      {subTab === 'voz' && (
        <LiveVoiceTutor
          pedagogicalNeed={pedagogicalNeed}
          activeResources={activeCustomResources}
        />
      )}
    </div>
  );
};
