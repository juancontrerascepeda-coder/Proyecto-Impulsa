import React, { useState } from 'react';
import {
  CategoryKey,
  ComparativeRow,
  EducationalResource,
  ModalityKey,
  ResourceContentType
} from '../types/impulsa.ts';
import { validateRepositoryItemJson } from '../utils/pedagogicalMatcher.ts';
import { FileCode, Plus, ShieldCheck, Trash2, Upload, X } from 'lucide-react';

interface AdminResourceModalProps {
  initialResource?: EducationalResource | null;
  onClose: () => void;
  onSave: (resource: EducationalResource) => Promise<void>;
}

const DEFAULT_JSON_SAMPLE = `{
  "id": "recurso-comparativo-admin",
  "categoria": "instruccion",
  "modalidad": "texto",
  "contentType": "tutorial_comparativo",
  "icono": "📊",
  "titulo": "Tutorial: Cuadro comparativo de técnicas de lectura",
  "fuente": "Administración Pedagógica Impulsa",
  "descripcion": "Guía paso a paso con tabla interactiva para comparar lectura rápida y lectura profunda.",
  "ideaPrincipal": "Elegir la técnica adecuada ahorra tiempo y reduce el cansancio.",
  "tutorialSteps": [
    "Lee el título de ambos métodos.",
    "Completa las filas en el Modo Práctica Interactiva."
  ],
  "comparativeTable": {
    "titulo": "Lectura rápida vs. Lectura profunda",
    "instruccion": "Edita las celdas para practicar.",
    "columnas": ["Criterio", "Lectura rápida", "Lectura profunda"],
    "filas": [
      { "criterio": "Cuándo usarla", "valorA": "Al explorar un texto nuevo.", "valorB": "Para responder preguntas de análisis." }
    ]
  },
  "lmsCompatibility": ["Moodle", "Google Classroom"]
}`;

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 840;
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        if (dataUrl.length > 340000) {
          reject(new Error('La imagen sigue siendo muy pesada para guardarse (máx. ~250 KB). Usa otra imagen o un enlace HTTPS.'));
          return;
        }
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Archivo de imagen inválido.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Error leyendo archivo.'));
    reader.readAsDataURL(file);
  });
}

