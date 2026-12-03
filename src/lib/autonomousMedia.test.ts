import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCombinedVideoNarrationScript,
  buildVideoSceneSvg,
  detectAutonomousMediaIntent,
  formatPreferredFormatLabel,
  mapResponseFormatToPedagogicalNeed,
  normalizeVideoScenes,
  suggestFormatFromPrompt
} from './autonomousMedia.ts';

test('detectAutonomousMediaIntent prioritizes video requests, then visual/image requests, then model suggestion', () => {
  assert.equal(
    detectAutonomousMediaIntent('Explícame con un video cómo citar en normas APA', 'lectura_facil'),
    'video'
  );
  assert.equal(
    detectAutonomousMediaIntent('Quiero ver una imagen de cómo hacer referencias en normas APA 7 edición', 'lectura_facil'),
    'imagen'
  );
  assert.equal(
    detectAutonomousMediaIntent('Ayúdame con este tema de historia', 'apoyo_visual'),
    'imagen'
  );
  assert.equal(
    detectAutonomousMediaIntent('¿Qué hora es?', 'lectura_facil', 'imagen'),
    'imagen'
  );
  assert.equal(
    detectAutonomousMediaIntent('Solo dime sí o no', 'lectura_facil', 'ninguno'),
    'ninguno'
  );
});

test('normalizeVideoScenes falls back gracefully from steps when model scenes are absent', () => {
  const scenes = normalizeVideoScenes(
    undefined,
    'Normas APA 7ª edición',
    'Aprende a ordenar autor, año, título y enlace.',
    [
      { numero: 1, accion: 'Escribe el apellido del autor', detalle: 'Seguido de la inicial del nombre.' },
      { numero: 2, accion: 'Agrega el año entre paréntesis', detalle: 'Por ejemplo: (2024).' }
    ]
  );

  assert.equal(scenes.length, 3);
  assert.equal(scenes[0].numero, 1);
  assert.ok(scenes[1].titulo.includes('Escribe el apellido'));
});

test('buildVideoSceneSvg and buildCombinedVideoNarrationScript produce accessible SVG and Spanish script', () => {
  const scenes = normalizeVideoScenes(
    [
      {
        numero: 1,
        titulo: 'Autor y año',
        guionVoz: 'Primero anota el apellido del autor y el año entre paréntesis.',
        elementoVisual: 'Tarjeta con ejemplo: Pérez, J. (2024).',
        duracionSeg: 6
      },
      {
        numero: 2,
        titulo: 'Título y fuente',
        guionVoz: 'Luego escribe el título en cursiva y el enlace oficial.',
        elementoVisual: 'Flecha hacia enlace confiable.',
        duracionSeg: 6
      }
    ],
    'Referencias APA',
    'Guía visual'
  );

  const svg = buildVideoSceneSvg(scenes[0], scenes.length, 'Referencias APA');
  assert.ok(svg.includes('<svg'));
  assert.ok(svg.includes('Autor y año'));
  assert.ok(svg.includes('Pérez, J. (2024)'));

  const script = buildCombinedVideoNarrationScript('Referencias APA', scenes);
  assert.ok(script.includes('Escena 1, Autor y año'));
  assert.ok(script.includes('Escena 2, Título y fuente'));
});

test('suggestFormatFromPrompt and mapResponseFormatToPedagogicalNeed handle all 4 chat response formats', () => {
  assert.equal(suggestFormatFromPrompt('Quiero un video sobre la célula'), 'video');
  assert.equal(suggestFormatFromPrompt('Muéstrame una imagen o esquema de citas APA'), 'imagen');
  assert.equal(suggestFormatFromPrompt('Prefiero escucharlo en audio'), 'audio');
  assert.equal(suggestFormatFromPrompt('¿Cómo organizo mi semana de exámenes?'), 'texto');

  assert.equal(mapResponseFormatToPedagogicalNeed('imagen', 'lectura_facil'), 'apoyo_visual');
  assert.equal(mapResponseFormatToPedagogicalNeed('video', 'lectura_facil'), 'apoyo_visual');
  assert.equal(mapResponseFormatToPedagogicalNeed('audio', 'lectura_facil'), 'auditivo_subtitulos');
  assert.equal(mapResponseFormatToPedagogicalNeed('texto', 'lectura_facil'), 'lectura_facil');
  assert.equal(mapResponseFormatToPedagogicalNeed('texto', 'apoyo_visual'), 'tdah_estructura');

  assert.equal(formatPreferredFormatLabel('texto'), 'Texto paso a paso');
  assert.equal(formatPreferredFormatLabel('imagen'), 'Imagen');
  assert.equal(formatPreferredFormatLabel('video'), 'Video');
  assert.equal(formatPreferredFormatLabel('audio'), 'Audio');
});
