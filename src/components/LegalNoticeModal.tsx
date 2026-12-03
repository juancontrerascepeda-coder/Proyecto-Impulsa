import React, { useState } from 'react';
import { Copyright, ShieldCheck, Lock, Trash2, CheckCircle2, X } from 'lucide-react';

interface LegalNoticeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDeleteAllUserData?: () => Promise<string>;
}

export const LegalNoticeModal: React.FC<LegalNoticeModalProps> = ({
  isOpen,
  onClose,
  onDeleteAllUserData
}) => {
  const [confirmStep, setConfirmStep] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deletionMsg, setDeletionMsg] = useState<string | null>(null);
  const [deletionErr, setDeletionErr] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleConfirmDelete = async () => {
    if (!onDeleteAllUserData || isDeleting) return;
    setIsDeleting(true);
    setDeletionErr(null);
    setDeletionMsg(null);
    try {
      const summary = await onDeleteAllUserData();
      setDeletionMsg(summary);
      setConfirmStep(false);
    } catch (err) {
      setDeletionErr(
        err instanceof Error
          ? err.message
          : 'No pudimos completar la supresión de tus datos. Intenta de nuevo.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150"
    >
      <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-2xl border-2 border-slate-300 hc-card max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-700">
              Información legal y transparencia · Lectura Fácil
            </p>
            <h2 id="legal-modal-title" className="text-xl font-bold text-slate-900 mt-0.5">
              Derechos de autor y Protección de Datos (Colombia)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar aviso legal y protección de datos"
            className="text-slate-400 hover:text-slate-800 p-1.5 rounded-xl border border-slate-200 hover:bg-slate-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <section className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-1.5">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
            <Copyright className="w-4 h-4 text-blue-700" />
            <span>1. Derechos de autor reservados</span>
          </h3>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            © 2026 Impulsa. <strong>Todos los derechos de autor son reservados.</strong> Los contenidos pedagógicos propios, interfaces accesibles, estructuras DUA y guías de la plataforma están protegidos por la normativa de propiedad intelectual vigente y no pueden reproducirse con fines comerciales sin autorización previa.
          </p>
        </section>

        <section className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-1.5">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <span>2. Protección de datos personales de Colombia</span>
          </h3>
          <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
            El tratamiento de datos personales en Impulsa se rige por la normativa de la República de Colombia, en especial la <strong>Ley Estatutaria 1581 de 2012</strong> y el <strong>Decreto 1377 de 2013</strong> (Habeas Data). Como titular tienes derecho a conocer, actualizar, rectificar y solicitar la supresión controlada de tus datos.
          </p>
        </section>

        <section className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-1.5">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-blue-900 flex items-center gap-1.5">
            <Lock className="w-4 h-4 text-blue-700" />
            <span>3. Recopilación mínima y NO entrenamiento externo</span>
          </h3>
          <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
            Impulsa aplica el principio de <strong>recopilación mínima de datos</strong>: solo almacenamos las preferencias de accesibilidad y las pautas que decidas guardar. <strong>Tus conversaciones no se utilizan para entrenar modelos externos sin tu autorización expresa.</strong>
          </p>
          <p className="text-xs text-blue-900 font-semibold pt-1">
            Recomendación de autocuidado: evita incluir tu nombre completo, número de documento, dirección o información personal sensible en tus consultas.
          </p>
        </section>

        {onDeleteAllUserData && (
          <section className="bg-rose-50/70 border border-rose-200 rounded-2xl p-4 space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-900 flex items-center gap-1.5">
              <Trash2 className="w-4 h-4 text-rose-700" />
              <span>4. Supresión controlada de datos (Ley 1581 de 2012)</span>
            </h3>
            <p className="text-xs text-slate-800 leading-relaxed">
              Puedes eliminar de forma inmediata tus sesiones de chat, pautas guardadas, preferencias locales y registros asociados a tu cuenta.
            </p>

            {!confirmStep ? (
              <button
                type="button"
                onClick={() => setConfirmStep(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-300 bg-white hover:bg-rose-100 text-rose-900 text-xs font-bold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Solicitar supresión de mis datos</span>
              </button>
            ) : (
              <div className="p-3 rounded-xl bg-white border border-rose-300 space-y-2">
                <p className="text-xs font-bold text-rose-950">
                  ¿Confirmas eliminar definitivamente tu historial, pautas y preferencias?
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    disabled={isDeleting}
                    className="px-3.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold disabled:opacity-50"
                  >
                    {isDeleting ? 'Eliminando...' : 'Sí, suprimir todos mis datos'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmStep(false)}
                    disabled={isDeleting}
                    className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            {deletionMsg && (
              <div
                role="status"
                aria-live="assertive"
                className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>{deletionMsg}</span>
              </div>
            )}

            {deletionErr && (
              <div
                role="alert"
                aria-live="assertive"
                className="p-2.5 rounded-xl bg-rose-100 border border-rose-300 text-rose-900 text-xs font-semibold"
              >
                {deletionErr}
              </div>
            )}
          </section>
        )}

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="hc-btn-primary px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
