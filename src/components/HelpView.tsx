import React from 'react';
import type { InstitutionalChannel } from '../types/impulsa.ts';
import { DEFAULT_INSTITUTIONAL_CHANNELS } from '../services/dataGovernanceService.ts';
import {
  HelpCircle,
  Eye,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  ExternalLink,
  MonitorCheck
} from 'lucide-react';

interface HelpViewProps {
  onSwitchToHome: () => void;
  onOpenLegalNotice?: () => void;
  institutionalChannels?: InstitutionalChannel[];
  latencyThresholdMs?: number;
}

export const HelpView: React.FC<HelpViewProps> = ({
  onSwitchToHome,
  onOpenLegalNotice,
  institutionalChannels = DEFAULT_INSTITUTIONAL_CHANNELS,
  latencyThresholdMs = 5000
}) => {
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-12 animate-in fade-in duration-200">
      <p className="text-xs font-extrabold tracking-widest uppercase text-blue-700 mb-1 flex items-center gap-1.5">
        <HelpCircle className="w-3.5 h-3.5" />
        <span>AYUDA</span>
      </p>
      <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-2 tracking-tight">
        Cómo usar Impulsa
      </h1>
      <p className="text-sm sm:text-base text-slate-600 hc-muted mb-8 leading-relaxed">
        Soy un asistente pedagógico para tu estudio autónomo. Te explico las ideas en lenguaje claro y te ayudo a organizar tus tareas con apoyo visual, texto breve y lectura en voz alta.
      </p>

      {/* Cinco pasos para usar el asistente */}
      <section className="bg-white rounded-3xl border-2 border-slate-200 p-6 sm:p-7 mb-8 shadow-xs hc-card">
        <h2 className="font-bold text-slate-900 text-base sm:text-lg mb-4 flex items-center gap-2">
          <span aria-hidden="true">🎯</span>
          <span>Cinco pasos para usar el asistente</span>
        </h2>
        <ol className="space-y-3.5 text-xs sm:text-sm text-slate-700 mb-6">
          <li className="flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">
              1
            </span>
            <span>
              Escribe, dicta, sube tus <strong>documentos, imágenes, videos o audios</strong>, o activa el <strong>comando de voz</strong> diciendo <em>«Impulsa, ayúdame a...»</em> sin miedo a equivocarte.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">
              2
            </span>
            <span>
              Elige directamente dentro del chat cómo quieres recibir tu respuesta: <strong>imagen, texto paso a paso, video o audio</strong> (y cambia de formato cuando quieras).
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">
              3
            </span>
            <span>
              Revisa la explicación paso a paso con pictogramas ARASAAC, solicita respuestas <strong>más breves, detalladas o con ejemplo</strong> y guarda <strong>Pautas de estudio</strong> directamente desde tu conversación.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">
              4
            </span>
            <span>
              No hay límites de tiempo para leer, escribir ni revisar cada respuesta; el sistema solo controla tiempos de espera de red (meta de referencia: {Math.round(latencyThresholdMs / 1000)} s).
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 font-extrabold text-xs flex items-center justify-center shrink-0 mt-0.5">
              5
            </span>
            <span>
              Si deseas borrar tus registros, entra a <strong>Pautas de estudio</strong> o a <strong>Derechos de autor y datos (Colombia)</strong> para suprimir tus datos de forma controlada.
            </span>
          </li>
        </ol>

        <button
          type="button"
          onClick={onSwitchToHome}
          className="hc-btn-primary inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm px-6 py-3 rounded-2xl transition-all shadow-sm hover:shadow-md"
        >
          <span>Hacer una pregunta</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>

      {/* Accesibilidad WCAG 2.2 AA y DUA */}
      <section className="mb-8">
        <h2 className="font-bold text-slate-900 text-base sm:text-lg mb-2 flex items-center gap-2">
          <Eye className="w-4 h-4 text-blue-600" />
          <span>Accesibilidad (Referencia WCAG 2.2 nivel AA y DUA)</span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 hc-muted mb-3 leading-relaxed">
          La interfaz toma las pautas <strong>WCAG 2.2 nivel AA</strong> como referencia de evaluación continua (sin asumir que los controles de personalización garantizan por sí solos su cumplimiento), junto con regiones activas (<code>aria-live</code>, avisos hablados para lector de pantalla como NVDA) y Diseño Universal para el Aprendizaje (DUA).
        </p>
        <ul className="space-y-2 text-xs sm:text-sm text-slate-700 list-disc pl-5 leading-relaxed">
          <li>
            <strong>Tamaño de la letra:</strong> opciones de <strong>16 px, 18,5 px y 21 px</strong> sin bloquear la ampliación nativa (zoom) del navegador.
          </li>
          <li>
            <strong>Alto contraste y fuente de lectura ponderada (Opcionales):</strong> el modo de alto contraste refuerza los bordes a 2 px; la fuente ponderada (<em>Atkinson Hyperlegible</em>, con trazos diferenciados, espaciado ampliado e interlineado 1.75) permite volver a la presentación predeterminada en un clic.
          </li>
          <li>
            <strong>Preferencias de presentación sin diagnóstico:</strong> «Lectura Fácil» describe un estilo de texto sencillo y no constituye una certificación oficial del contenido.
          </li>
          <li>
            <strong>Apoyos multimodales autónomos y segundo agente IA:</strong> el tutor decide cuándo acompañarte con esquemas visuales o cápsulas de video explicativo con voz; además, el administrador puede conectar otro agente de IA mediante API externa desde las variables seguras del servidor (<code>Settings &gt; Secrets</code>), manteniendo LSC marcada como no conectada mediante <code>aria-disabled</code>.
          </li>
          <li>
            <strong>Navegación con teclado y alternativas textuales:</strong> enlace rápido para saltar al contenido principal, foco visible y transcripciones escritas en vivo en voz y pictogramas.
          </li>
        </ul>
      </section>

      {/* Compatibilidad comprobada */}
      <section className="bg-white rounded-3xl border-2 border-slate-200 p-5 sm:p-6 mb-8 hc-card space-y-3">
        <h2 className="font-bold text-slate-900 text-base sm:text-lg flex items-center gap-2">
          <MonitorCheck className="w-4 h-4 text-blue-600" />
          <span>Compatibilidad comprobada (Navegadores, dispositivos y tecnologías de apoyo)</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700">
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
            <p className="font-bold text-slate-900 mb-1">Navegadores verificados</p>
            <p>Google Chrome / Chromium y Microsoft Edge (escritorio y móvil) con soporte completo de texto, adjuntos y Web Speech. Firefox y Safari compatibles para chat, PDF y lectura en voz alta (el comando de voz continuo depende de Web Speech).</p>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
            <p className="font-bold text-slate-900 mb-1">Dispositivos y tecnologías de apoyo</p>
            <p>Verificado en escritorio (1440×900 px) y móvil (390×844 px) sin desbordamiento horizontal, navegación por teclado (Tab/Enter/Escape), foco visible de 3 px y regiones <code>aria-live</code> compatibles con lector de pantalla NVDA.</p>
          </div>
        </div>
      </section>

      {/* Derechos de autor y Protección de Datos de Colombia */}
      <section className="mb-8">
        <h2 className="font-bold text-slate-900 text-base sm:text-lg mb-2 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Derechos de autor y Protección de Datos (Colombia)</span>
        </h2>
        <div className="space-y-2.5 text-xs sm:text-sm text-slate-600 hc-muted leading-relaxed">
          <p>
            • <strong>Derechos de autor reservados:</strong> Todos los contenidos, estructuras pedagógicas e interfaz de Impulsa cuentan con derechos de autor reservados.
          </p>
          <p>
            • <strong>Protección de datos (Ley 1581 de 2012 y Decreto 1377 de 2013):</strong> Garantizamos tus derechos de Habeas Data, incluyendo consulta y supresión controlada de tus sesiones, pautas y preferencias.
          </p>
          <p>
            • <strong>Recopilación mínima y sin entrenamiento externo:</strong> Impulsa solo procesa la información mínima indispensable para responder tu consulta pedagógica y <strong>no usa tus chats para entrenamiento externo no autorizado</strong>.
          </p>
          {onOpenLegalNotice && (
            <p className="pt-1">
              <button
                type="button"
                onClick={onOpenLegalNotice}
                className="text-blue-700 font-bold hover:underline"
              >
                Abrir aviso legal y supresión controlada de datos →
              </button>
            </p>
          )}
        </div>
      </section>

      {/* Lo que el asistente no hace + Canales institucionales verificados */}
      <section className="bg-indigo-50/80 border-2 border-indigo-200 rounded-3xl p-5 sm:p-6 hc-card space-y-4">
        <div>
          <h2 className="font-bold text-slate-900 text-sm sm:text-base mb-2 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-indigo-700" />
            <span>Lo que el asistente no hace (Límites de Impulsa)</span>
          </h2>
          <div className="space-y-2 text-xs sm:text-sm text-slate-700 leading-relaxed font-medium">
            <p>• <strong>Puede cometer errores:</strong> verifica siempre fechas, fórmulas y criterios con tu docente o guía escolar.</p>
            <p>• <strong>No reemplaza</strong> a tu docente, tutor ni equipo de orientación educativa de tu institución.</p>
            <p>• <strong>No emite diagnósticos ni conceptos oficiales:</strong> únicamente sugiere estrategias de estudio y organización en lenguaje claro.</p>
            <p>• <strong>No hace tus tareas por ti:</strong> te acompaña paso a paso para que aprendas a resolverlas por tu cuenta.</p>
          </div>
        </div>

        <div className="pt-3 border-t border-indigo-200/80 space-y-2">
          <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-950">
            Canales institucionales verificados (Colombia)
          </p>
          <p className="text-xs text-slate-700 leading-relaxed">
            Si tu consulta es administrativa, normativa o excede el alcance del repositorio pedagógico, acude directamente a estos canales oficiales verificados:
          </p>
          <ul className="space-y-2 text-xs sm:text-sm font-bold">
            {institutionalChannels.map((channel) => (
              <li key={channel.id} className="space-y-0.5">
                <a
                  href={channel.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-blue-800 hover:text-blue-950 underline"
                >
                  <span>{channel.nombre}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
                {channel.descripcion && (
                  <p className="text-[11px] font-normal text-slate-600">{channel.descripcion}</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
};
