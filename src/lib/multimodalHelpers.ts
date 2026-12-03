import type { ArasaacSupportItem, PedagogicalNeed } from '../types/impulsa.ts';

export interface SpokenScriptInput {
  content?: string;
  resumenLecturaFacil?: string;
  explicacionPrincipal?: string;
  requisitosDetectados?: string[];
  pasosInteractivos?: { numero: number; accion: string; detalle?: string }[];
  sugerenciaVisual?: string;
}

/**
 * Removes decorative emojis and markdown markers so TTS voices read smoothly in Spanish.
 */
export function cleanTextForSpeech(text: string): string {
  return String(text || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/[*_`#>]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Builds a complete, calm, structured Spanish reading script for TTS playback
 * from a structured tutor response (summary, main explanation, detected requirements, and steps).
 */
export function buildSpokenExplanationScript(input: SpokenScriptInput): string {
  const parts: string[] = [];

  const resumen = cleanTextForSpeech(input.resumenLecturaFacil || '');
  const principal = cleanTextForSpeech(input.explicacionPrincipal || '');

  if (resumen) {
    parts.push(`Idea clave. ${resumen}`);
  }
  if (principal && principal !== resumen) {
    parts.push(principal);
  }

  if (Array.isArray(input.requisitosDetectados) && input.requisitosDetectados.length > 0) {
    const reqList = input.requisitosDetectados
      .map((r, i) => `Requisito ${i + 1}: ${cleanTextForSpeech(r)}`)
      .filter(Boolean)
      .join('. ');
    if (reqList) {
      parts.push(`Lo que pide tu indicación: ${reqList}.`);
    }
  }

  if (Array.isArray(input.pasosInteractivos) && input.pasosInteractivos.length > 0) {
    const stepLines = input.pasosInteractivos
      .map((step) => {
        const accion = cleanTextForSpeech(step.accion);
        const detalle = cleanTextForSpeech(step.detalle || '');
        if (!accion) return '';
        return detalle
          ? `Paso ${step.numero}: ${accion}. ${detalle}`
          : `Paso ${step.numero}: ${accion}`;
      })
      .filter(Boolean)
      .join('. ');
    if (stepLines) {
      parts.push(`Pasos para avanzar: ${stepLines}.`);
    }
  }

  if (parts.length === 0) {
    const fallback = cleanTextForSpeech(input.content || '');
    return fallback.slice(0, 2200);
  }

  return parts.join(' ').slice(0, 2200);
}

/**
 * Returns the public ARASAAC CDN PNG URL for a validated pictogram ID.
 */
export function getArasaacPictogramImageUrl(arasaacId: number): string {
  const safeId = Math.max(1, Math.floor(Number(arasaacId) || 2549));
  return `https://static.arasaac.org/pictograms/${safeId}/${safeId}_300.png`;
}

/**
 * Sanitizes an SVG string generated for educational visual diagrams:
 * - extracts the <svg>...</svg> element
 * - strips scripts, foreignObject, event handlers (onload/onclick/etc.), and javascript: URIs
 * - enforces explicit width/height/viewBox attributes for crisp rendering
 */
export function sanitizeEducationalSvg(rawSvg: string | undefined): string | null {
  if (!rawSvg || typeof rawSvg !== 'string') return null;
  const cleaned = rawSvg
    .replace(/^```(?:svg|xml|html)?\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  const match = cleaned.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return null;

  let svg = match[0]
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '');

  if (!/xmlns\s*=/.test(svg)) {
    svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/viewBox\s*=/.test(svg)) {
    svg = svg.replace('<svg', '<svg viewBox="0 0 800 480"');
  }

  return svg;
}

function escapeXml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = cleanTextForSpeech(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxChars) {
      current = candidate;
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

/**
 * Builds a crisp, high-contrast accessible SVG visual guide card
 * showing up to 4 numbered steps and visual cues when a diagram is requested.
 */
export function buildAccessibleVisualDiagramSvg(params: {
  title: string;
  summary: string;
  steps?: { numero: number; accion: string }[];
  arasaac?: ArasaacSupportItem[];
  pedagogicalNeed?: PedagogicalNeed;
}): string {
  const safeSteps = (params.steps || []).slice(0, 4);
  const headerLines = wrapLines(params.title || 'Esquema visual de estudio', 54, 1);
  const summaryLines = wrapLines(params.summary || 'Guía paso a paso clara', 74, 2);

  const cardColors = [
    { bg: '#EFF6FF', border: '#2563EB', badge: '#1D4ED8' },
    { bg: '#ECFDF5', border: '#059669', badge: '#047857' },
    { bg: '#FFFBEB', border: '#D97706', badge: '#B45309' },
    { bg: '#F5F3FF', border: '#7C3AED', badge: '#6D28D9' }
  ];

  const cardsSvg =
    safeSteps.length > 0
      ? safeSteps
          .map((step, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const x = 36 + col * 372;
            const y = 148 + row * 144;
            const theme = cardColors[idx % cardColors.length];
            const lines = wrapLines(step.accion, 34, 3);
            const textNodes = lines
              .map(
                (ln, lineIdx) =>
                  `<text x="${x + 62}" y="${y + 44 + lineIdx * 22}" font-family="Arial, sans-serif" font-size="16" font-weight="600" fill="#0F172A">${escapeXml(
                    ln
                  )}</text>`
              )
              .join('');

            return `
              <rect x="${x}" y="${y}" width="352" height="122" rx="16" fill="${theme.bg}" stroke="${theme.border}" stroke-width="2.5" />
              <circle cx="${x + 32}" cy="${y + 40}" r="18" fill="${theme.badge}" />
              <text x="${x + 32}" y="${y + 46}" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="#FFFFFF">${step.numero}</text>
              ${textNodes}
            `;
          })
          .join('')
      : `<rect x="36" y="160" width="728" height="220" rx="18" fill="#EFF6FF" stroke="#2563EB" stroke-width="2.5" />
         <text x="400" y="275" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" font-weight="700" fill="#1E3A8A">${escapeXml(
           summaryLines[0] || 'Esquema visual accesible'
         )}</text>`;

  const summaryNodes = summaryLines
    .map(
      (ln, idx) =>
        `<text x="36" y="${92 + idx * 22}" font-family="Arial, sans-serif" font-size="15" font-weight="500" fill="#334155">${escapeXml(
          ln
        )}</text>`
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 460" width="800" height="460" role="img" aria-label="${escapeXml(
    params.title
  )}">
    <rect width="800" height="460" rx="24" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="3" />
    <rect x="0" y="0" width="800" height="64" rx="24" fill="#1E40AF" />
    <rect x="0" y="40" width="800" height="24" fill="#1E40AF" />
    <text x="36" y="41" font-family="Arial, sans-serif" font-size="20" font-weight="700" fill="#FFFFFF">${escapeXml(
      headerLines[0] || 'Esquema visual'
    )}</text>
    ${summaryNodes}
    ${cardsSvg}
    <text x="36" y="440" font-family="Arial, sans-serif" font-size="12" font-weight="600" fill="#64748B">Impulsa DUA · Apoyo visual accesible</text>
  </svg>`;
}

export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
