import { jsPDF } from 'jspdf';
import { BASE_CONOCIMIENTO } from '../data/knowledgeBase.ts';
import { CategoryKey, EducationalResource, ModalityKey } from '../types/impulsa.ts';

export interface SimplifiedPdfDocumentData {
  title: string;
  categoryLabel: string;
  modalityLabel: string;
  sourceLabel: string;
  validatorLabel: string;
  mainIdea: string;
  description: string;
  steps: string[];
  psychosocialSummary?: string[];
  comparativeRows?: string[];
  lmsList: string[];
  exportedDate: string;
}

const CATEGORY_LABELS: Record<CategoryKey, string> = {
  tiempo: 'Organizar mi tiempo',
  instruccion: 'Entender una instrucción',
  tarea: 'Planificar una tarea',
  autonomo: 'Aprender por mi cuenta'
};

const MODALITY_LABELS: Record<ModalityKey, string> = {
  texto: 'Lectura Fácil / Guía escrita',
  imagen: 'Apoyo Visual / Pictogramas',
  audio: 'Guía Auditiva / Lectura en voz alta',
  video: 'Cápsula Visual con Subtítulos'
};

/**
 * Strips pictographic emojis so standard PDF WinAnsi fonts render clean Spanish text.
 */
export function sanitizePdfText(text: string): string {
  return text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Generates a clean, URL-safe PDF filename for offline storage.
 */
export function buildPdfFilename(resource: EducationalResource): string {
  const slug = resource.titulo
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

  return `impulsa-${slug || resource.id}.pdf`;
}

/**
 * Builds the simplified offline reading structure combining resource metadata
 * and easy-read step-by-step scaffolding for the resource category.
 */
export function buildSimplifiedResourcePdfData(
  resource: EducationalResource
): SimplifiedPdfDocumentData {
  const knowledge = BASE_CONOCIMIENTO[resource.categoria] || BASE_CONOCIMIENTO.tarea;
  const fallbackSteps = knowledge.pasos.breve.length > 0 ? knowledge.pasos.breve : knowledge.pasos.normal;
  const rawSteps =
    resource.tutorialSteps && resource.tutorialSteps.length > 0
      ? resource.tutorialSteps
      : resource.psychosocialGuide?.bloquesSimples?.length
      ? resource.psychosocialGuide.bloquesSimples
      : fallbackSteps;

  const psychosocialSummary = resource.psychosocialGuide
    ? [
        `Calma inicial: ${sanitizePdfText(resource.psychosocialGuide.climaCalma)}`,
        `Meta clara: ${sanitizePdfText(resource.psychosocialGuide.metaAprendizaje)}`,
        `Pausa emocional: ${sanitizePdfText(resource.psychosocialGuide.pausaEmocional)}`,
        `Refuerzo positivo: ${sanitizePdfText(resource.psychosocialGuide.refuerzoPositivo)}`
      ]
    : undefined;

  const comparativeRows = resource.comparativeTable?.filas?.length
    ? resource.comparativeTable.filas.map((row) => {
        const colA = resource.comparativeTable?.columnas?.[1] || 'Opción A';
        const colB = resource.comparativeTable?.columnas?.[2] || 'Opción B';
        return sanitizePdfText(`${row.criterio}: ${colA} -> ${row.valorA} | ${colB} -> ${row.valorB}`);
      })
    : undefined;

  return {
    title: sanitizePdfText(resource.titulo),
    categoryLabel: CATEGORY_LABELS[resource.categoria] || 'Apoyo pedagógico',
    modalityLabel: MODALITY_LABELS[resource.modalidad] || 'Formato accesible DUA',
    sourceLabel: sanitizePdfText(resource.fuente || 'Repositorio Impulsa'),
    validatorLabel: sanitizePdfText(resource.validadorDocente || 'Comité DUA'),
    mainIdea: sanitizePdfText(resource.ideaPrincipal || knowledge.ideaPrincipal),
    description: sanitizePdfText(resource.descripcion),
    steps: rawSteps.map((s) => sanitizePdfText(s)),
    psychosocialSummary,
    comparativeRows,
    lmsList: resource.lmsCompatibility?.length ? resource.lmsCompatibility : ['Moodle', 'Google Classroom'],
    exportedDate: new Date().toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  };
}

/**
 * Renders a simplified, high-contrast, easy-read PDF document as Uint8Array bytes
 * suitable for offline reading and unit testing.
 */
export function generateSimplifiedResourcePdfBytes(resource: EducationalResource): Uint8Array {
  const data = buildSimplifiedResourcePdfData(resource);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  let cursorY = 22;

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > pageHeight - 22) {
      doc.addPage();
      cursorY = 22;
    }
  };

  // Header brand bar (high contrast)
  doc.setFillColor(37, 99, 235);
  doc.rect(margin, cursorY - 6, contentWidth, 10, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text('IMPULSA · GUÍA SIMPLIFICADA PARA LECTURA SIN CONEXIÓN (DUA)', margin + 4, cursorY + 0.5);
  cursorY += 14;

  // Category + Modality metadata pill line
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 64, 175);
  doc.text(`${data.categoryLabel.toUpperCase()}  |  ${data.modalityLabel}`, margin, cursorY);
  cursorY += 8;

  // Resource Title (large easy-read heading)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(data.title, contentWidth) as string[];
  doc.text(titleLines, margin, cursorY);
  cursorY += titleLines.length * 7.5 + 4;

  // Source & validator line
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  const metaLines = doc.splitTextToSize(
    `Fuente: ${data.sourceLabel} · Validado por: ${data.validatorLabel}`,
    contentWidth
  ) as string[];
  doc.text(metaLines, margin, cursorY);
  cursorY += metaLines.length * 5 + 6;

  // Main Idea Callout Box (Lectura Facil)
  const mainIdeaLines = doc.splitTextToSize(data.mainIdea, contentWidth - 10) as string[];
  const boxHeight = Math.max(20, mainIdeaLines.length * 5.8 + 14);
  ensureSpace(boxHeight + 6);

  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(147, 197, 253);
  doc.roundedRect(margin, cursorY, contentWidth, boxHeight, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 64, 175);
  doc.text('IDEA PRINCIPAL (LECTURA FÁCIL)', margin + 5, cursorY + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(mainIdeaLines, margin + 5, cursorY + 14);
  cursorY += boxHeight + 10;

  // Resource Description Section
  ensureSpace(24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('Qué encontrarás en este recurso', margin, cursorY);
  cursorY += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(30, 41, 59);
  const descLines = doc.splitTextToSize(data.description, contentWidth) as string[];
  doc.text(descLines, margin, cursorY);
  cursorY += descLines.length * 6 + 8;

  // Step-by-step guide
  ensureSpace(20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('Pasos sencillos para aplicarlo', margin, cursorY);
  cursorY += 8;

  data.steps.forEach((step, idx) => {
    const stepText = `${idx + 1}. ${step}`;
    const wrapped = doc.splitTextToSize(stepText, contentWidth - 6) as string[];
    const stepHeight = wrapped.length * 6 + 5;
    ensureSpace(stepHeight);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, cursorY - 4, contentWidth, stepHeight, 2, 2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text(wrapped, margin + 4, cursorY + 1.5);
    cursorY += stepHeight + 3;
  });

  if (data.comparativeRows && data.comparativeRows.length > 0) {
    ensureSpace(22);
    cursorY += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text('Cuadro comparativo simplificado', margin, cursorY);
    cursorY += 8;

    data.comparativeRows.forEach((rowLine) => {
      const wrapped = doc.splitTextToSize(rowLine, contentWidth - 6) as string[];
      const rowH = wrapped.length * 5.8 + 5;
      ensureSpace(rowH);
      doc.setFillColor(241, 245, 249);
      doc.roundedRect(margin, cursorY - 4, contentWidth, rowH, 2, 2, 'F');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.setTextColor(30, 41, 59);
      doc.text(wrapped, margin + 3, cursorY + 1.5);
      cursorY += rowH + 2.5;
    });
  }

  if (data.psychosocialSummary && data.psychosocialSummary.length > 0) {
    ensureSpace(24);
    cursorY += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text('Estructura psicosocial de calma y apoyo', margin, cursorY);
    cursorY += 8;

    data.psychosocialSummary.forEach((line) => {
      const wrapped = doc.splitTextToSize(line, contentWidth - 6) as string[];
      const h = wrapped.length * 5.8 + 4;
      ensureSpace(h);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.setTextColor(30, 41, 59);
      doc.text(wrapped, margin + 2, cursorY);
      cursorY += h + 2;
    });
  }

  // Footer note for offline usage
  ensureSpace(20);
  cursorY += 4;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, cursorY, pageWidth - margin, cursorY);
  cursorY += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Exportado el ${data.exportedDate} para lectura sin conexión · Compatible con: ${data.lmsList.join(', ')}`,
    margin,
    cursorY
  );

  const arrayBuffer = doc.output('arraybuffer');
  return new Uint8Array(arrayBuffer);
}

/**
 * Triggers a clean browser download of the simplified PDF without using window.open().
 */
export function downloadResourceAsSimplifiedPdf(resource: EducationalResource): string {
  const bytes = generateSimplifiedResourcePdfBytes(resource);
  const filename = buildPdfFilename(resource);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);

  return filename;
}
