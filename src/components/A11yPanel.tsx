import React, { useState } from 'react';
import { AccessibilitySettings, ModalityKey } from '../types/impulsa.ts';
import { Type, Eye, Sparkles, Settings, X, Check } from 'lucide-react';

interface A11yPanelProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AccessibilitySettings;
  onUpdateSettings: (newSettings: Partial<AccessibilitySettings>) => void;
}

export const A11yPanel: React.FC<A11yPanelProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings
}) => {
  const [liveStatus, setLiveStatus] = useState('');

  if (!isOpen) return null;

  const applySetting = (partial: Partial<AccessibilitySettings>, announcement: string) => {
    onUpdateSettings(partial);
    setLiveStatus(announcement);
  };

  return (
    <div
      role="dialog"
      aria-label="Panel de Ajustes de Accesibilidad (WCAG 2.2 y DUA)"
      aria-modal="true"
      className="absolute right-0 top-14 w-84 sm:w-96 bg-white rounded-2xl shadow-2xl border-2 border-slate-300 p-5 z-50 hc-card text-slate-800 animate-in fade-in zoom-in-95 duration-150"
    >
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {liveStatus}
      </div>

      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
            <Settings className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Accesibilidad (WCAG 2.2)</h3>
            <p className="text-[11px] text-slate-500 hc-muted">Personaliza lectura y navegación</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar panel de accesibilidad"
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="py-3 space-y-4 text-xs">
        {/* Tamaño de letra */}
        <div>
          <span className="block font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
            <Type className="w-3.5 h-3.5 text-blue-600" />
            <span>Tamaño de la letra</span>
          </span>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Selector de tamaño de texto">
            <button
              type="button"
              onClick={() => applySetting({ fontSize: 'normal' }, 'Tamaño de letra cambiado a normal.')}
              className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 transition-all ${
                settings.fontSize === 'normal'
                  ? 'border-blue-600 bg-blue-50 text-blue-700 shadow-xs'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {settings.fontSize === 'normal' && <Check className="w-3 h-3" />}
              <span>Normal (16px)</span>
            </button>
            <button
              type="button"
              onClick={() => applySetting({ fontSize: 'large' }, 'Tamaño de letra cambiado a grande.')}
              className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 transition-all ${
                settings.fontSize === 'large'
                  ? 'border-blue-600 bg-blue-50 text-blue-700 shadow-xs'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {settings.fontSize === 'large' && <Check className="w-3 h-3" />}
              <span>Grande (18.5px)</span>
            </button>
            <button
              type="button"
              onClick={() => applySetting({ fontSize: 'xlarge' }, 'Tamaño de letra cambiado a muy grande.')}
              className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 transition-all ${
                settings.fontSize === 'xlarge'
                  ? 'border-blue-600 bg-blue-50 text-blue-700 shadow-xs'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {settings.fontSize === 'xlarge' && <Check className="w-3 h-3" />}
              <span>Muy grande (21px)</span>
            </button>
          </div>
        </div>

        {/* Modo Alto Contraste (Opcional) */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-slate-800 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>Alto contraste (Opcional · WCAG AAA)</span>
            </p>
            <p className="text-[11px] text-slate-500 hc-muted">
              Opcional: fondo blanco puro, texto negro y bordes de 2px
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.highContrast}
            onClick={() =>
              applySetting(
                { highContrast: !settings.highContrast },
                !settings.highContrast
                  ? 'Modo de alto contraste activado.'
                  : 'Modo de alto contraste desactivado.'
              )
            }
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors shrink-0 ${
              settings.highContrast
                ? 'bg-slate-900 text-white border-black'
                : 'border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {settings.highContrast ? 'Activado ✓' : 'Opcional'}
          </button>
        </div>

        {/* Tipografía de lectura ponderada opcional */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-slate-800 flex items-center gap-1.5">
              <span className="font-serif font-bold text-blue-600">Aa</span>
              <span>Fuente de lectura ponderada (Opcional)</span>
            </p>
            <p className="text-[11px] text-slate-500 hc-muted">
              Opcional: usa tipografía de alta legibilidad con trazos diferenciados, espaciado entre letras e interlineado 1.75; puedes volver a la predeterminada en cualquier momento.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.dyslexiaFont}
            onClick={() =>
              applySetting(
                { dyslexiaFont: !settings.dyslexiaFont },
                !settings.dyslexiaFont
                  ? 'Fuente de lectura ponderada activada.'
                  : 'Fuente predeterminada restaurada.'
              )
            }
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors shrink-0 ${
              settings.dyslexiaFont
                ? 'bg-blue-600 text-white border-blue-700'
                : 'border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {settings.dyslexiaFont ? 'Activada ✓' : 'Opcional'}
          </button>
        </div>

        {/* Reducción de animaciones */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
          <div>
            <p className="font-semibold text-slate-800 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>Reducir animaciones</span>
            </p>
            <p className="text-[11px] text-slate-500 hc-muted">Evita transiciones en movimiento continuo</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.reduceMotion}
            onClick={() =>
              applySetting(
                { reduceMotion: !settings.reduceMotion },
                !settings.reduceMotion
                  ? 'Reducción de animaciones activada.'
                  : 'Animaciones estándar activadas.'
              )
            }
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors shrink-0 ${
              settings.reduceMotion
                ? 'bg-blue-600 text-white border-blue-700'
                : 'border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {settings.reduceMotion ? 'Activado ✓' : 'Desactivado'}
          </button>
        </div>

        {/* Modalidad preferida DUA */}
        <div className="pt-2 border-t border-slate-100">
          <label htmlFor="a11y-default-modality" className="block font-semibold text-slate-700 mb-1.5">
            ¿Cómo entiendes mejor por defecto? (DUA)
          </label>
          <select
            id="a11y-default-modality"
            value={settings.defaultModality}
            onChange={(e) =>
              applySetting(
                { defaultModality: e.target.value as ModalityKey },
                'Modalidad preferida actualizada.'
              )
            }
            className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 text-slate-800 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
          >
            <option value="texto">📝 Lectura Fácil (frases cortas)</option>
            <option value="imagen">🖼️ Con ejemplos visuales y pictogramas</option>
            <option value="audio">🔊 Explicado para escuchar con calma</option>
            <option value="video">🎬 Con subtítulos y apoyo secuencial</option>
          </select>
        </div>

        {/* Perfil de presentación (sin diagnósticos ni certificación) */}
        <div className="pt-2 border-t border-slate-100 space-y-1.5">
          <label htmlFor="a11y-pedagogical-need" className="block font-semibold text-slate-700">
            Perfil de presentación de las respuestas
          </label>
          <select
            id="a11y-pedagogical-need"
            value={settings.pedagogicalNeed}
            onChange={(e) =>
              applySetting(
                { pedagogicalNeed: e.target.value as AccessibilitySettings['pedagogicalNeed'] },
                'Perfil de presentación actualizado.'
              )
            }
            className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-slate-50 text-slate-800 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
          >
            <option value="lectura_facil">📘 Lectura Fácil (preferencia de redacción simple)</option>
            <option value="tdah_estructura">🪜 Paso a paso (bloques cortos con pausas)</option>
            <option value="apoyo_visual">🖼️ Con ejemplos visuales</option>
            <option value="auditivo_subtitulos">🔊 Explicado para escuchar con calma</option>
          </select>
          <p className="text-[11px] text-slate-500 hc-muted leading-snug">
            Estas opciones son preferencias de presentación, no clasificaciones por diagnóstico. La etiqueta «Lectura Fácil» describe el estilo de texto y no constituye certificación oficial; estos ajustes complementan la evaluación WCAG 2.2 nivel AA.
          </p>
        </div>
      </div>

      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() =>
            applySetting(
              {
                fontSize: 'normal',
                highContrast: false,
                dyslexiaFont: false,
                reduceMotion: false,
                defaultModality: 'texto',
                pedagogicalNeed: 'lectura_facil'
              },
              'Se restauró la presentación predeterminada.'
            )
          }
          className="px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold text-xs transition-colors"
        >
          Restablecer predeterminado
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors"
        >
          Listo
        </button>
      </div>
    </div>
  );
};
