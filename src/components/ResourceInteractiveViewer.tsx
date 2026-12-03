import React, { useState } from 'react';
import { ComparativeRow, EducationalResource } from '../types/impulsa.ts';
import {
  CheckCircle2,
  Circle,
  Copy,
  Check,
  FileText,
  HeartHandshake,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Plus,
  Sparkles,
  Volume2,
  X,
  ZoomIn
} from 'lucide-react';

interface ResourceInteractiveViewerProps {
  resource: EducationalResource;
  onClose: () => void;
  onExportPdf: (resource: EducationalResource) => void;
  onOpenInAssistant: (resource: EducationalResource) => void;
}

export const ResourceInteractiveViewer: React.FC<ResourceInteractiveViewerProps> = ({
  resource,
  onClose,
  onExportPdf,
  onOpenInAssistant
}) => {
  // Interactive tutorial checklist state
  const [doneSteps, setDoneSteps] = useState<Record<number, boolean>>({});

  // Interactive comparative chart practice state
  const [practiceMode, setPracticeMode] = useState(false);
  const [rows, setRows] = useState<ComparativeRow[]>(() =>
    resource.comparativeTable?.filas ? resource.comparativeTable.filas.map((r) => ({ ...r })) : []
  );
  const [openHints, setOpenHints] = useState<Record<number, boolean>>({});
  const [copiedTable, setCopiedTable] = useState(false);

  // Image zoom & alt text toggle
  const [zoomed, setZoomed] = useState(false);

  // Psychosocial mood check-in & speech
  const [mood, setMood] = useState<'calm' | 'doubts' | 'break' | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const toggleStep = (idx: number) => {
    setDoneSteps((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleRowChange = (idx: number, field: keyof ComparativeRow, value: string) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  };

  const handleAddPracticeRow = () => {
    if (rows.length >= 10) return;
    setPracticeMode(true);
    setRows((prev) => [
      ...prev,
      {
        criterio: `Criterio ${prev.length + 1}`,
        valorA: '',
        valorB: '',
        pista: 'Escribe una idea breve en cada columna.'
      }
    ]);
  };

  const handleCopyComparativeChart = () => {
    if (!resource.comparativeTable) return;
    const cols = resource.comparativeTable.columnas;
    const lines = [
      `CUADRO COMPARATIVO: ${resource.comparativeTable.titulo}`,
      `${cols.join(' | ')}`,
      ...rows.map((r) => `- ${r.criterio}: [${cols[1] || 'A'}: ${r.valorA}] vs [${cols[2] || 'B'}: ${r.valorB}]`)
    ];
    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedTable(true);
    setTimeout(() => setCopiedTable(false), 2500);
  };

  const handleSpeakGuide = () => {
    if (!('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    const parts: string[] = [resource.titulo];
    if (resource.ideaPrincipal) parts.push(resource.ideaPrincipal);
    if (resource.psychosocialGuide) {
      parts.push(
        resource.psychosocialGuide.climaCalma,
        resource.psychosocialGuide.metaAprendizaje,
        ...resource.psychosocialGuide.bloquesSimples,
        resource.psychosocialGuide.refuerzoPositivo
      );
    } else if (resource.tutorialSteps?.length) {
      parts.push(...resource.tutorialSteps);
    } else {
      parts.push(resource.descripcion);
    }
    const utterance = new SpeechSynthesisUtterance(parts.join('. '));
    utterance.lang = 'es-ES';
    utterance.rate = 0.92;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const stepsTotal = resource.tutorialSteps?.length || 0;
  const stepsCompleted = Object.values(doneSteps).filter(Boolean).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="interactive-viewer-title"
      className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150"
    >
      <div className="bg-white rounded-3xl max-w-3xl w-full p-5 sm:p-7 shadow-2xl border-2 border-slate-300 hc-card max-h-[92vh] overflow-y-auto space-y-5">
        {/* Cabecera */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-2xl">{resource.icono}</span>
              <span className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
                {resource.fuente}
              </span>
              {resource.isCloudAdminManaged && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Publicado por Administrador
                </span>
              )}
            </div>
            <h2 id="interactive-viewer-title" className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
              {resource.titulo}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 hc-muted">{resource.descripcion}</p>
          </div>

          <button
            type="button"
            onClick={() => {
              if ('speechSynthesis' in window) window.speechSynthesis.cancel();
              onClose();
            }}
            aria-label="Cerrar visor interactivo"
            className="text-slate-400 hover:text-slate-800 p-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Barra de Idea Principal y Lectura en Voz Alta */}
        <div className="bg-blue-50/90 border border-blue-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="block text-[11px] font-extrabold uppercase text-blue-800 mb-0.5">
              Idea principal (Lectura Fácil)
            </span>
            <p className="text-sm font-semibold text-slate-900 leading-relaxed">
              {resource.ideaPrincipal || resource.descripcion}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSpeakGuide}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
              isSpeaking
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-white text-blue-800 border-blue-300 hover:bg-blue-100'
            }`}
          >
            <Volume2 className="w-4 h-4" />
            <span>{isSpeaking ? 'Detener audio' : 'Escuchar en voz alta'}</span>
          </button>
        </div>

        {/* BLOQUE A: TEXTO SIMPLE ESTRUCTURADO PSICOSOCIALMENTE */}
        {resource.psychosocialGuide && (
          <section aria-label="Estructura psicosocial de aprendizaje" className="space-y-4">
            <div className="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-4 space-y-1">
              <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                <HeartHandshake className="w-4 h-4" />
                <span>1. Clima emocional y calma antes de empezar</span>
              </p>
              <p className="text-sm text-slate-800 leading-relaxed">{resource.psychosocialGuide.climaCalma}</p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-1">
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                2. Meta clara de hoy
              </p>
              <p className="text-sm font-semibold text-slate-900 leading-relaxed">
                {resource.psychosocialGuide.metaAprendizaje}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                3. Ideas breves paso a paso
              </p>
              <div className="space-y-2">
                {resource.psychosocialGuide.bloquesSimples.map((bloque, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl bg-white border-2 border-slate-200 text-sm text-slate-800 leading-relaxed shadow-xs"
                  >
                    {bloque}
                  </div>
                ))}
              </div>
            </div>

            {/* Pausa Emocional Interactiva */}
            <div className="bg-amber-50/90 border-2 border-amber-200 rounded-2xl p-4 space-y-3">
              <p className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                4. Pausa de autorregulación emocional
              </p>
              <p className="text-sm text-slate-800 leading-relaxed">{resource.psychosocialGuide.pausaEmocional}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setMood('calm')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                    mood === 'calm'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-amber-300 hover:bg-amber-100'
                  }`}
                >
                  😊 Tranquilo/a y listo/a
                </button>
                <button
                  type="button"
                  onClick={() => setMood('doubts')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                    mood === 'doubts'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-amber-300 hover:bg-amber-100'
                  }`}
                >
                  🤔 Con algunas dudas
                </button>
                <button
                  type="button"
                  onClick={() => setMood('break')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                    mood === 'break'
                      ? 'bg-purple-600 text-white border-purple-600'
                      : 'bg-white text-slate-700 border-amber-300 hover:bg-amber-100'
                  }`}
                >
                  🧘 Necesito ir más despacio
                </button>
              </div>
              {mood && (
                <div className="p-3 rounded-xl bg-white border border-amber-300 text-xs sm:text-sm text-slate-800 font-medium">
                  {mood === 'calm' && '¡Excelente! Aprovecha esta calma para probar un solo paso pequeño ahora.'}
                  {mood === 'doubts' && 'Es normal tener dudas. Puedes abrir este recurso en el Tutor IA para preguntarle por partes.'}
                  {mood === 'break' && 'Tómate 3 respiraciones lentas o bebe agua. Puedes descargar este PDF y volver cuando te sientas mejor.'}
                </div>
              )}
            </div>

            <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4">
              <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-800 mb-1">
                5. Refuerzo positivo
              </p>
              <p className="text-sm font-semibold text-indigo-950">{resource.psychosocialGuide.refuerzoPositivo}</p>
            </div>
          </section>
        )}

        {/* BLOQUE B: TUTORIAL PASO A PASO MARCA-PROGRESO */}
        {resource.tutorialSteps && resource.tutorialSteps.length > 0 && (
          <section aria-label="Tutorial paso a paso" className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-blue-600" />
                <span>Tutorial paso a paso</span>
              </h3>
              <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full border border-blue-200">
                {stepsCompleted} de {stepsTotal} completados
              </span>
            </div>

            <ol className="space-y-2">
              {resource.tutorialSteps.map((step, idx) => {
                const checked = Boolean(doneSteps[idx]);
                return (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() => toggleStep(idx)}
                      className={`w-full text-left p-3.5 rounded-2xl border-2 flex items-start gap-3 transition-all ${
                        checked
                          ? 'bg-emerald-50/70 border-emerald-300 text-slate-700'
                          : 'bg-slate-50/80 border-slate-200 hover:border-blue-300 text-slate-900'
                      }`}
                    >
                      {checked ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <span className={`text-sm leading-relaxed ${checked ? 'line-through opacity-80' : 'font-medium'}`}>
                        <strong className="mr-1.5">Paso {idx + 1}:</strong>
                        {step}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {/* BLOQUE C: CUADRO COMPARATIVO INTERACTIVO */}
        {resource.comparativeTable && (
          <section aria-label="Cuadro comparativo interactivo" className="space-y-3 bg-slate-50/80 border-2 border-slate-200 rounded-2xl p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">{resource.comparativeTable.titulo}</h3>
                {resource.comparativeTable.instruccion && (
                  <p className="text-xs text-slate-600 hc-muted mt-0.5">{resource.comparativeTable.instruccion}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPracticeMode((p) => !p)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                    practiceMode
                      ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                      : 'bg-white text-blue-800 border-blue-300 hover:bg-blue-50'
                  }`}
                >
                  {practiceMode ? '✓ Modo Práctica Activo' : '✏️ Modo Práctica Interactiva'}
                </button>
                <button
                  type="button"
                  onClick={handleCopyComparativeChart}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100"
                >
                  {copiedTable ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedTable ? '¡Copiado!' : 'Copiar cuadro'}</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-300 bg-white">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-blue-50 border-b border-slate-300 text-slate-900">
                    {resource.comparativeTable.columnas.slice(0, 3).map((col, idx) => (
                      <th key={idx} className="p-3 font-extrabold border-r last:border-r-0 border-slate-200">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, rIdx) => (
                    <tr key={rIdx} className="border-b last:border-b-0 border-slate-200 align-top">
                      <td className="p-3 font-bold text-slate-900 bg-slate-50/70 border-r border-slate-200 min-w-[140px]">
                        {practiceMode ? (
                          <input
                            type="text"
                            aria-label={`Criterio fila ${rIdx + 1}`}
                            value={row.criterio}
                            onChange={(e) => handleRowChange(rIdx, 'criterio', e.target.value)}
                            className="w-full px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                          />
                        ) : (
                          <div>
                            <span>{row.criterio}</span>
                            {row.pista && (
                              <button
                                type="button"
                                onClick={() => setOpenHints((prev) => ({ ...prev, [rIdx]: !prev[rIdx] }))}
                                className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline block"
                              >
                                <HelpCircle className="w-3 h-3" />
                                <span>{openHints[rIdx] ? 'Ocultar pista' : 'Ver pista'}</span>
                              </button>
                            )}
                            {openHints[rIdx] && row.pista && (
                              <p className="mt-1 text-[11px] font-normal text-blue-900 bg-blue-50 border border-blue-200 rounded-lg p-1.5">
                                {row.pista}
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="p-3 text-slate-700 border-r border-slate-200 min-w-[180px]">
                        {practiceMode ? (
                          <textarea
                            rows={2}
                            aria-label={`${resource.comparativeTable?.columnas[1] || 'Columna A'} fila ${rIdx + 1}`}
                            value={row.valorA}
                            onChange={(e) => handleRowChange(rIdx, 'valorA', e.target.value)}
                            placeholder="Escribe tu comparación..."
                            className="w-full px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs"
                          />
                        ) : (
                          row.valorA
                        )}
                      </td>
                      <td className="p-3 text-slate-700 min-w-[180px]">
                        {practiceMode ? (
                          <textarea
                            rows={2}
                            aria-label={`${resource.comparativeTable?.columnas[2] || 'Columna B'} fila ${rIdx + 1}`}
                            value={row.valorB}
                            onChange={(e) => handleRowChange(rIdx, 'valorB', e.target.value)}
                            placeholder="Escribe tu comparación..."
                            className="w-full px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs"
                          />
                        ) : (
                          row.valorB
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {rows.length < 10 && (
              <button
                type="button"
                onClick={handleAddPracticeRow}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:text-blue-900 bg-white border border-blue-200 px-3 py-1.5 rounded-xl"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Añadir fila para practicar tu comparación</span>
              </button>
            )}
          </section>
        )}

        {/* BLOQUE D: IMAGEN EDUCATIVA ACCESIBLE */}
        {resource.imageAsset && (
          <section aria-label="Imagen educativa accesible" className="space-y-2.5 bg-slate-50 border-2 border-slate-200 rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-blue-600" />
                <span>Recurso visual adaptado</span>
              </h3>
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                <ZoomIn className="w-3.5 h-3.5" />
                <span>{zoomed ? 'Tamaño normal' : 'Ampliar vista'}</span>
              </button>
            </div>

            <div className={`overflow-auto rounded-2xl border border-slate-200 bg-white p-2 ${zoomed ? 'max-h-[70vh]' : ''}`}>
              <img
                src={resource.imageAsset.url}
                alt={resource.imageAsset.altText}
                className={`mx-auto rounded-xl transition-all ${zoomed ? 'w-full max-w-none' : 'max-h-80 w-auto object-contain'}`}
              />
            </div>

            {resource.imageAsset.caption && (
              <p className="text-xs font-medium text-slate-700">{resource.imageAsset.caption}</p>
            )}
            <div className="bg-white border border-slate-200 rounded-xl p-2.5 text-xs text-slate-700">
              <strong className="text-slate-900">Descripción accesible (Lectura de imagen): </strong>
              {resource.imageAsset.altText}
            </div>
          </section>
        )}

        {/* Pie con acciones */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={() => onExportPdf(resource)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-bold"
          >
            <FileText className="w-4 h-4" />
            <span>Exportar PDF (Sin conexión)</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                onClose();
              }}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={() => {
                if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                onClose();
                onOpenInAssistant(resource);
              }}
              className="hc-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Abrir en el asistente</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
