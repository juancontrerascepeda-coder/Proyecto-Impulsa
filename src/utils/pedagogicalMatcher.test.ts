import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyQuestionIntent,
  getPedagogicalResponse,
  filterEducationalResources,
  validateRepositoryItemJson,
  formatReadingEaseSummary
} from './pedagogicalMatcher.ts';
import { INITIAL_REPOSITORIO } from '../data/knowledgeBase.ts';

test('classifyQuestionIntent maps keywords to corresponding pedagogical pillars', () => {
  assert.equal(classifyQuestionIntent('No sé cómo organizar mi horario y me canso rápido'), 'tiempo');
  assert.equal(classifyQuestionIntent('No entiendo qué pide la rúbrica del profesor'), 'instruccion');
  assert.equal(classifyQuestionIntent('Quiero aprender a estudiar solo usando mapas y dibujos'), 'autonomo');
  assert.equal(classifyQuestionIntent('Tengo que hacer un ensayo largo y no sé cómo empezar'), 'tarea');
  assert.equal(classifyQuestionIntent(''), 'tarea'); // Safe default
});

test('getPedagogicalResponse returns complete DUA structures with 3 detail levels', () => {
  const resp = getPedagogicalResponse('tiempo', 'Organizar mi tarde de estudio');
  assert.ok(resp.titulo.includes('Organizar mi tarde de estudio'));
  assert.equal(resp.categoria, 'tiempo');
  assert.ok(resp.ideaPrincipal.length > 10);
  assert.equal(resp.pasos.breve.length, 3);
  assert.equal(resp.pasos.normal.length, 5);
  assert.equal(resp.pasos.detallada.length, 5);
  assert.ok(resp.pictogramas.length >= 4);
  assert.ok(resp.videoCapsule.length >= 4);
  assert.ok(resp.audioScript.guion.length > 20);
});

test('filterEducationalResources filters accurately by modality and search text', () => {
  const all = filterEducationalResources(INITIAL_REPOSITORIO, {});
  assert.equal(all.length, INITIAL_REPOSITORIO.length);

  const imagesOnly = filterEducationalResources(INITIAL_REPOSITORIO, { modalidad: 'imagen' });
  assert.ok(imagesOnly.length > 0);
  assert.ok(imagesOnly.every(r => r.modalidad === 'imagen'));

  const pomodoroSearch = filterEducationalResources(INITIAL_REPOSITORIO, { query: 'pomodoro' });
  assert.ok(pomodoroSearch.length >= 1);
  assert.ok(pomodoroSearch[0].titulo.toLowerCase().includes('pomodoro'));
});

test('validateRepositoryItemJson enforces schema integrity', () => {
  const invalidEmpty = validateRepositoryItemJson(null);
  assert.equal(invalidEmpty.valid, false);

  const invalidCat = validateRepositoryItemJson({
    titulo: 'Recurso prueba',
    categoria: 'categoria_falsa',
    modalidad: 'texto',
    descripcion: 'Una descripción válida'
  });
  assert.equal(invalidCat.valid, false);

  const validItem = validateRepositoryItemJson({
    titulo: 'Plantilla de lectura fácil',
    categoria: 'instruccion',
    modalidad: 'texto',
    descripcion: 'Guía paso a paso para estudiantes.',
    fuente: 'Docente Guía'
  });
  assert.equal(validItem.valid, true);
  assert.equal(validItem.data?.titulo, 'Plantilla de lectura fácil');
  assert.equal(validItem.data?.icono, '📄');
});

test('filterEducationalResources filters accurately by contentType', () => {
  const tutorials = filterEducationalResources(INITIAL_REPOSITORIO, { contentType: 'tutorial_comparativo' });
  assert.ok(tutorials.length >= 1);
  assert.ok(tutorials.every((r) => r.contentType === 'tutorial_comparativo'));

  const psychosocial = filterEducationalResources(INITIAL_REPOSITORIO, { contentType: 'texto_psicosocial' });
  assert.ok(psychosocial.length >= 1);
  assert.ok(psychosocial.every((r) => r.contentType === 'texto_psicosocial'));

  const images = filterEducationalResources(INITIAL_REPOSITORIO, { contentType: 'imagen_educativa' });
  assert.ok(images.length >= 1);
  assert.ok(images.every((r) => r.contentType === 'imagen_educativa'));
});

test('validateRepositoryItemJson preserves sanitized comparativeTable and psychosocialGuide structures', () => {
  const withTable = validateRepositoryItemJson({
    titulo: 'Comparativa accesible',
    categoria: 'autonomo',
    modalidad: 'imagen',
    contentType: 'tutorial_comparativo',
    descripcion: 'Tutorial con cuadro comparativo paso a paso.',
    tutorialSteps: ['Paso 1', 'Paso 2'],
    comparativeTable: {
      titulo: 'Tabla de prueba',
      columnas: ['Aspecto', 'Tema 1', 'Tema 2'],
      filas: [{ criterio: 'Uso', valorA: 'Diario', valorB: 'Semanal', pista: 'Piensa en frecuencia' }]
    }
  });
  assert.equal(withTable.valid, true);
  assert.equal(withTable.data?.contentType, 'tutorial_comparativo');
  assert.equal(withTable.data?.comparativeTable?.filas.length, 1);

  const withPsycho = validateRepositoryItemJson({
    titulo: 'Guía emocional de aprendizaje',
    categoria: 'tiempo',
    modalidad: 'texto',
    contentType: 'texto_psicosocial',
    descripcion: 'Texto psicosocial en lectura fácil.',
    psychosocialGuide: {
      climaCalma: 'Todo está bajo control.',
      metaAprendizaje: 'Aprender un concepto corto.',
      bloquesSimples: ['Bloque uno simple'],
      pausaEmocional: 'Respira suave.',
      refuerzoPositivo: 'Excelente paso.'
    }
  });
  assert.equal(withPsycho.valid, true);
  assert.equal(withPsycho.data?.psychosocialGuide?.bloquesSimples.length, 1);
});

test('formatReadingEaseSummary computes counts and reading times', () => {
  const steps = ['Paso 1: Preparar la mesa.', 'Paso 2: Abrir el libro.', 'Paso 3: Leer 10 minutos.'];
  const summary = formatReadingEaseSummary(steps, 'breve');
  assert.equal(summary.count, 3);
  assert.ok(summary.readingTimeSeconds > 0);
  assert.ok(summary.label.includes('rápida'));
});

