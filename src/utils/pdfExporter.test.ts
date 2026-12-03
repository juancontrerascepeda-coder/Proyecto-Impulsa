import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPdfFilename,
  buildSimplifiedResourcePdfData,
  generateSimplifiedResourcePdfBytes,
  sanitizePdfText
} from './pdfExporter.ts';
import { EducationalResource } from '../types/impulsa.ts';

const SAMPLE_RESOURCE: EducationalResource = {
  id: 'repo-test-1',
  categoria: 'tiempo',
  modalidad: 'imagen',
  icono: '⏱️',
  titulo: 'Tablero visual Pomodoro adaptado (20 min trabajo / 5 min descanso)',
  fuente: 'Repositorio ARASAAC / Apoyo DUA',
  descripcion: 'Secuencia de pictogramas claros para organizar bloques cortos de concentración.',
  lmsCompatibility: ['Moodle', 'Google Classroom'],
  validadorDocente: 'Comité DUA'
};

test('sanitizePdfText removes emojis while preserving Spanish accents and punctuation', () => {
  const cleaned = sanitizePdfText('📘 Guía rápida: ¿Cómo estudiar más fácil? ¡Ánimo!');
  assert.equal(cleaned, 'Guía rápida: ¿Cómo estudiar más fácil? ¡Ánimo!');
});

test('buildPdfFilename produces a clean lowercase .pdf slug', () => {
  const name = buildPdfFilename(SAMPLE_RESOURCE);
  assert.match(name, /^impulsa-tablero-visual-pomodoro-adaptado.*\.pdf$/);
  assert.ok(!name.includes(' '));
});

test('buildSimplifiedResourcePdfData enriches resource with easy-read steps and main idea', () => {
  const data = buildSimplifiedResourcePdfData(SAMPLE_RESOURCE);
  assert.equal(data.categoryLabel, 'Organizar mi tiempo');
  assert.equal(data.modalityLabel, 'Apoyo Visual / Pictogramas');
  assert.ok(data.mainIdea.length > 10);
  assert.ok(data.steps.length >= 3);
});

test('generateSimplifiedResourcePdfBytes produces valid %PDF binary bytes', () => {
  const bytes = generateSimplifiedResourcePdfBytes(SAMPLE_RESOURCE);
  assert.ok(bytes instanceof Uint8Array);
  assert.ok(bytes.byteLength > 1000);
  const header = new TextDecoder().decode(bytes.slice(0, 5));
  assert.equal(header, '%PDF-');
});

test('buildSimplifiedResourcePdfData and generateSimplifiedResourcePdfBytes support comparative tutorials and psychosocial guides', () => {
  const comparativeResource: EducationalResource = {
    id: 'repo-test-comp',
    categoria: 'autonomo',
    modalidad: 'imagen',
    contentType: 'tutorial_comparativo',
    icono: '📊',
    titulo: 'Tutorial: Cuadro comparativo de técnicas de estudio',
    fuente: 'Equipo DUA',
    descripcion: 'Aprende a organizar similitudes y diferencias sin sobrecarga cognitiva.',
    tutorialSteps: ['Paso 1: Elige dos conceptos', 'Paso 2: Define criterios simples'],
    comparativeTable: {
      titulo: 'Comparativa básica',
      columnas: ['Criterio', 'Resumen', 'Mapa conceptual'],
      filas: [{ criterio: 'Visualización', valorA: 'Texto lineal', valorB: 'Nodos visuales' }]
    }
  };

  const compData = buildSimplifiedResourcePdfData(comparativeResource);
  assert.deepEqual(compData.steps, ['Paso 1: Elige dos conceptos', 'Paso 2: Define criterios simples']);
  assert.ok(compData.comparativeRows && compData.comparativeRows[0].includes('Resumen -> Texto lineal'));
  const compBytes = generateSimplifiedResourcePdfBytes(comparativeResource);
  assert.equal(new TextDecoder().decode(compBytes.slice(0, 5)), '%PDF-');

  const psychoResource: EducationalResource = {
    id: 'repo-test-psy',
    categoria: 'tiempo',
    modalidad: 'texto',
    contentType: 'texto_psicosocial',
    icono: '🧠',
    titulo: 'Guía psicosocial para aprender con calma',
    fuente: 'Bienestar Educativo',
    descripcion: 'Lectura fácil estructurada emocionalmente.',
    psychosocialGuide: {
      climaCalma: 'Respira hondo tres veces antes de abrir el libro.',
      metaAprendizaje: 'Comprender una sola idea clave hoy.',
      bloquesSimples: ['Lee una frase corta.', 'Descansa 30 segundos.'],
      pausaEmocional: 'Si sientes bloqueo, bebe agua y vuelve luego.',
      refuerzoPositivo: 'Cada minuto dedicado suma progreso real.'
    }
  };

  const psyData = buildSimplifiedResourcePdfData(psychoResource);
  assert.deepEqual(psyData.steps, ['Lee una frase corta.', 'Descansa 30 segundos.']);
  assert.ok(psyData.psychosocialSummary && psyData.psychosocialSummary.length === 4);
  const psyBytes = generateSimplifiedResourcePdfBytes(psychoResource);
  assert.equal(new TextDecoder().decode(psyBytes.slice(0, 5)), '%PDF-');
});

