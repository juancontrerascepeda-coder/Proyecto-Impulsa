import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARASAAC_PEDAGOGICAL_REPOSITORY,
  formatArasaacContextForPrompt,
  selectRelevantArasaacEntries
} from './arasaacRepository.ts';

test('ARASAAC repository covers all four pedagogical categories cleanly without clinical terms', () => {
  const categories = new Set(ARASAAC_PEDAGOGICAL_REPOSITORY.map((e) => e.categoria));
  assert.deepEqual([...categories].sort(), ['autonomo', 'instruccion', 'tarea', 'tiempo']);

  const serialized = JSON.stringify(ARASAAC_PEDAGOGICAL_REPOSITORY).toLowerCase();
  assert.ok(!serialized.includes('tdah'));
  assert.ok(!serialized.includes('dislexia'));
});

test('selectRelevantArasaacEntries ranks matching category/keywords and formats backend prompt context', () => {
  const entries = selectRelevantArasaacEntries(
    'Necesito organizar mi horario con reloj y pausas',
    'tdah_estructura',
    'tiempo',
    3
  );
  assert.equal(entries.length, 3);
  assert.equal(entries[0].categoria, 'tiempo');

  const promptBlock = formatArasaacContextForPrompt(entries);
  assert.ok(promptBlock.includes('ARASAAC'));
  assert.ok(promptBlock.includes('INYECTADO DESDE EL SERVIDOR'));
});
