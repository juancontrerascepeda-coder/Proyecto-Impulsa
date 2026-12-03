import React from 'react';
import { AppTab } from './Navbar.tsx';

interface FooterProps {
  onSelectTab: (tab: AppTab) => void;
  onOpenLegalNotice?: () => void;
  isAdmin?: boolean;
}

export const Footer: React.FC<FooterProps> = ({
  onSelectTab,
  onOpenLegalNotice,
  isAdmin = false
}) => {
  return (
    <footer className="relative overflow-hidden bg-white border-t border-slate-200/80 mt-auto hc-card">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-4">
        <p className="text-xs sm:text-sm text-slate-600 hc-muted max-w-3xl leading-relaxed">
          <strong className="text-slate-900 font-bold">La IA puede cometer errores.</strong> Sus respuestas son una guía pedagógica para tu estudio autónomo y no reemplazan a tu docente, tutor ni equipo de apoyo educativo.
        </p>

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs text-slate-700 hc-muted space-y-1.5 leading-relaxed">
          <p>
            <strong className="text-slate-900">© 2026 Impulsa · Todos los derechos de autor son reservados.</strong>
          </p>
          <p>
            <strong className="text-slate-900">Protección de datos personales (Colombia):</strong> El tratamiento cumple la <strong>Ley 1581 de 2012</strong> y el <strong>Decreto 1377 de 2013</strong> (Habeas Data), con derecho a actualización y supresión controlada de tus registros.
          </p>
          <p>
            <strong className="text-slate-900">Recopilación mínima y privacidad:</strong> Solo guardamos los datos estrictamente necesarios para tu sesión y <strong>no utilizamos tus conversaciones para entrenamiento externo no autorizado</strong>. Evita escribir datos sensibles.
          </p>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 hc-muted">
          <span>Impulsa · Asistente educativo multimodal DUA · WCAG 2.2 AA</span>
          <div className="flex flex-wrap items-center gap-4 font-medium">
            <button
              type="button"
              onClick={() => onSelectTab('inicio')}
              className="hover:text-blue-600 transition-colors"
            >
              Inicio y Tutor IA
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('ayuda')}
              className="hover:text-blue-600 transition-colors"
            >
              Ayuda y accesibilidad
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onSelectTab('recursos')}
                className="hover:text-blue-600 transition-colors"
              >
                Recursos (Admin)
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectTab('estrategias')}
              className="hover:text-blue-600 transition-colors"
            >
              Pautas de estudio
            </button>
            {onOpenLegalNotice && (
              <button
                type="button"
                onClick={onOpenLegalNotice}
                className="text-blue-700 font-bold hover:underline transition-colors"
              >
                Derechos de autor y datos (Colombia)
              </button>
            )}
          </div>
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none select-none pt-3 border-t border-slate-100/80 flex flex-col items-center justify-center text-center"
        >
          <span className="font-serif-display italic text-[clamp(1.2rem,2.8vw,1.9rem)] font-semibold tracking-wide text-slate-900/[0.16] hc-muted">
            La IA puede cometer errores
          </span>
          <span className="text-[11px] text-slate-400/90 hc-muted mt-0.5">
            Verifica siempre la información importante con tu docente o guía de apoyo
          </span>
        </div>
      </div>
    </footer>
  );
};
