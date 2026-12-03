import type { CategoryKey, PedagogicalNeed } from '../types/impulsa.ts';

export interface ArasaacPictogramEntry {
  id: string;
  arasaacId: number;
  categoria: CategoryKey;
  titulo: string;
  etiquetaLecturaFacil: string;
  descripcionVisual: string;
  usoPedagogico: string;
  keywords: string[];
}

/**
 * Categorized ARASAAC pedagogical repository managed on the backend so prompts
 * stay grounded in validated visual supports without exposing API credentials.
 */
export const ARASAAC_PEDAGOGICAL_REPOSITORY: ArasaacPictogramEntry[] = [
  {
    id: 'arasaac-tiempo-reloj',
    arasaacId: 2549,
    categoria: 'tiempo',
    titulo: 'Reloj visual de bloque corto (15-20 min)',
    etiquetaLecturaFacil: 'Trabaja un bloque corto mirando el reloj.',
    descripcionVisual: 'Pictograma de reloj para medir un bloque de estudio corto.',
    usoPedagogico: 'Ayuda a visualizar la duración real de una actividad en bloques breves de concentración.',
    keywords: ['tiempo', 'horario', 'reloj', 'pomodoro', 'bloque', 'concentr', 'minuto', 'tarde']
  },
  {
    id: 'arasaac-tiempo-pausa',
    arasaacId: 36109,
    categoria: 'tiempo',
    titulo: 'Pausa activa y descanso tranquilo',
    etiquetaLecturaFacil: 'Descansa 5 minutos, respira y toma agua.',
    descripcionVisual: 'Pictograma de descanso y pausa tranquila entre bloques.',
    usoPedagogico: 'Marca el cierre de cada bloque corto de estudio para evitar fatiga.',
    keywords: ['descanso', 'pausa', 'cansado', 'cansancio', 'respirar', 'agua', 'estres', 'bloqueo']
  },
  {
    id: 'arasaac-tiempo-agenda',
    arasaacId: 3071,
    categoria: 'tiempo',
    titulo: 'Agenda visual de 3 prioridades',
    etiquetaLecturaFacil: 'Elige solo 1 tarea principal para empezar.',
    descripcionVisual: 'Pictograma de calendario simple para organizar prioridades.',
    usoPedagogico: 'Reduce la sobrecarga mostrando máximo tres metas concretas por sesión.',
    keywords: ['agenda', 'prioridad', 'calendario', 'semana', 'organizar', 'orden']
  },
  {
    id: 'arasaac-instruccion-verbo',
    arasaacId: 6219,
    categoria: 'instruccion',
    titulo: 'Subrayar el verbo de la instrucción',
    etiquetaLecturaFacil: 'Busca la palabra que indica qué hacer.',
    descripcionVisual: 'Pictograma de subrayar una palabra clave en un texto.',
    usoPedagogico: 'Aclara consignas largas identificando acciones como comparar, explicar o resumir.',
    keywords: ['instruccion', 'consigna', 'verbo', 'rubrica', 'enunciado', 'pregunta', 'pide', 'entiendo']
  },
  {
    id: 'arasaac-instruccion-comparar',
    arasaacId: 25282,
    categoria: 'instruccion',
    titulo: 'Ordenar partes y comparar ideas',
    etiquetaLecturaFacil: 'Ordena parecidos, diferencias o pasos en secuencia.',
    descripcionVisual: 'Pictograma de secuencia ordenada para estructurar ideas.',
    usoPedagogico: 'Facilita contrastar dos temas o ordenar requisitos con frases muy cortas.',
    keywords: ['comparar', 'cuadro', 'tabla', 'diferencia', 'semejanza', 'ejemplo']
  },
  {
    id: 'arasaac-instruccion-aclarar',
    arasaacId: 7217,
    categoria: 'instruccion',
    titulo: 'Pedir aclaración con una frase simple',
    etiquetaLecturaFacil: 'Pregunta si una palabra te confunde.',
    descripcionVisual: 'Pictograma de pregunta para solicitar aclaración.',
    usoPedagogico: 'Fomenta la participación segura cuando una palabra técnica no es clara.',
    keywords: ['duda', 'palabra', 'significa', 'profesor', 'docente', 'explicar']
  },
  {
    id: 'arasaac-tarea-dividir',
    arasaacId: 27069,
    categoria: 'tarea',
    titulo: 'Dividir la tarea en partes pequeñas',
    etiquetaLecturaFacil: 'Empieza solo por el paso 1.',
    descripcionVisual: 'Pictograma de dividir una tarea en partes más pequeñas.',
    usoPedagogico: 'Transforma ensayos o talleres extensos en micro-pasos manejables.',
    keywords: ['tarea', 'ensayo', 'proyecto', 'ejercicio', 'dividir', 'empezar', 'larga', 'historia', 'matem']
  },
  {
    id: 'arasaac-tarea-materiales',
    arasaacId: 2359,
    categoria: 'tarea',
    titulo: 'Reunir cuaderno y guía sobre la mesa',
    etiquetaLecturaFacil: 'Ten a mano solo el archivo o cuaderno que necesitas.',
    descripcionVisual: 'Pictograma de cuaderno abierto para trabajar con orden.',
    usoPedagogico: 'Disminuye distracciones visuales antes de iniciar un ejercicio.',
    keywords: ['apuntes', 'cuaderno', 'material', 'documento', 'archivo', 'pdf', 'lectura']
  },
  {
    id: 'arasaac-tarea-checklist',
    arasaacId: 30207,
    categoria: 'tarea',
    titulo: 'Lista de verificación antes de entregar',
    etiquetaLecturaFacil: 'Revisa y marca cada requisito completado.',
    descripcionVisual: 'Pictograma de lista para verificar requisitos antes de entregar.',
    usoPedagogico: 'Asegura calidad antes de subir trabajos a Moodle o Google Classroom.',
    keywords: ['revisar', 'entregar', 'moodle', 'classroom', 'lista', 'checklist', 'enviar']
  },
  {
    id: 'arasaac-autonomo-mapa',
    arasaacId: 35075,
    categoria: 'autonomo',
    titulo: 'Mapa visual de 3 ideas clave',
    etiquetaLecturaFacil: 'Resume el tema en un mapa visual sencillo.',
    descripcionVisual: 'Pictograma de mapa conceptual con ideas conectadas.',
    usoPedagogico: 'Apoya la comprensión visual sin depender de párrafos extensos.',
    keywords: ['mapa', 'esquema', 'dibujo', 'visual', 'imagen', 'ideas', 'resumir', 'estudiar']
  },
  {
    id: 'arasaac-autonomo-voz',
    arasaacId: 6517,
    categoria: 'autonomo',
    titulo: 'Explicar con mis propias palabras',
    etiquetaLecturaFacil: 'Cuenta lo que entendiste en voz alta en 1 minuto.',
    descripcionVisual: 'Pictograma de persona hablando y explicando una idea.',
    usoPedagogico: 'Consolida el aprendizaje autónomo mediante autoexplicación sencilla.',
    keywords: ['explicar', 'audio', 'voz', 'memoria', 'recordar', 'repasar', 'autonom']
  },
  {
    id: 'arasaac-autonomo-escucha',
    arasaacId: 6572,
    categoria: 'autonomo',
    titulo: 'Escuchar paso a paso y pausar',
    etiquetaLecturaFacil: 'Escucha una idea a la vez y pausa cuando quieras.',
    descripcionVisual: 'Pictograma de escuchar con atención.',
    usoPedagogico: 'Refuerza la accesibilidad auditiva con ritmo pausado y conectores claros.',
    keywords: ['escuchar', 'video', 'subtitulo', 'lento', 'pausado', 'ritmo', 'auditiv']
  }
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Selects categorized ARASAAC pedagogical supports relevant to the student's prompt
 * and active learning profile for backend system instruction injection.
 */
export function selectRelevantArasaacEntries(
  query: string,
  pedagogicalNeed: PedagogicalNeed,
  categoryHint?: CategoryKey,
  limit = 3
): ArasaacPictogramEntry[] {
  const normQuery = normalizeText(query || '');

  const preferredCategoriesByNeed: Record<PedagogicalNeed, CategoryKey[]> = {
    lectura_facil: ['instruccion', 'tarea'],
    tdah_estructura: ['tiempo', 'tarea'],
    apoyo_visual: ['autonomo', 'instruccion'],
    auditivo_subtitulos: ['autonomo', 'instruccion']
  };

  const preferredCats = preferredCategoriesByNeed[pedagogicalNeed] || ['tarea'];

  const scored = ARASAAC_PEDAGOGICAL_REPOSITORY.map((entry) => {
    let score = 0;
    if (categoryHint && entry.categoria === categoryHint) {
      score += 4;
    }
    if (preferredCats.includes(entry.categoria)) {
      score += 2;
    }
    for (const kw of entry.keywords) {
      if (normQuery.includes(kw)) {
        score += 3;
      }
    }
    return { entry, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, Math.max(1, Math.min(limit, 6))).map((item) => item.entry);
}

/**
 * Formats categorized ARASAAC entries into a structured backend prompt block.
 */
export function formatArasaacContextForPrompt(entries: ArasaacPictogramEntry[]): string {
  if (!entries || entries.length === 0) return '';

  const lines = entries.map(
    (e, idx) =>
      `- [ARASAAC #${e.arasaacId} · Categoría: ${e.categoria}] ${e.titulo}: "${e.etiquetaLecturaFacil}" (${e.descripcionVisual}). Uso pedagógico: ${e.usoPedagogico}`
  );

  return (
    'REPOSITORIO PEDAGÓGICO CATEGORIZADO ARASAAC (INYECTADO DESDE EL SERVIDOR):\n' +
    'Utiliza estos apoyos pictográficos verificados como referencia concreta en sugerenciaVisual y en tus pasos cuando ayude al estudiante:\n' +
    lines.join('\n')
  );
}
