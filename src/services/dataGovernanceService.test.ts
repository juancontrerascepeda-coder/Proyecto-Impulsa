import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearAllLocalUserData,
  DEFAULT_A11Y_SETTINGS,
  DEFAULT_PROTOTYPE_CONFIG,
  executeControlledDataDeletion,
  IMPULSA_STORAGE_KEYS,
  loadA11ySettings,
  loadExperienceFeedbacks,
  loadPrototypeConfig,
  loadResponseLatencies,
  persistLocalUserState,
  recordResponseLatency,
  saveExperienceFeedback,
  savePrototypeConfig,
  type StorageLike
} from './dataGovernanceService.ts';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, val) => {
      map.set(key, val);
    },
    removeItem: (key) => {
      map.delete(key);
    }
  };
}

test('loadA11ySettings defaults optional highContrast and dyslexiaFont to false', () => {
  const storage = createMemoryStorage();
  const initial = loadA11ySettings(storage);
  assert.equal(initial.highContrast, false);
  assert.equal(initial.dyslexiaFont, false);
  assert.equal(initial.fontSize, 'normal');
});

test('clearAllLocalUserData removes all Impulsa storage keys', () => {
  const storage = createMemoryStorage();
  persistLocalUserState(
    {
      a11ySettings: { ...DEFAULT_A11Y_SETTINGS, highContrast: true },
      history: [],
      savedStrategies: [],
      customResources: []
    },
    storage
  );
  assert.ok(storage.getItem(IMPULSA_STORAGE_KEYS.a11y));

  clearAllLocalUserData(storage);
  assert.equal(storage.getItem(IMPULSA_STORAGE_KEYS.a11y), null);
  assert.equal(storage.getItem(IMPULSA_STORAGE_KEYS.history), null);
  assert.equal(storage.getItem(IMPULSA_STORAGE_KEYS.savedStrategies), null);
  assert.equal(storage.getItem(IMPULSA_STORAGE_KEYS.customPedagogy), null);
});

test('executeControlledDataDeletion deletes Cloud SQL, Firestore owner docs, and local storage', async () => {
  const storage = createMemoryStorage();
  storage.setItem(IMPULSA_STORAGE_KEYS.history, JSON.stringify([{ id: '1' }]));

  let calledDeleteApi = false;
  const mockFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    assert.equal(String(input), '/api/user/data');
    assert.equal(init?.method, 'DELETE');
    calledDeleteApi = true;
    return new Response(JSON.stringify({ ok: true, deletedFromCloudSql: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  };

  const report = await executeControlledDataDeletion({
    idToken: 'fake-token',
    deleteFirestoreOwnerData: async () => 3,
    storage,
    fetchFn: mockFetch
  });

  assert.equal(calledDeleteApi, true);
  assert.equal(report.cloudSqlDeleted, true);
  assert.equal(report.firestoreDeletedCount, 3);
  assert.equal(storage.getItem(IMPULSA_STORAGE_KEYS.history), null);
  assert.ok(report.summaryMessage.includes('Ley 1581 de 2012'));
});

test('prototype config, response latency telemetry, and experience feedback persist and clear under Ley 1581', () => {
  const storage = createMemoryStorage();

  const initialCfg = loadPrototypeConfig(storage);
  assert.equal(initialCfg.latencyThresholdMs, DEFAULT_PROTOTYPE_CONFIG.latencyThresholdMs);
  assert.ok(initialCfg.institutionalChannels.length >= 2);

  savePrototypeConfig(
    {
      ...initialCfg,
      latencyThresholdMs: 6500
    },
    storage
  );
  assert.equal(loadPrototypeConfig(storage).latencyThresholdMs, 6500);

  recordResponseLatency({ endpoint: '/api/chat/message', latencyMs: 1250, withinThreshold: true }, storage);
  const latencies = loadResponseLatencies(storage);
  assert.equal(latencies.length, 1);
  assert.equal(latencies[0].withinThreshold, true);

  saveExperienceFeedback(
    {
      id: 'msg-1',
      messageId: 'msg-1',
      clarityRating: 'muy_clara',
      satisfactionRating: 'satisfecho',
      timestamp: '2026-11-16T10:00:00.000Z'
    },
    storage
  );
  const feedbacks = loadExperienceFeedbacks(storage);
  assert.equal(feedbacks.length, 1);
  assert.equal(feedbacks[0].clarityRating, 'muy_clara');

  clearAllLocalUserData(storage);
  assert.equal(loadResponseLatencies(storage).length, 0);
  assert.equal(loadExperienceFeedbacks(storage).length, 0);
  assert.equal(storage.getItem(IMPULSA_STORAGE_KEYS.prototypeConfig), null);
});

