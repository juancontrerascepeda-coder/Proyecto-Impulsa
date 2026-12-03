import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAccessibleVisualDiagramSvg,
  buildSpokenExplanationScript,
  cleanTextForSpeech,
  getArasaacPictogramImageUrl,
  sanitizeEducationalSvg,
  svgToDataUrl
} from './multimodalHelpers.ts';

test('cleanTextForSpeech strips emojis and markdown while keeping Spanish accents', () => {
  assert.equal(
    cleanTextForSpeech('📅 **Paso 1:** Lee el *título* con atención ✅'),
    'Paso 1: Lee el título con atención'
  );
});

test('buildSpokenExplanationScript combines summary, explanation, requirements, and steps', () => {
  const script = buildSpokenExplanationScript({
    resumenLecturaFacil: 'Organiza tu tarea en 2 bloques.',
    explicacionPrincipal: 'Vamos paso a paso para no agobiarte.',
    requisitosDetectados: ['Leer capítulo 2', 'Entregar en PDF'],
    pasosInteractivos: [
      { numero: 1, accion: 'Abre el cuaderno', detalle: 'Ten solo un lápiz' },
      { numero: 2, accion: 'Escribe 3 ideas', detalle: '' }
    ]
  });

  assert.ok(script.includes('Idea clave. Organiza tu tarea en 2 bloques.'));
  assert.ok(script.includes('Requisito 1: Leer capítulo 2'));
  assert.ok(script.includes('Paso 1: Abre el cuaderno. Ten solo un lápiz'));
  assert.ok(script.includes('Paso 2: Escribe 3 ideas'));
});

test('getArasaacPictogramImageUrl builds valid ARASAAC static CDN image URLs', () => {
  assert.equal(
    getArasaacPictogramImageUrl(2549),
    'https://static.arasaac.org/pictograms/2549/2549_300.png'
  );
});

test('sanitizeEducationalSvg strips scripts/events and preserves safe SVG markup', () => {
  const unsafe = `\`\`\`svg
  <svg width="400" height="200" onload="alert(1)">
    <script>alert("xss")</script>
    <foreignObject><div>bad</div></foreignObject>
    <rect x="10" y="10" width="100" height="50" onclick="hack()" fill="#2563eb" />
    <text x="20" y="40">Paso 1</text>
  </svg>
  \`\`\``;
  const safe = sanitizeEducationalSvg(unsafe);
  assert.ok(safe);
  assert.ok(!safe.includes('<script'));
  assert.ok(!safe.includes('foreignObject'));
  assert.ok(!safe.includes('onload'));
  assert.ok(!safe.includes('onclick'));
  assert.ok(safe.includes('viewBox="0 0 800 480"'));
  assert.ok(safe.includes('Paso 1'));
});

test('buildAccessibleVisualDiagramSvg generates valid downloadable data URL', () => {
  const svg = buildAccessibleVisualDiagramSvg({
    title: 'Plan de estudio en 3 pasos',
    summary: 'Divide tu tarea en bloques cortos de 15 minutos.',
    steps: [
      { numero: 1, accion: 'Subraya la idea principal' },
      { numero: 2, accion: 'Haz un esquema con 3 cajas' }
    ]
  });
  assert.ok(svg.includes('<svg'));
  assert.ok(svg.includes('Plan de estudio en 3 pasos'));
  assert.ok(svg.includes('Subraya la idea principal'));
  const dataUrl = svgToDataUrl(svg);
  assert.ok(dataUrl.startsWith('data:image/svg+xml;charset=utf-8,'));
});
