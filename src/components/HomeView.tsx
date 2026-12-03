import React, { useState } from 'react';
import type {
  CategoryKey,
  ChatAttachment,
  ChatMessageItem,
  CustomPedagogicalResource,
  GeneratedStudyStrategy,
  InstitutionalChannel,
  ModalityKey,
  PedagogicalNeed
} from '../types/impulsa.ts';
import { TutorChatView } from './TutorChatView.tsx';
import { useVoiceWakeCommand } from '../hooks/useVoiceWakeCommand.ts';
import { BookHeart, Mic, MicOff, Radio } from 'lucide-react';

export type HomeWorkspaceMode = 'guia' | 'chat' | 'pedagogia' | 'voz';

interface HomeViewProps {
  activeMode: HomeWorkspaceMode;
  onChangeMode: (mode: HomeWorkspaceMode) => void;
  externalPrompt?: string | null;
  onConsumedExternalPrompt?: () => void;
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
  onOpenLegalNotice?: () => void;
  onChatMessagesChange?: (msgs: ChatMessageItem[]) => void;
  onSaveStudyGuideline?: (strategy: GeneratedStudyStrategy) => void;
  onSwitchToStrategiesTab?: () => void;
  onRecordHistory?: (queryText: string, need: PedagogicalNeed) => void;
  onRateFeedback?: (rating: 'muy_clara' | 'confusa' | 'mas_apoyo', categoria: CategoryKey) => void;
  institutionalChannels?: InstitutionalChannel[];
  latencyThresholdMs?: number;
}

export const HomeView: React.FC<HomeViewProps> = ({
  activeMode,
  onChangeMode,
  externalPrompt = null,
  onConsumedExternalPrompt,
  pedagogicalNeed,
  onChangePedagogicalNeed,
  customResources,
  onCreateResource,
  onToggleResourceActive,
  onDeleteResource,
  isSignedIn,
  getIdToken,
  onRequestSignIn,
  onOpenLegalNotice,
  onChatMessagesChange,
  onSaveStudyGuideline,
  onSwitchToStrategiesTab,
  onRecordHistory,
  onRateFeedback,
  institutionalChannels,
  latencyThresholdMs
}) => {
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [pendingTutorPrompt, setPendingTutorPrompt] = useState<string | null>(null);
  const [pendingTutorAttachments, setPendingTutorAttachments] = useState<ChatAttachment[] | null>(null);

  const effectiveSubTab: 'chat' | 'pedagogia' | 'voz' =
    activeMode === 'voz' || activeMode === 'pedagogia' ? activeMode : 'chat';

  const {
    isSupported: isWakeSupported,
    isWakeActive,
    heardTranscript,
    wakeStatus,
    wakeError,
    toggleWakeListening
  } = useVoiceWakeCommand({
    onWakeQuery: (extractedQuery) => {
      setVoiceNotice(`Comando de voz activado: «${extractedQuery}»`);
      setTimeout(() => setVoiceNotice(null), 4000);
      onChangeMode('chat');
      setPendingTutorPrompt(extractedQuery);
    }
  });

  const activeCustomCount = customResources.filter((r) => r.isActiveInAi).length;
  const combinedPendingPrompt = pendingTutorPrompt || externalPrompt;
  const handleConsumedCombinedPrompt = () => {
    if (pendingTutorPrompt) setPendingTutorPrompt(null);
    if (externalPrompt) onConsumedExternalPrompt?.();
  };

  return (
    <div className="hero-gradient pb-12">
      {/* Cabecera compacta y unificada */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-4 text-center space-y-2">
        <h1 className="font-serif-display text-3xl sm:text-4xl text-slate-900 leading-tight tracking-tight [text-wrap:balance]">
          Hola, ¿en qué te puedo{' '}
          <span className="italic text-blue-600 font-normal">ayudar hoy?</span>
        </h1>

        <p className="text-slate-600 hc-muted text-sm max-w-xl mx-auto leading-relaxed">
          Haz tu pregunta o sube un archivo y elige directo en el chat si quieres la respuesta en imagen, texto paso a paso, video o audio.
        </p>

        {/* Controles secundarios compactos */}
        <div className="pt-2 flex flex-wrap items-center justify-center gap-2 text-xs">
          <button
            type="button"
            role="switch"
            aria-checked={isWakeActive}
            aria-label="Activar comando de voz Impulsa ayúdame a"
            onClick={toggleWakeListening}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-semibold whitespace-nowrap transition-colors ${
              isWakeActive
                ? 'bg-emerald-600 text-white border-emerald-700'
                : 'bg-white hover:bg-blue-50 text-slate-700 border-slate-200'
            }`}
          >
            {isWakeActive ? <MicOff className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5 text-blue-600" />}
            <span>
              {isWakeActive ? 'Escuchando «Impulsa, ayúdame a...»' : 'Voz activa: «Impulsa, ayúdame a...»'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onChangeMode(effectiveSubTab === 'voz' ? 'chat' : 'voz')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-semibold whitespace-nowrap transition-colors ${
              effectiveSubTab === 'voz'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Voz en vivo</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeMode(effectiveSubTab === 'pedagogia' ? 'chat' : 'pedagogia')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-semibold whitespace-nowrap transition-colors ${
              effectiveSubTab === 'pedagogia'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            <BookHeart className="w-3.5 h-3.5" />
            <span>Guías{activeCustomCount > 0 ? ` (${activeCustomCount})` : ''}</span>
          </button>
        </div>

        {(wakeError || wakeStatus || voiceNotice || (!isWakeSupported && isWakeActive)) && (
          <p
            aria-live="polite"
            className="max-w-xl mx-auto text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 rounded-xl px-3 py-1.5"
          >
            {voiceNotice ||
              wakeError ||
              `${wakeStatus}${heardTranscript ? ` (${heardTranscript})` : ''}`}
          </p>
        )}
      </div>

      {/* Espacio Conversacional Unificado */}
      <TutorChatView
        embeddedMode={true}
        initialSubTab={effectiveSubTab}
        onChangeSubTab={(next) => onChangeMode(next)}
        pendingPrompt={combinedPendingPrompt}
        onConsumedPendingPrompt={handleConsumedCombinedPrompt}
        pendingAttachments={pendingTutorAttachments}
        onConsumedPendingAttachments={() => setPendingTutorAttachments(null)}
        onMessagesChange={onChatMessagesChange}
        onSaveStudyGuideline={onSaveStudyGuideline}
        onSwitchToStrategiesTab={onSwitchToStrategiesTab}
        pedagogicalNeed={pedagogicalNeed}
        onChangePedagogicalNeed={onChangePedagogicalNeed}
        customResources={customResources}
        onCreateResource={onCreateResource}
        onToggleResourceActive={onToggleResourceActive}
        onDeleteResource={onDeleteResource}
        isSignedIn={isSignedIn}
        getIdToken={getIdToken}
        onRequestSignIn={onRequestSignIn}
        onOpenLegalNotice={onOpenLegalNotice}
        onRecordHistory={onRecordHistory}
        onRateFeedback={onRateFeedback}
        institutionalChannels={institutionalChannels}
        latencyThresholdMs={latencyThresholdMs}
      />
    </div>
  );
};
