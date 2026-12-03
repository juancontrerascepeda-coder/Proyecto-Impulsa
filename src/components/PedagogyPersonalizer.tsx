import React, { useState } from 'react';
import { validateStudyResourceInput } from '../application/applicationLogic.ts';
import {
  CategoryKey,
  CustomPedagogicalResource,
  ModalityKey,
  PedagogicalNeed
} from '../types/impulsa.ts';
import {
  BookHeart,
  CheckCircle2,
  Plus,
  Sparkles,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Wand2
} from 'lucide-react';

interface PedagogyPersonalizerProps {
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
  onRequestSignIn: () => void;
}

const NEED_OPTIONS: {
  id: PedagogicalNeed;
  emoji: string;
  title: string;
  desc: string;
}[] = [
  {
    id: 'lectura_facil',
    emoji: '📘',
    title: 'Lectura Fácil (UNE 153101)',
    desc: 'Oraciones cortas (máximo 12 palabras), una idea por línea y vocabulario cotidiano.'
  },
  {
    id: 'tdah_estructura',
    emoji: '⏱️',
    title: 'Bloques cortos de concentración',
    desc: 'Pasos breves de 10-15 minutos, anclas visuales y metas alcanzables una por una.'
  },
  {
    id: 'apoyo_visual',
    emoji: '🖼️',
    title: 'Apoyo Visual y Pictográfico',
    desc: 'Escenas concretas, listas visuales sin muros de texto y sugerencias de pictogramas.'
  },
  {
    id: 'auditivo_subtitulos',
    emoji: '🔊',
    title: 'Claridad Auditiva y Subtítulos',
    desc: 'Conectores explícitos ("Primero", "Después"), ritmo claro y lectura fácil en voz alta.'
  }
];

const INCLUSIVE_TEMPLATES: {
  label: string;
  titulo: string;
  categoria: CategoryKey;
  modalidad: ModalityKey;
  nivelLecturaFacil: 'basico' | 'estandar' | 'detallado';
  fuente: string;
  contenido: string;
}[] = [
  {
    label: 'Plantilla Lectura Fácil',
    titulo: 'Reglas de Lectura Fácil y Palabras Cotidianas',
    categoria: 'instruccion',
    modalidad: 'texto',
    nivelLecturaFacil: 'basico',
    fuente: 'Plantilla UNE 153101',
    contenido:
      'Explica cada concepto con palabras de uso diario. Usa máximo 10 palabras por oración. Si aparece una palabra difícil, explícala enseguida con un ejemplo de casa o de la escuela.'
  },
  {
    label: 'Plantilla Bloques de concentración',
    titulo: 'Guía de Bloques Cortos con Pausas Activas',
    categoria: 'tiempo',
    modalidad: 'imagen',
    nivelLecturaFacil: 'basico',
    fuente: 'Plantilla Ritmo y Concentración',
    contenido:
      'Divide cualquier actividad en bloques de 10 minutos. Empieza cada instrucción con un verbo claro ("Abre", "Subraya", "Escribe"). Al terminar 2 pasos, sugiere una pausa breve de 2 minutos.'
  },
  {
    label: 'Plantilla Dinámica + Ejemplos',
    titulo: 'Aprendizaje Interactivo con Preguntas Guía',
    categoria: 'autonomo',
    modalidad: 'audio',
    nivelLecturaFacil: 'estandar',
    fuente: 'Plantilla DUA Dinámica',
    contenido:
      'Convierte cada explicación en un reto amigable. Usa analogías visuales (como armar bloques o seguir una receta), felicita cada avance y ofrece una pista sencilla antes de dar la respuesta.'
  }
];

