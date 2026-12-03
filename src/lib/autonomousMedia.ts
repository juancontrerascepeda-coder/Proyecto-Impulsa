import type {
  AutonomousMediaType,
  AutonomousVideoScene,
  PedagogicalNeed,
  PreferredResponseFormat
} from '../types/impulsa.ts';
import { cleanTextForSpeech } from './multimodalHelpers.ts';

export function suggestFormatFromPrompt(promptText: string): PreferredResponseFormat {
  const normalized = (promptText || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (/\b(video|videos|animacion|animado|capsula|pelicula)\b/.test(normalized)) {
    return 'video';
  }
  if (
    /\b(imagen|imagenes|dibujo|dibujos|ilustracion|esquema|diagrama|infografia|pictograma|grafico|foto)\b/.test(
      normalized
    )
  ) {
    return 'imagen';
  }
  if (/\b(audio|escuchar|voz|narracion|hablado|podcast)\b/.test(normalized)) {
    return 'audio';
  }
  return 'texto';
}

export function mapResponseFormatToPedagogicalNeed(
  format: PreferredResponseFormat,
  currentNeed: PedagogicalNeed
): PedagogicalNeed {
  if (format === 'imagen' || format === 'video') {
    return 'apoyo_visual';
  }
  if (format === 'audio') {
    return 'auditivo_subtitulos';
  }
  if (currentNeed === 'lectura_facil' || currentNeed === 'tdah_estructura') {
    return currentNeed;
  }
  return 'tdah_estructura';
}

export function formatPreferredFormatLabel(format: PreferredResponseFormat): string {
  switch (format) {
    case 'imagen':
      return 'Imagen';
    case 'video':
      return 'Video';
    case 'audio':
      return 'Audio';
    case 'texto':
    default:
      return 'Texto paso a paso';
  }
}

/**
 * Determines autonomously whether an educational response should automatically generate
 * an explanatory image/diagram, a narrated explanatory video capsule, or remain text-first.
 */
export function detectAutonomousMediaIntent(
  promptText: string,
  pedagogicalNeed: PedagogicalNeed,
  modelSuggestedType?: string
): AutonomousMediaType {
  const normalized = (promptText || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const wantsVideo =
    /\b(video|videos|animacion|animado|anima|capsula|pelicula|mostrar en movimiento|explica con un video|explicame con video)\b/.test(
      normalized
    );
  if (wantsVideo) return 'video';

  const wantsImage =
    /\b(imagen|imagenes|dibujo|dibujos|ilustracion|esquema|diagrama|infografia|mapa conceptual|mapa mental|pictograma|ejemplo visual|grafico|grafica|muestrame|verlo visualmente|normas apa|referencia|citar|estructura)\b/.test(
      normalized
    );
  if (wantsImage) return 'imagen';

  if (modelSuggestedType === 'video' || modelSuggestedType === 'imagen') {
    return modelSuggestedType;
  }

  if (pedagogicalNeed === 'apoyo_visual') {
    return 'imagen';
  }

  // Autonomously offer visual explanations when explaining processes, comparisons, or multi-step concepts
  if (
    /\b(como hacer|como se hace|paso a paso|diferencia entre|ciclo|proceso|partes de|explicame|ensename)\b/.test(
      normalized
    )
  ) {
    return 'imagen';
  }

  return 'ninguno';
}

/**
 * Normalizes and guarantees 3 to 4 structured scenes for an autonomous explanatory video capsule.
 */
export function normalizeVideoScenes(
  rawScenes: unknown,
  fallbackTitle: string,
  fallbackSummary: string,
  steps: { numero: number; accion: string; detalle?: string }[] = []
): AutonomousVideoScene[] {
  if (Array.isArray(rawScenes) && rawScenes.length > 0) {
    const parsed = rawScenes
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .slice(0, 4)
      .map((item, idx) => ({
        numero: typeof item.numero === 'number' && item.numero > 0 ? item.numero : idx + 1,
        titulo:
          typeof item.titulo === 'string' && item.titulo.trim()
            ? item.titulo.trim().slice(0, 90)
            : `Escena ${idx + 1}`,
        guionVoz:
          typeof item.guionVoz === 'string' && item.guionVoz.trim()
            ? item.guionVoz.trim().slice(0, 260)
            : fallbackSummary.slice(0, 220),
        elementoVisual:
          typeof item.elementoVisual === 'string' && item.elementoVisual.trim()
            ? item.elementoVisual.trim().slice(0, 180)
            : 'Tarjeta educativa clara con pasos e iconos DUA.',
        duracionSeg:
          typeof item.duracionSeg === 'number' && item.duracionSeg >= 3 && item.duracionSeg <= 15
            ? Math.round(item.duracionSeg)
            : 6
      }));

    if (parsed.length >= 2) {
      return parsed;
    }
  }

  const safeTitle = cleanTextForSpeech(fallbackTitle || 'Explicación visual paso a paso').slice(0, 72);
  const safeSummary = cleanTextForSpeech(fallbackSummary || 'Vamos a comprender esta idea de forma sencilla.').slice(0, 180);

  const scenes: AutonomousVideoScene[] = [
    {
      numero: 1,
      titulo: safeTitle || 'Idea principal',
      guionVoz: safeSummary,
      elementoVisual: `Título central: "${safeTitle}" con esquema introductorio de colores suaves.`,
      duracionSeg: 6
    }
  ];

  const usableSteps = steps.slice(0, 3);
  if (usableSteps.length > 0) {
    usableSteps.forEach((step, idx) => {
      const action = cleanTextForSpeech(step.accion).slice(0, 80);
      const detail = cleanTextForSpeech(step.detalle || '').slice(0, 160);
      scenes.push({
        numero: idx + 2,
        titulo: `Paso ${step.numero}: ${action}`,
        guionVoz: detail ? `${action}. ${detail}` : action,
        elementoVisual: `Bloque destacado #${step.numero} con flecha de avance y ejemplo práctico.`,
        duracionSeg: 6
      });
    });
  } else {
    scenes.push(
      {
        numero: 2,
        titulo: 'Ejemplo práctico paso a paso',
        guionVoz: 'Observa los elementos principales en orden de izquierda a derecha.',
        elementoVisual: 'Tres tarjetas conectadas con flechas claras y palabras clave.',
        duracionSeg: 6
      },
      {
        numero: 3,
        titulo: 'Revisión y cierre',
        guionVoz: 'Comprueba que cada parte esté completa antes de entregar o continuar.',
        elementoVisual: 'Lista de verificación con marca verde de logro.',
        duracionSeg: 5
      }
    );
  }

  return scenes.slice(0, 4);
}

function escapeXml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapSceneLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = cleanTextForSpeech(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const next = current ? `${current} ${w}` : w;
    if (next.length <= maxChars) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

const SCENE_THEMES = [
  { header: '#1E40AF', accent: '#2563EB', soft: '#EFF6FF', badge: '#1D4ED8' },
  { header: '#065F46', accent: '#059669', soft: '#ECFDF5', badge: '#047857' },
  { header: '#92400E', accent: '#D97706', soft: '#FFFBEB', badge: '#B45309' },
  { header: '#5B21B6', accent: '#7C3AED', soft: '#F5F3FF', badge: '#6D28D9' }
];

/**
 * Generates a crisp 16:9 (800x450) accessible SVG frame for a scene in the autonomous explanatory video.
 */
export function buildVideoSceneSvg(
  scene: AutonomousVideoScene,
  totalScenes: number,
  topicTitle: string
): string {
  const theme = SCENE_THEMES[(scene.numero - 1) % SCENE_THEMES.length];
  const headerText = wrapSceneLines(topicTitle || 'Video explicativo Impulsa', 52, 1)[0] || 'Video explicativo';
  const sceneTitleLines = wrapSceneLines(scene.titulo, 36, 2);
  const visualCueLines = wrapSceneLines(scene.elementoVisual, 48, 3);
  const subtitleLines = wrapSceneLines(scene.guionVoz, 64, 2);

  const progressDots = Array.from({ length: Math.max(1, totalScenes) }, (_, idx) => {
    const cx = 680 + idx * 24;
    const isActive = idx + 1 === scene.numero;
    return `<circle cx="${cx}" cy="34" r="${isActive ? 8 : 5}" fill="${isActive ? '#FFFFFF' : 'rgba(255,255,255,0.45)'}" />`;
  }).join('');

  const titleSvg = sceneTitleLines
    .map(
      (ln, idx) =>
        `<text x="148" y="${124 + idx * 32}" font-family="Arial, sans-serif" font-size="24" font-weight="700" fill="#0F172A">${escapeXml(
          ln
        )}</text>`
    )
    .join('');

  const visualCueSvg = visualCueLines
    .map(
      (ln, idx) =>
        `<text x="72" y="${234 + idx * 26}" font-family="Arial, sans-serif" font-size="18" font-weight="500" fill="#1E293B">${escapeXml(
          ln
        )}</text>`
    )
    .join('');

  const subtitleSvg = subtitleLines
    .map(
      (ln, idx) =>
        `<text x="400" y="${388 + idx * 24}" text-anchor="middle" font-family="Arial, sans-serif" font-size="17" font-weight="600" fill="#FFFFFF">${escapeXml(
          ln
        )}</text>`
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450" role="img" aria-label="${escapeXml(
    `Escena ${scene.numero}: ${scene.titulo}`
  )}">
    <rect width="800" height="450" rx="20" fill="#F8FAFC" />
    <rect x="0" y="0" width="800" height="68" fill="${theme.header}" />
    <text x="32" y="41" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#FFFFFF">${escapeXml(
      headerText
    )}</text>
    ${progressDots}
    <circle cx="88" cy="128" r="34" fill="${theme.badge}" />
    <text x="88" y="138" text-anchor="middle" font-family="Arial, sans-serif" font-size="26" font-weight="700" fill="#FFFFFF">${scene.numero}</text>
    ${titleSvg}
    <rect x="44" y="186" width="712" height="142" rx="18" fill="${theme.soft}" stroke="${theme.accent}" stroke-width="2.5" />
    <text x="72" y="208" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="${theme.badge}">APOYO VISUAL DE ESTA ESCENA</text>
    ${visualCueSvg}
    <rect x="24" y="352" width="752" height="78" rx="14" fill="#0F172A" />
    ${subtitleSvg}
  </svg>`;
}

/**
 * Joins all scenes into a single calm Spanish voiceover script for synchronized TTS narration.
 */
export function buildCombinedVideoNarrationScript(
  topicTitle: string,
  scenes: AutonomousVideoScene[]
): string {
  const safeTitle = cleanTextForSpeech(topicTitle || 'Explicación paso a paso');
  const lines = scenes.map(
    (s) => `Escena ${s.numero}, ${cleanTextForSpeech(s.titulo)}. ${cleanTextForSpeech(s.guionVoz)}`
  );
  return `${safeTitle}. ${lines.join(' ')}`.slice(0, 2100);
}
