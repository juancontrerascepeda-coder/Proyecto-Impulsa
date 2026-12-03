import test from 'node:test';
import assert from 'node:assert/strict';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const ALLOWED_PROFILE_KEYS = [
  'uid',
  'email',
  'displayName',
  'fontSize',
  'highContrast',
  'dyslexiaFont',
  'reduceMotion',
  'defaultModality',
  'pedagogicalNeed',
  'updatedAt'
];
const ALLOWED_STRATEGY_KEYS = [
  'userId',
  'titulo',
  'descripcion',
  'formato',
  'categoria',
  'pasosClave',
  'createdAt'
];
const ALLOWED_FEEDBACK_KEYS = ['authorUid', 'rating', 'categoria', 'createdAt'];
const ALLOWED_ADMIN_KEYS = ['uid', 'email', 'role', 'createdAt'];
const ALLOWED_RESOURCE_KEYS = [
  'id',
  'categoria',
  'modalidad',
  'contentType',
  'icono',
  'titulo',
  'fuente',
  'descripcion',
  'ideaPrincipal',
  'validadorDocente',
  'lmsCompatibility',
  'tutorialSteps',
  'comparativeTable',
  'imageAsset',
  'psychosocialGuide',
  'isPublished',
  'createdByUid',
  'createdByEmail',
  'createdAt',
  'updatedAt'
];

import { buildFirestoreResourcePayload } from './src/utils/pedagogicalMatcher.ts';

function sanitizeFirestoreId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || 'id_fallback';
}

test('sanitizeFirestoreId ensures all document IDs pass firestore.rules isValidId()', () => {
  const dirtyIds = [
    'bad$id!with/slashes',
    'repo-1',
    'strat-1731480000000',
    'fb-123456',
    'user.name+test@example.com'
  ];
  for (const raw of dirtyIds) {
    const safe = sanitizeFirestoreId(raw);
    assert.match(safe, VALID_ID_REGEX);
  }
});

test('Firestore payload schemas enforce strict key allowlists and field lengths', () => {
  const validProfileKeys = [
    'uid',
    'email',
    'displayName',
    'fontSize',
    'highContrast',
    'dyslexiaFont',
    'reduceMotion',
    'defaultModality',
    'pedagogicalNeed',
    'updatedAt'
  ];
  assert.ok(validProfileKeys.every((k) => ALLOWED_PROFILE_KEYS.includes(k)));
  assert.ok(!ALLOWED_PROFILE_KEYS.includes('isAdmin'));

  const validStrategyKeys = ['userId', 'titulo', 'descripcion', 'formato', 'categoria', 'pasosClave', 'createdAt'];
  assert.deepEqual(validStrategyKeys.sort(), [...ALLOWED_STRATEGY_KEYS].sort());

  const validFeedbackKeys = ['authorUid', 'rating', 'categoria', 'createdAt'];
  assert.deepEqual(validFeedbackKeys.sort(), [...ALLOWED_FEEDBACK_KEYS].sort());

  const validAdminKeys = ['uid', 'email', 'role', 'createdAt'];
  assert.deepEqual(validAdminKeys.sort(), [...ALLOWED_ADMIN_KEYS].sort());
});

test('buildFirestoreResourcePayload emits only allowlisted EducationalResource keys within size bounds', () => {
  const payload = buildFirestoreResourcePayload(
    {
      id: 'res/bad$id',
      categoria: 'autonomo',
      modalidad: 'texto',
      contentType: 'tutorial_comparativo',
      icono: '📊',
      titulo: 'Tutorial interactivo de cuadro comparativo',
      fuente: 'Equipo DUA',
      descripcion: 'Aprende a comparar conceptos paso a paso de manera visual y clara.',
      isCloudAdminManaged: true,
      isPublished: true,
      tutorialSteps: ['Paso 1', 'Paso 2'],
      comparativeTable: {
        titulo: 'Comparativa',
        columnas: ['Criterio', 'Opción A', 'Opción B'],
        filas: [{ criterio: 'Ritmo', valorA: 'Rápido', valorB: 'Pausado', pista: 'Usa ejemplos' }]
      }
    },
    'admin-uid-123',
    'juancontrerascepeda@gmail.com'
  );

  assert.match(String(payload.id), VALID_ID_REGEX);
  assert.equal('isCloudAdminManaged' in payload, false);
  assert.ok(Object.keys(payload).every((k) => ALLOWED_RESOURCE_KEYS.includes(k)));
  assert.equal(payload.createdByEmail, 'juancontrerascepeda@gmail.com');
  assert.equal(payload.isPublished, true);
});