export const AdminResourceModal: React.FC<AdminResourceModalProps> = ({
  initialResource,
  onClose,
  onSave
}) => {
  const [modalMode, setModalMode] = useState<'form' | 'json'>('form');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Core fields
  const [title, setTitle] = useState(initialResource?.titulo || '');
  const [category, setCategory] = useState<CategoryKey>(initialResource?.categoria || 'instruccion');
  const [modality, setModality] = useState<ModalityKey>(initialResource?.modalidad || 'texto');
  const [contentType, setContentType] = useState<ResourceContentType>(
    initialResource?.contentType || 'tutorial_comparativo'
  );
  const [source, setSource] = useState(initialResource?.fuente || 'Administración Impulsa / DUA');
  const [description, setDescription] = useState(initialResource?.descripcion || '');
  const [mainIdea, setMainIdea] = useState(initialResource?.ideaPrincipal || '');

  // Tutorial steps
  const [tutorialText, setTutorialText] = useState(
    initialResource?.tutorialSteps?.join('\n') || ''
  );

  // Comparative table
  const [tableTitle, setTableTitle] = useState(
    initialResource?.comparativeTable?.titulo || 'Cuadro comparativo interactivo'
  );
  const [colA, setColA] = useState(initialResource?.comparativeTable?.columnas?.[1] || 'Concepto A');
  const [colB, setColB] = useState(initialResource?.comparativeTable?.columnas?.[2] || 'Concepto B');
  const [rows, setRows] = useState<ComparativeRow[]>(
    initialResource?.comparativeTable?.filas || [
      { criterio: '¿Para qué sirve?', valorA: '', valorB: '', pista: 'Resume en 1 frase corta.' }
    ]
  );

  // Image asset
  const [imageUrl, setImageUrl] = useState(initialResource?.imageAsset?.url || '');
  const [imageAlt, setImageAlt] = useState(initialResource?.imageAsset?.altText || '');
  const [imageCaption, setImageCaption] = useState(initialResource?.imageAsset?.caption || '');

  // Psychosocial structure
  const [climaCalma, setClimaCalma] = useState(initialResource?.psychosocialGuide?.climaCalma || '');
  const [metaAprendizaje, setMetaAprendizaje] = useState(initialResource?.psychosocialGuide?.metaAprendizaje || '');
  const [bloquesText, setBloquesText] = useState(
    initialResource?.psychosocialGuide?.bloquesSimples?.join('\n') || ''
  );
  const [pausaEmocional, setPausaEmocional] = useState(
    initialResource?.psychosocialGuide?.pausaEmocional || ''
  );
  const [refuerzoPositivo, setRefuerzoPositivo] = useState(
    initialResource?.psychosocialGuide?.refuerzoPositivo || ''
  );

  const [rawJsonText, setRawJsonText] = useState(DEFAULT_JSON_SAMPLE);

  const applyTemplate = (type: 'comparativo' | 'imagen' | 'psicosocial') => {
    setError(null);
    setModalMode('form');
    if (type === 'comparativo') {
      setContentType('tutorial_comparativo');
      setCategory('instruccion');
      setModality('texto');
      setTitle('Tutorial: Cómo construir un cuadro comparativo de historia o ciencias');
      setSource('Administración Pedagógica Impulsa');
      setMainIdea('Comparar por criterios ordena la información y evita tener que memorizar párrafos largos.');
      setDescription('Guía visual paso a paso con tabla interactiva editable para comparar dos procesos o ideas.');
      setTutorialText(
        [
          'Identifica los dos temas que vas a comparar.',
          'Elige 3 criterios sencillos (qué es, características, ejemplo).',
          'Activa el Modo Práctica Interactiva para escribir ideas cortas en cada celda.'
        ].join('\n')
      );
      setTableTitle('Cuadro comparativo: Tu resumen en columnas');
      setColA('Tema A');
      setColB('Tema B');
      setRows([
        { criterio: 'Definición simple', valorA: 'Idea principal del tema A', valorB: 'Idea principal del tema B', pista: 'Usa máximo 10 palabras.' },
        { criterio: 'Ejemplo real', valorA: 'Ejemplo cotidiano A', valorB: 'Ejemplo cotidiano B', pista: 'Piensa en algo que conozcas bien.' }
      ]);
    } else if (type === 'imagen') {
      setContentType('imagen_educativa');
      setCategory('tarea');
      setModality('imagen');
      setTitle('Infografía guiada: Pasos visuales para entender un problema');
      setSource('Diseño Visual Inclusivo Impulsa');
      setMainIdea('Ver los pasos en una imagen clara reduce el bloqueo inicial.');
      setDescription('Recurso gráfico de alto contraste acompañado de descripción accesible para lectores de pantalla.');
      setImageUrl(
        "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 720 300'%3E%3Crect width='720' height='300' rx='20' fill='%23eff6ff'/%3E%3Ctext x='360' y='50' text-anchor='middle' font-family='Arial' font-size='22' font-weight='bold' fill='%231e3a8a'%3EEsquema Visual de Aprendizaje DUA%3C/text%3E%3Crect x='50' y='90' width='180' height='150' rx='16' fill='%23ffffff' stroke='%232563eb' stroke-width='3'/%3E%3Ctext x='140' y='155' text-anchor='middle' font-family='Arial' font-size='18' font-weight='bold' fill='%230f172a'%3E1. Observar%3C/text%3E%3Ctext x='140' y='185' text-anchor='middle' font-family='Arial' font-size='13' fill='%23475569'%3EIdentifica datos clave%3C/text%3E%3Crect x='270' y='90' width='180' height='150' rx='16' fill='%23ffffff' stroke='%23059669' stroke-width='3'/%3E%3Ctext x='360' y='155' text-anchor='middle' font-family='Arial' font-size='18' font-weight='bold' fill='%230f172a'%3E2. Ordenar%3C/text%3E%3Ctext x='360' y='185' text-anchor='middle' font-family='Arial' font-size='13' fill='%23475569'%3EDivide en bloques cortos%3C/text%3E%3Crect x='490' y='90' width='180' height='150' rx='16' fill='%23ffffff' stroke='%23d97706' stroke-width='3'/%3E%3Ctext x='580' y='155' text-anchor='middle' font-family='Arial' font-size='18' font-weight='bold' fill='%230f172a'%3E3. Comprobar%3C/text%3E%3Ctext x='580' y='185' text-anchor='middle' font-family='Arial' font-size='13' fill='%23475569'%3ERevisa con calma%3C/text%3E%3C/svg%3E"
      );
      setImageAlt('Diagrama de tres bloques horizontales: 1 Observar e identificar datos clave, 2 Ordenar y dividir en bloques cortos, 3 Comprobar y revisar con calma.');
      setImageCaption('Guía visual en Lectura Fácil publicada desde Administración.');
    } else {
      setContentType('texto_psicosocial');
      setCategory('autonomo');
      setModality('texto');
      setTitle('Texto simple estructurado psicosocialmente: Aprender a tu propio ritmo');
      setSource('Orientación Psicosocial Impulsa');
      setMainIdea('Sentir tranquilidad al empezar ayuda a que tu memoria funcione mejor.');
      setDescription('Texto estructurado en lectura fácil que cuida el bienestar emocional, evita la sobrecarga y propone pausas breves.');
      setClimaCalma('Respira suave antes de empezar. No estás en una carrera: cada minuto que dedicas con calma suma aprendizaje real.');
      setMetaAprendizaje('Comprender cómo organizar una sesión de lectura sin sentir presión ni saturación.');
      setBloquesText(
        [
          '1. Empieza por lo más fácil: lee primero el título y el resumen corto para ubicar el tema.',
          '2. Si una palabra te confunde, subráyala y pregúntale al Tutor IA con confianza.',
          '3. Haz pausas cortas cada 15 o 20 minutos para cuidar tu atención y tu bienestar.'
        ].join('\n')
      );
      setPausaEmocional('¿Cómo te sientes leyendo este tema ahora mismo? Elige una emoción para ajustar tu ritmo.');
      setRefuerzoPositivo('¡Buen trabajo! Avanzar paso a paso con calma es la mejor estrategia para aprender.');
    }
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setImageUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error procesando imagen.');
    }
  };

  const handleSubmit = async () => {
    setError(null);
    let candidate: EducationalResource;

    if (modalMode === 'json') {
      try {
        const parsed = JSON.parse(rawJsonText);
        const validation = validateRepositoryItemJson(parsed);
        if (!validation.valid || !validation.data) {
          setError(validation.error || 'JSON inválido.');
          return;
        }
        candidate = {
          ...validation.data,
          id: initialResource?.id || validation.data.id,
          isPublished: true
        };
      } catch {
        setError('Error de sintaxis JSON. Revisa comas y comillas dobles.');
        return;
      }
    } else {
      if (title.trim().length < 3) {
        setError('El título debe tener al menos 3 caracteres.');
        return;
      }
      if (description.trim().length < 5) {
        setError('Añade una descripción clara en Lectura Fácil (mín. 5 caracteres).');
        return;
      }

      const icons: Record<ResourceContentType, string> = {
        general: modality === 'audio' ? '🔊' : modality === 'video' ? '🎬' : modality === 'imagen' ? '🖼️' : '📄',
        tutorial_comparativo: '📊',
        imagen_educativa: '🖼️',
        texto_psicosocial: '🧠'
      };

      const tutorialSteps = tutorialText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 12);

      candidate = {
        id: initialResource?.id || `res_${Date.now()}`,
        categoria: category,
        modalidad: modality,
        contentType,
        icono: initialResource?.icono || icons[contentType],
        titulo: title.trim(),
        fuente: source.trim() || 'Administración Impulsa',
        descripcion: description.trim(),
        ideaPrincipal: mainIdea.trim() || undefined,
        lmsCompatibility: ['Moodle', 'Google Classroom'],
        validadorDocente: 'Administración Impulsa',
        isPublished: true,
        tutorialSteps: tutorialSteps.length > 0 ? tutorialSteps : undefined
      };

      if (contentType === 'tutorial_comparativo') {
        const cleanRows = rows
          .filter((r) => r.criterio.trim().length > 0)
          .slice(0, 10);
        if (cleanRows.length === 0) {
          setError('Añade al menos 1 fila con criterio al cuadro comparativo.');
          return;
        }
        candidate.comparativeTable = {
          titulo: tableTitle.trim() || 'Cuadro comparativo interactivo',
          instruccion: 'Activa el «Modo Práctica Interactiva» para completar o editar las comparaciones.',
          columnas: ['Criterio', colA.trim() || 'Opción A', colB.trim() || 'Opción B'],
          filas: cleanRows
        };
      }

      if (contentType === 'imagen_educativa') {
        if (imageUrl.trim().length < 5 || imageAlt.trim().length < 5) {
          setError('Para recursos con imagen, incluye una imagen (archivo o URL) y su texto alternativo accesible (mín. 5 caracteres).');
          return;
        }
        candidate.imageAsset = {
          url: imageUrl.trim(),
          altText: imageAlt.trim(),
          caption: imageCaption.trim() || undefined
        };
      }

      if (contentType === 'texto_psicosocial') {
        const bloques = bloquesText
          .split('\n')
          .map((b) => b.trim())
          .filter(Boolean)
          .slice(0, 8);
        if (!climaCalma.trim() || !metaAprendizaje.trim() || bloques.length === 0 || !pausaEmocional.trim() || !refuerzoPositivo.trim()) {
          setError('Completa todos los bloques de la estructura psicosocial (calma, meta, ideas simples, pausa y refuerzo).');
          return;
        }
        candidate.psychosocialGuide = {
          climaCalma: climaCalma.trim(),
          metaAprendizaje: metaAprendizaje.trim(),
          bloquesSimples: bloques,
          pausaEmocional: pausaEmocional.trim(),
          refuerzoPositivo: refuerzoPositivo.trim()
        };
      }
    }

    setSaving(true);
    try {
      await onSave(candidate);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar en Firestore.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-modal-title"
      className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-150"
    >
      <div className="bg-white rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border-2 border-slate-300 hc-card max-h-[92vh] overflow-y-auto space-y-4">
        {/* Cabecera Admin */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <div>
              <h3 id="admin-modal-title" className="font-bold text-slate-900 text-base sm:text-lg">
                {initialResource ? 'Editar recurso educativo (Admin)' : 'Añadir recurso educativo (Cuenta de Administrador)'}
              </h3>
              <p className="text-[11px] text-slate-500 hc-muted">
                Se publica en la biblioteca compartida para todos los estudiantes bajo reglas de seguridad RBAC.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar editor de administrador"
            className="text-slate-400 hover:text-slate-800 p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Plantillas rápidas 1 clic */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
          <span className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
            Plantillas rápidas para administrador:
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => applyTemplate('comparativo')}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold transition-colors"
            >
              📊 Tutorial: Cuadro comparativo interactivo
            </button>
            <button
              type="button"
              onClick={() => applyTemplate('imagen')}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-purple-50 border border-purple-200 text-purple-800 text-xs font-bold transition-colors"
            >
              🖼️ Imagen educativa con Lectura Fácil
            </button>
            <button
              type="button"
              onClick={() => applyTemplate('psicosocial')}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold transition-colors"
            >
              🧠 Texto simple estructurado psicosocialmente
            </button>
          </div>
        </div>

        {/* Alternador Formulario / JSON */}
        <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setModalMode('form')}
            className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${
              modalMode === 'form' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Editor visual guiado
          </button>
          <button
            type="button"
            onClick={() => setModalMode('json')}
            className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all inline-flex items-center justify-center gap-1 ${
              modalMode === 'json' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            <span>JSON directo</span>
          </button>
        </div>

        {error && (
          <div className="text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">
            {error}
          </div>
        )}

        {modalMode === 'form' ? (
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Título del recurso</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej: Tutorial para crear un cuadro comparativo interactivo"
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-slate-800 focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Tipo de contenido interactivo</label>
                <select
                  value={contentType}
                  onChange={(e) => setContentType(e.target.value as ResourceContentType)}
                  className="w-full border border-slate-300 rounded-xl px-2.5 py-2 bg-white text-slate-800"
                >
                  <option value="tutorial_comparativo">📊 Tutorial + Cuadro comparativo</option>
                  <option value="imagen_educativa">🖼️ Imagen educativa DUA</option>
                  <option value="texto_psicosocial">🧠 Texto estructurado psicosocialmente</option>
                  <option value="general">📄 Guía general DUA</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Categoría pedagógica</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CategoryKey)}
                  className="w-full border border-slate-300 rounded-xl px-2.5 py-2 bg-white text-slate-800"
                >
                  <option value="tiempo">Organizar mi tiempo</option>
                  <option value="instruccion">Entender una instrucción</option>
                  <option value="tarea">Planificar una tarea</option>
                  <option value="autonomo">Aprender por mi cuenta</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Formato DUA</label>
                <select
                  value={modality}
                  onChange={(e) => setModality(e.target.value as ModalityKey)}
                  className="w-full border border-slate-300 rounded-xl px-2.5 py-2 bg-white text-slate-800"
                >
                  <option value="texto">📝 Texto claro</option>
                  <option value="imagen">🖼️ Imagen / Esquema</option>
                  <option value="audio">🔊 Audio</option>
                  <option value="video">🎬 Video</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Fuente / Autoría</label>
                <input
                  type="text"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-slate-800"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Idea principal (Lectura Fácil)</label>
                <input
                  type="text"
                  value={mainIdea}
                  onChange={(e) => setMainIdea(e.target.value)}
                  placeholder="Frase clave de 1 sola línea"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Descripción en lenguaje claro</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explica de forma amable qué aprenderá el estudiante con este recurso..."
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-slate-800"
              />
            </div>

            {/* Sección: Pasos del tutorial (para comparativo o general) */}
            {(contentType === 'tutorial_comparativo' || contentType === 'general') && (
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Pasos del tutorial (1 paso por línea, opcional)
                </label>
                <textarea
                  rows={3}
                  value={tutorialText}
                  onChange={(e) => setTutorialText(e.target.value)}
                  placeholder={'Paso 1...\nPaso 2...\nPaso 3...'}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-slate-800"
                />
              </div>
            )}

            {/* Sección: Cuadro Comparativo Interactivo */}
            {contentType === 'tutorial_comparativo' && (
              <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-3.5 space-y-3">
                <span className="block font-extrabold text-blue-900 uppercase tracking-wider text-[11px]">
                  Configuración del Cuadro Comparativo Interactivo
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={tableTitle}
                    onChange={(e) => setTableTitle(e.target.value)}
                    placeholder="Título del cuadro"
                    className="border border-blue-200 rounded-xl px-2.5 py-1.5 bg-white text-slate-800"
                  />
                  <input
                    type="text"
                    value={colA}
                    onChange={(e) => setColA(e.target.value)}
                    placeholder="Nombre Columna A"
                    className="border border-blue-200 rounded-xl px-2.5 py-1.5 bg-white text-slate-800"
                  />
                  <input
                    type="text"
                    value={colB}
                    onChange={(e) => setColB(e.target.value)}
                    placeholder="Nombre Columna B"
                    className="border border-blue-200 rounded-xl px-2.5 py-1.5 bg-white text-slate-800"
                  />
                </div>

                <div className="space-y-2">
                  {rows.map((row, idx) => (
                    <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center bg-white p-2 rounded-xl border border-blue-100">
                      <input
                        type="text"
                        value={row.criterio}
                        onChange={(e) =>
                          setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, criterio: e.target.value } : r)))
                        }
                        placeholder="Criterio"
                        className="sm:col-span-3 border border-slate-200 rounded-lg px-2 py-1"
                      />
                      <input
                        type="text"
                        value={row.valorA}
                        onChange={(e) =>
                          setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, valorA: e.target.value } : r)))
                        }
                        placeholder={colA}
                        className="sm:col-span-4 border border-slate-200 rounded-lg px-2 py-1"
                      />
                      <input
                        type="text"
                        value={row.valorB}
                        onChange={(e) =>
                          setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, valorB: e.target.value } : r)))
                        }
                        placeholder={colB}
                        className="sm:col-span-4 border border-slate-200 rounded-lg px-2 py-1"
                      />
                      <button
                        type="button"
                        onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Eliminar fila"
                        className="sm:col-span-1 text-red-500 hover:text-red-700 flex justify-center p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {rows.length < 10 && (
                    <button
                      type="button"
                      onClick={() =>
                        setRows((prev) => [...prev, { criterio: '', valorA: '', valorB: '', pista: '' }])
                      }
                      className="inline-flex items-center gap-1 text-blue-700 font-bold hover:underline"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Añadir fila al cuadro</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Sección: Imagen Educativa */}
            {contentType === 'imagen_educativa' && (
              <div className="bg-purple-50/70 border border-purple-200 rounded-2xl p-3.5 space-y-2.5">
                <span className="block font-extrabold text-purple-900 uppercase tracking-wider text-[11px]">
                  Imagen educativa y texto alternativo accesible
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-purple-300 text-purple-800 font-bold cursor-pointer hover:bg-purple-100">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Subir imagen local (optimizada)</span>
                    <input type="file" accept="image/*" onChange={handleImageFileChange} className="sr-only" />
                  </label>
                  <span className="text-[11px] text-slate-500">o pega una URL HTTPS abajo:</span>
                </div>
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://... o data:image/..."
                  className="w-full border border-purple-200 rounded-xl px-3 py-1.5 bg-white text-slate-800"
                />
                <input
                  type="text"
                  value={imageAlt}
                  onChange={(e) => setImageAlt(e.target.value)}
                  placeholder="Texto alternativo accesible (describe qué muestra la imagen para lectores de pantalla)"
                  className="w-full border border-purple-200 rounded-xl px-3 py-1.5 bg-white text-slate-800"
                />
                <input
                  type="text"
                  value={imageCaption}
                  onChange={(e) => setImageCaption(e.target.value)}
                  placeholder="Pie de imagen en Lectura Fácil (opcional)"
                  className="w-full border border-purple-200 rounded-xl px-3 py-1.5 bg-white text-slate-800"
                />
              </div>
            )}

            {/* Sección: Texto Estructurado Psicosocialmente */}
            {contentType === 'texto_psicosocial' && (
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3.5 space-y-2.5">
                <span className="block font-extrabold text-emerald-900 uppercase tracking-wider text-[11px]">
                  Estructura Psicosocial de Aprendizaje (Lectura Fácil + Bienestar)
                </span>
                <div>
                  <label className="block font-bold text-slate-700 mb-0.5">1. Clima emocional y calma inicial</label>
                  <input
                    type="text"
                    value={climaCalma}
                    onChange={(e) => setClimaCalma(e.target.value)}
                    placeholder="Mensaje breve para tranquilizar y validar el ritmo del estudiante"
                    className="w-full border border-emerald-200 rounded-xl px-3 py-1.5 bg-white text-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-0.5">2. Meta clara de aprendizaje</label>
                  <input
                    type="text"
                    value={metaAprendizaje}
                    onChange={(e) => setMetaAprendizaje(e.target.value)}
                    placeholder="Qué logrará entender hoy en 1 frase sencilla"
                    className="w-full border border-emerald-200 rounded-xl px-3 py-1.5 bg-white text-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-0.5">3. Bloques simples de contenido (1 por línea, máx. 8)</label>
                  <textarea
                    rows={3}
                    value={bloquesText}
                    onChange={(e) => setBloquesText(e.target.value)}
                    placeholder={'1. Idea clave corta...\n2. Ejemplo cercano...\n3. Cómo aplicarlo hoy...'}
                    className="w-full border border-emerald-200 rounded-xl px-3 py-1.5 bg-white text-slate-800"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-0.5">4. Pausa emocional / pregunta</label>
                    <input
                      type="text"
                      value={pausaEmocional}
                      onChange={(e) => setPausaEmocional(e.target.value)}
                      placeholder="Ej: ¿Cómo sientes tu nivel de calma ahora?"
                      className="w-full border border-emerald-200 rounded-xl px-3 py-1.5 bg-white text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-0.5">5. Refuerzo positivo final</label>
                    <input
                      type="text"
                      value={refuerzoPositivo}
                      onChange={(e) => setRefuerzoPositivo(e.target.value)}
                      placeholder="Mensaje alentador de cierre"
                      className="w-full border border-emerald-200 rounded-xl px-3 py-1.5 bg-white text-slate-800"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div>
            <label className="block font-bold text-slate-700 mb-1 text-xs">
              Esquema JSON del Recurso Educativo Estructurado
            </label>
            <textarea
              rows={11}
              value={rawJsonText}
              onChange={(e) => setRawJsonText(e.target.value)}
              className="w-full font-mono text-[11px] p-3 border border-slate-300 rounded-xl bg-slate-900 text-emerald-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSubmit}
            className="hc-btn-primary px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold shadow-xs hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Publicando en Firestore...' : initialResource ? 'Guardar cambios (Admin)' : 'Publicar recurso (Admin)'}
          </button>
        </div>
      </div>
    </div>
  );
};