export const PedagogyPersonalizer: React.FC<PedagogyPersonalizerProps> = ({
  pedagogicalNeed,
  onChangePedagogicalNeed,
  customResources,
  onCreateResource,
  onToggleResourceActive,
  onDeleteResource,
  isSignedIn,
  onRequestSignIn
}) => {
  const [titulo, setTitulo] = useState('');
  const [categoria, setCategoria] = useState<CategoryKey>('instruccion');
  const [modalidad, setModalidad] = useState<ModalityKey>('texto');
  const [nivel, setNivel] = useState<'basico' | 'estandar' | 'detallado'>('basico');
  const [fuente, setFuente] = useState('Guía Pedagógica Personal');
  const [contenido, setContenido] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const activeCount = customResources.filter((r) => r.isActiveInAi).length;

  const handleApplyTemplate = (tpl: (typeof INCLUSIVE_TEMPLATES)[number]) => {
    setTitulo(tpl.titulo);
    setCategoria(tpl.categoria);
    setModalidad(tpl.modalidad);
    setNivel(tpl.nivelLecturaFacil);
    setFuente(tpl.fuente);
    setContenido(tpl.contenido);
    setFeedbackMsg(`Plantilla «${tpl.label}» cargada en el formulario. Puedes editarla o guardarla.`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackMsg(null);
    let validated;
    try {
      validated = validateStudyResourceInput({
        titulo,
        categoria,
        modalidad,
        nivelLecturaFacil: nivel,
        contenido,
        fuente
      });
    } catch (err) {
      setFeedbackMsg(
        err instanceof Error
          ? err.message
          : 'Escribe un título y las instrucciones pedagógicas antes de guardar.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await onCreateResource(validated);
      setTitulo('');
      setContenido('');
      setFeedbackMsg('¡Recurso guardado y activado! La IA usará estas indicaciones en tus próximas respuestas.');
    } catch {
      setFeedbackMsg('No pudimos guardar el recurso en este momento. Intenta de nuevo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner de estado */}
      <div className="bg-blue-50/90 border-2 border-blue-200 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hc-card">
        <div className="space-y-1">
          <p className="text-xs font-extrabold uppercase tracking-wider text-blue-800 flex items-center gap-1.5">
            <BookHeart className="w-4 h-4" />
            <span>Personalización Pedagógica e Inclusiva (DUA)</span>
          </p>
          <h3 className="text-lg font-bold text-slate-900">
            Adapta cómo te enseña la IA paso a paso
          </h3>
          <p className="text-xs sm:text-sm text-slate-700 hc-muted leading-relaxed">
            Activa tus guías, glosarios o reglas de lectura fácil para que cada respuesta sea más clara, interactiva y comprensible.
          </p>
        </div>

        <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-blue-200 text-xs font-bold text-blue-800 shadow-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{activeCount} recurso(s) activo(s) en la IA</span>
          </span>
          {!isSignedIn && (
            <button
              type="button"
              onClick={onRequestSignIn}
              className="text-xs font-bold text-blue-700 hover:underline"
            >
              Inicia sesión con Google para guardar en tu cuenta →
            </button>
          )}
        </div>
      </div>

      {/* 1. Perfil de Accesibilidad para la IA */}
      <section className="bg-white rounded-3xl border-2 border-slate-200 p-5 sm:p-6 hc-card">
        <h4 className="font-bold text-slate-900 text-base mb-1">
          1. Elige el estilo principal de adaptación
        </h4>
        <p className="text-xs text-slate-600 hc-muted mb-4">
          Este ajuste guía el ritmo, longitud de frases y apoyos de todas las explicaciones y conversaciones por voz.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Estilo pedagógico de la IA">
          {NEED_OPTIONS.map((opt) => {
            const selected = pedagogicalNeed === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChangePedagogicalNeed(opt.id)}
                className={`text-left p-4 rounded-2xl border-2 transition-all flex items-start gap-3 ${
                  selected
                    ? 'border-blue-600 bg-blue-50/70 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-blue-300'
                }`}
              >
                <span className="text-2xl shrink-0">{opt.emoji}</span>
                <div>
                  <p className="font-bold text-slate-900 text-sm">{opt.title}</p>
                  <p className="text-xs text-slate-600 hc-muted mt-1 leading-relaxed">{opt.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Crear Recurso Pedagógico Personalizado */}
      <section className="bg-white rounded-3xl border-2 border-slate-200 p-5 sm:p-6 hc-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h4 className="font-bold text-slate-900 text-base">
              2. Añade un recurso o instrucción pedagógica propia
            </h4>
            <p className="text-xs text-slate-600 hc-muted">
              Ejemplo: reglas de tu docente, forma favorita de estudiar, apoyos de lectura espaciada o palabras clave.
            </p>
          </div>
        </div>

        {/* Plantillas rápidas */}
        <div className="mb-4">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
            Cargar plantilla rápida accesible:
          </span>
          <div className="flex flex-wrap gap-2">
            {INCLUSIVE_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => handleApplyTemplate(tpl)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-800 hover:text-blue-800 border border-slate-200 text-xs font-bold transition-colors"
              >
                <Wand2 className="w-3.5 h-3.5 text-blue-600" />
                <span>{tpl.label}</span>
              </button>
            ))}
          </div>
        </div>

        {feedbackMsg && (
          <div
            role="status"
            aria-live="polite"
            className="mb-4 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold"
          >
            {feedbackMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ped-titulo" className="block font-bold text-slate-800 mb-1 text-xs">
                Nombre del recurso pedagógico
              </label>
              <input
                id="ped-titulo"
                type="text"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ej: Instrucciones muy cortas para matemáticas"
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ped-fuente" className="block font-bold text-slate-800 mb-1 text-xs">
                Origen o contexto (opcional)
              </label>
              <input
                id="ped-fuente"
                type="text"
                value={fuente}
                onChange={(e) => setFuente(e.target.value)}
                placeholder="Ej: Adaptación escolar / Guía de casa"
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="ped-cat" className="block font-bold text-slate-800 mb-1 text-xs">
                Área de apoyo
              </label>
              <select
                id="ped-cat"
                value={categoria}
                onChange={(e) => setCategoria(e.target.value as CategoryKey)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-800 text-xs sm:text-sm focus:ring-2 focus:ring-blue-500"
              >
                <option value="instruccion">Entender instrucciones</option>
                <option value="tarea">Planificar tareas</option>
                <option value="tiempo">Organizar tiempo</option>
                <option value="autonomo">Estudio autónomo</option>
              </select>
            </div>

            <div>
              <label htmlFor="ped-mod" className="block font-bold text-slate-800 mb-1 text-xs">
                Formato preferido
              </label>
              <select
                id="ped-mod"
                value={modalidad}
                onChange={(e) => setModalidad(e.target.value as ModalityKey)}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-800 text-xs sm:text-sm focus:ring-2 focus:ring-blue-500"
              >
                <option value="texto">Texto claro paso a paso</option>
                <option value="imagen">Imágenes / Pictogramas</option>
                <option value="audio">Audio / Voz guiada</option>
                <option value="video">Video con subtítulos</option>
              </select>
            </div>

            <div>
              <label htmlFor="ped-nivel" className="block font-bold text-slate-800 mb-1 text-xs">
                Nivel de Lectura Fácil
              </label>
              <select
                id="ped-nivel"
                value={nivel}
                onChange={(e) => setNivel(e.target.value as 'basico' | 'estandar' | 'detallado')}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white text-slate-800 text-xs sm:text-sm focus:ring-2 focus:ring-blue-500"
              >
                <option value="basico">Básico (frases muy cortas)</option>
                <option value="estandar">Estándar (ejemplos cotidianos)</option>
                <option value="detallado">Detallado (guía completa)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ped-contenido" className="block font-bold text-slate-800 mb-1 text-xs">
              ¿Qué reglas o contenido debe usar la IA al explicarte?
            </label>
            <textarea
              id="ped-contenido"
              rows={3}
              value={contenido}
              onChange={(e) => setContenido(e.target.value)}
              placeholder="Ej: Explícame siempre con pasos numerados del 1 al 4, usa palabras sencillas, pon un ejemplo de la vida diaria y hazme una pregunta fácil al final para ver si lo entendí."
              className="w-full border border-slate-300 rounded-xl px-3 py-2.5 text-sm text-slate-900 focus:ring-2 focus:ring-blue-500 focus:outline-none leading-relaxed"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="hc-btn-primary inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm px-5 py-2.5 rounded-xl shadow-sm transition-all disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>{isSubmitting ? 'Guardando...' : 'Guardar y activar en la IA'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* 3. Lista de Recursos Personalizados */}
      <section className="bg-white rounded-3xl border-2 border-slate-200 p-5 sm:p-6 hc-card">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h4 className="font-bold text-slate-900 text-base flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-600" />
            <span>Tus recursos pedagógicos configurados ({customResources.length})</span>
          </h4>
        </div>

        {customResources.length === 0 ? (
          <div className="border-2 border-dashed border-slate-200 rounded-2xl p-6 text-center text-xs sm:text-sm text-slate-500 hc-muted">
            Aún no has creado recursos propios. Usa una plantilla rápida arriba o escribe tus propias reglas para adaptar las respuestas de la IA.
          </div>
        ) : (
          <div className="space-y-3">
            {customResources.map((res) => (
              <div
                key={res.id}
                className={`p-4 rounded-2xl border-2 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  res.isActiveInAi
                    ? 'border-blue-300 bg-blue-50/40'
                    : 'border-slate-200 bg-slate-50/50 opacity-80'
                }`}
              >
                <div className="space-y-1 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">{res.titulo}</span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
                      {res.nivelLecturaFacil}
                    </span>
                    <span className="text-[11px] font-semibold text-blue-700">{res.fuente}</span>
                  </div>
                  <p className="text-xs text-slate-700 hc-muted leading-relaxed">
                    {res.contenido}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleResourceActive(res.id, !res.isActiveInAi)}
                    aria-pressed={res.isActiveInAi}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                      res.isActiveInAi
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {res.isActiveInAi ? (
                      <>
                        <ToggleRight className="w-4 h-4 text-emerald-600" />
                        <span>Activo en IA</span>
                      </>
                    ) : (
                      <>
                        <ToggleLeft className="w-4 h-4 text-slate-400" />
                        <span>Inactivo</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteResource(res.id)}
                    aria-label={`Eliminar recurso ${res.titulo}`}
                    className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
