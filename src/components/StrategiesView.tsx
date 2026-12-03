import React, { useState } from 'react';
import { HistoryItem, SavedStrategy } from '../types/impulsa.ts';
import {
  BookmarkCheck,
  Clock,
  ArrowRight,
  Trash2,
  ShieldCheck,
  UserCheck,
  Sparkles,
  CheckCircle2,
  MessageSquareText
} from 'lucide-react';

interface StrategiesViewProps {
  history: HistoryItem[];
  savedStrategies: SavedStrategy[];
  onReopenQuery: (item: HistoryItem) => void;
  onRemoveHistoryItem?: (id: string) => void;
  onRemoveSavedStrategy: (id: string) => void;
  onSwitchToResourcesTab: () => void;
  onSwitchToChat?: () => void;
  isAdmin?: boolean;
  hasActiveChat?: boolean;
  isGeneratingFromChat?: boolean;
  onGenerateStrategyFromChat?: () => Promise<void> | void;
  chatStrategyNotice?: string | null;
  onDeleteAllUserData?: () => Promise<string>;
}

export const StrategiesView: React.FC<StrategiesViewProps> = ({
  history,
  savedStrategies,
  onReopenQuery,
  onRemoveHistoryItem,
  onRemoveSavedStrategy,
  onSwitchToResourcesTab,
  onSwitchToChat,
  isAdmin = false,
  hasActiveChat = false,
  isGeneratingFromChat = false,
  onGenerateStrategyFromChat,
  chatStrategyNotice = null,
  onDeleteAllUserData
}) => {
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const [deletionNotice, setDeletionNotice] = useState<string | null>(null);
  const [deletionError, setDeletionError] = useState<string | null>(null);

  const handleConfirmControlledDeletion = async () => {
    if (!onDeleteAllUserData || isDeletingAll) return;
    setIsDeletingAll(true);
    setDeletionError(null);
    setDeletionNotice(null);
    try {
      const msg = await onDeleteAllUserData();
      setDeletionNotice(msg);
      setConfirmDeleteAll(false);
    } catch (err) {
      setDeletionError(
        err instanceof Error
          ? err.message
          : 'No pudimos completar la supresión de tus datos en este momento.'
      );
    } finally {
      setIsDeletingAll(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-12 animate-in fade-in duration-200">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-extrabold tracking-widest uppercase text-blue-700 mb-1 flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5" />
            <span>TU ESPACIO DE APRENDIZAJE</span>
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-2 tracking-tight">
            Pautas de estudio
          </h1>
          <p className="text-sm sm:text-base text-slate-600 hc-muted leading-relaxed">
            Aquí encuentras tus consultas anteriores y las pautas de estudio pedagógicas generadas según tus chats o guardadas para estudiar a tu ritmo.
          </p>
        </div>

        <div className="self-start sm:self-auto flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Recopilación mínima activa</span>
          </span>
        </div>
      </div>

      {/* Tarjeta de generación de pauta pedagógica según el chat */}
      <div className="mb-8 bg-blue-50/80 border-2 border-blue-200 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hc-card">
        <div className="space-y-1">
          <p className="text-xs font-extrabold uppercase tracking-wider text-blue-800 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span>Estrategia pedagógica personalizada</span>
          </p>
          <p className="text-sm font-bold text-slate-900">
            {hasActiveChat
              ? 'Tu conversación con el Tutor IA está lista para convertirse en una pauta de estudio.'
              : 'Conversa con el Tutor IA (o sube un archivo en Inicio) para generar una pauta adaptada a tu tema.'}
          </p>
        </div>

        {hasActiveChat && onGenerateStrategyFromChat ? (
          <button
            type="button"
            onClick={onGenerateStrategyFromChat}
            disabled={isGeneratingFromChat}
            className="hc-btn-primary shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-sm disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {isGeneratingFromChat
                ? 'Generando pauta...'
                : 'Generar pauta desde mi chat'}
            </span>
          </button>
        ) : (
          onSwitchToChat && (
            <button
              type="button"
              onClick={onSwitchToChat}
              className="hc-btn-primary shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-sm"
            >
              <MessageSquareText className="w-4 h-4" />
              <span>Ir al Chat Tutor IA</span>
            </button>
          )
        )}
      </div>

      {chatStrategyNotice && (
        <div
          role="status"
          aria-live="polite"
          className="mb-6 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-bold flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{chatStrategyNotice}</span>
        </div>
      )}

      {/* Sección 1: Pautas de estudio guardadas */}
      <section className="mb-10">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 mb-3 flex items-center gap-2">
          <BookmarkCheck className="w-4 h-4 text-amber-600" />
          <span>Pautas de estudio guardadas</span>
        </h2>

        {savedStrategies.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-300 p-6 text-sm text-slate-500 hc-muted bg-white/50 text-center space-y-2">
            <p>Todavía no tienes pautas de estudio guardadas.</p>
            {isAdmin ? (
              <button
                type="button"
                onClick={onSwitchToResourcesTab}
                className="text-blue-600 font-bold hover:underline"
              >
                Explorar recursos administrativos
              </button>
            ) : (
              onSwitchToChat && (
                <button
                  type="button"
                  onClick={onSwitchToChat}
                  className="text-blue-600 font-bold hover:underline"
                >
                  Hablar con el Tutor IA para crear tu primera pauta
                </button>
              )
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {savedStrategies.map((st) => (
              <div
                key={st.id}
                className="bg-white rounded-2xl border-2 border-slate-200 p-5 flex flex-col gap-3 hc-card shadow-xs hover:border-blue-200 transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <span className="inline-block text-[11px] font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full mb-1.5 border border-blue-200/60">
                      {st.formato}
                    </span>
                    <h3 className="font-bold text-slate-900 text-sm sm:text-base mb-1">
                      {st.titulo}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 hc-muted leading-relaxed font-normal">
                      {st.descripcion}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveSavedStrategy(st.id)}
                    aria-label={`Eliminar pauta ${st.titulo}`}
                    className="self-start p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                    title="Eliminar de Pautas de estudio"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {Array.isArray(st.pasosClave) && st.pasosClave.length > 0 && (
                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-2">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                      Pasos pedagógicos recomendados:
                    </p>
                    <ol className="space-y-1.5">
                      {st.pasosClave.map((paso, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-slate-800 leading-relaxed">
                          <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-800 font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <span>{paso}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                <p className="text-[10px] text-slate-400">
                  Guardado el {st.fechaGuardado}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sección 2: Tus consultas anteriores */}
      <section className="mb-10">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 mb-3 flex items-center gap-2">
          <Clock className="w-4 h-4 text-blue-600" />
          <span>Tus consultas recientes</span>
        </h2>

        {history.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-300 p-6 text-sm text-slate-500 hc-muted bg-white/50 text-center">
            Aún no has realizado consultas en esta sesión. Puedes preguntar o subir archivos desde Inicio.
          </div>
        ) : (
          <div className="space-y-3">
            {history.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-2xl border-2 border-slate-200 p-4 sm:p-5 hover:border-blue-400 hover:shadow-md transition-all hc-card flex items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => onReopenQuery(item)}
                  className="flex-1 text-left group flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-bold text-slate-900 text-sm sm:text-base mb-1 group-hover:text-blue-600 transition-colors">
                      {item.pregunta}
                    </p>
                    <p className="text-xs text-slate-500 hc-muted">
                      {item.fecha} · <span className="text-slate-700 font-medium">{item.modo}</span>
                    </p>
                  </div>
                  <div className="shrink-0 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-1 transition-all">
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </button>
                {onRemoveHistoryItem && (
                  <button
                    type="button"
                    onClick={() => onRemoveHistoryItem(item.id)}
                    aria-label={`Eliminar consulta reciente ${item.pregunta}`}
                    title="Eliminar consulta reciente"
                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sección 3: Gestión y supresión controlada de datos (Ley 1581 de 2012) */}
      {onDeleteAllUserData && (
        <section
          aria-labelledby="ley1581-deletion-heading"
          className="bg-rose-50/70 border-2 border-rose-200 rounded-3xl p-5 sm:p-6 space-y-3 hc-card"
        >
          <div className="space-y-1">
            <h2
              id="ley1581-deletion-heading"
              className="text-sm sm:text-base font-bold text-rose-950 flex items-center gap-2"
            >
              <Trash2 className="w-4 h-4 text-rose-700" />
              <span>Gestión y supresión controlada de datos (Ley 1581 de 2012)</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              En cumplimiento de la Ley Estatutaria 1581 de 2012 de Colombia, puedes eliminar de manera controlada todas tus pautas guardadas, historial de consultas, sesiones de chat y preferencias almacenadas.
            </p>
          </div>

          {!confirmDeleteAll ? (
            <button
              type="button"
              onClick={() => setConfirmDeleteAll(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-rose-100 border border-rose-300 text-rose-900 text-xs sm:text-sm font-bold transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Suprimir todos mis datos personales</span>
            </button>
          ) : (
            <div className="bg-white border border-rose-300 rounded-2xl p-4 space-y-3">
              <p className="text-xs sm:text-sm font-bold text-rose-950">
                Esta acción borrará tus conversaciones, pautas guardadas y preferencias locales o en la nube. ¿Deseas continuar?
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleConfirmControlledDeletion}
                  disabled={isDeletingAll}
                  className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold disabled:opacity-50"
                >
                  {isDeletingAll ? 'Suprimiendo datos...' : 'Confirmar supresión definitiva'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAll(false)}
                  disabled={isDeletingAll}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {deletionNotice && (
            <div
              role="status"
              aria-live="assertive"
              className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-semibold flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>{deletionNotice}</span>
            </div>
          )}

          {deletionError && (
            <div
              role="alert"
              aria-live="assertive"
              className="p-3.5 rounded-2xl bg-rose-100 border border-rose-300 text-rose-950 text-xs sm:text-sm font-semibold"
            >
              {deletionError}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
