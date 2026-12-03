import {
  APP_TIMEOUTS,
  fetchWithTimeout,
  type FetchLike
} from '../application/applicationLogic.ts';
import type {
  AccessibilitySettings,
  CustomPedagogicalResource,
  HistoryItem,
  InstitutionalChannel,
  PrototypeConfig,
  ResponseTelemetryItem,
  SavedStrategy
} from '../types/impulsa.ts';

export const IMPULSA_STORAGE_KEYS = {
  a11y: 'impulsa_a11y',
  history: 'impulsa_history',
  savedStrategies: 'impulsa_saved_strategies',
  customPedagogy: 'impulsa_custom_pedagogy',
  legacyCloudResources: 'impulsa_cloud_resources',
  prototypeConfig: 'impulsa_prototype_config',
  latencyTelemetry: 'impulsa_latency_telemetry',
  feedbackRecords: 'impulsa_feedback_records'
} as const;

export const DEFAULT_A11Y_SETTINGS: AccessibilitySettings = {
  fontSize: 'normal',
  highContrast: false,
  dyslexiaFont: false,
  reduceMotion: false,
  defaultModality: 'texto',
  pedagogicalNeed: 'lectura_facil'
};

export const DEFAULT_INSTITUTIONAL_CHANNELS: InstitutionalChannel[] = [
  {
    id: 'mineducacion',
    nombre: 'Ministerio de Educación Nacional · Atención al Ciudadano',
    url: 'https://www.mineducacion.gov.co/portal/atencion-al-ciudadano/',
    descripcion: 'Orientación educativa oficial, trámites académicos y normativa nacional.'
  },
  {
    id: 'sic-datos',
    nombre: 'Superintendencia de Industria y Comercio · Protección de Datos Personales (Ley 1581)',
    url: 'https://www.sic.gov.co/proteccion-de-datos-personales',
    descripcion: 'Canal oficial para consultas y derechos de Habeas Data en Colombia.'
  }
];

export const DEFAULT_PROTOTYPE_CONFIG: PrototypeConfig = {
  latencyThresholdMs: 5000,
  defaultPresentationProfile: 'lectura_facil',
  institutionalChannels: DEFAULT_INSTITUTIONAL_CHANNELS
};

export interface ExperienceFeedbackRecord {
  id: string;
  messageId?: string;
  clarityRating: 'muy_clara' | 'confusa' | 'mas_apoyo';
  satisfactionRating?: 'satisfecho' | 'mejorable';
  timestamp: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getBrowserStorage(custom?: StorageLike): StorageLike | null {
  if (custom) return custom;
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
    return globalThis.localStorage;
  }
  return null;
}

/**
 * Loads accessibility preferences keeping highContrast and specialized reading fonts
 * disabled (false) by default as optional user preferences.
 */
export function loadA11ySettings(storage?: StorageLike): AccessibilitySettings {
  const store = getBrowserStorage(storage);
  if (!store) return { ...DEFAULT_A11Y_SETTINGS };
  try {
    const raw = store.getItem(IMPULSA_STORAGE_KEYS.a11y);
    if (!raw) return { ...DEFAULT_A11Y_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AccessibilitySettings>;
    return {
      ...DEFAULT_A11Y_SETTINGS,
      ...parsed,
      highContrast: Boolean(parsed.highContrast),
      dyslexiaFont: Boolean(parsed.dyslexiaFont),
      reduceMotion: Boolean(parsed.reduceMotion)
    };
  } catch {
    return { ...DEFAULT_A11Y_SETTINGS };
  }
}

export function loadHistoryItems(storage?: StorageLike): HistoryItem[] {
  const store = getBrowserStorage(storage);
  if (store) {
    try {
      const raw = store.getItem(IMPULSA_STORAGE_KEYS.history);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
  }
  return [
    {
      id: 'hist-1',
      pregunta: 'Cómo dividir mi tarea de historia en pasos pequeños',
      fecha: '9 de noviembre de 2026',
      modo: 'Respuesta normal · Texto claro',
      categoria: 'tarea',
      detailLevel: 'normal',
      modality: 'texto'
    }
  ];
}

export function loadSavedStrategies(storage?: StorageLike): SavedStrategy[] {
  const store = getBrowserStorage(storage);
  if (store) {
    try {
      const raw = store.getItem(IMPULSA_STORAGE_KEYS.savedStrategies);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
  }
  return [
    {
      id: 'repo-1',
      titulo: 'Tablero visual Pomodoro adaptado (20 min trabajo / 5 min descanso)',
      descripcion:
        'Secuencia de pictogramas claros para organizar bloques cortos de concentración sin agotamiento mental.',
      formato: 'Repositorio ARASAAC / Apoyo DUA',
      categoria: 'tiempo',
      fechaGuardado: '9 de noviembre de 2026'
    }
  ];
}

export function loadCustomPedagogy(storage?: StorageLike): CustomPedagogicalResource[] {
  const store = getBrowserStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(IMPULSA_STORAGE_KEYS.customPedagogy);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function loadPrototypeConfig(storage?: StorageLike): PrototypeConfig {
  const store = getBrowserStorage(storage);
  if (!store) return { ...DEFAULT_PROTOTYPE_CONFIG };
  try {
    const raw = store.getItem(IMPULSA_STORAGE_KEYS.prototypeConfig);
    if (!raw) return { ...DEFAULT_PROTOTYPE_CONFIG };
    const parsed = JSON.parse(raw) as Partial<PrototypeConfig>;
    return {
      latencyThresholdMs:
        typeof parsed.latencyThresholdMs === 'number' && parsed.latencyThresholdMs >= 1000
          ? parsed.latencyThresholdMs
          : DEFAULT_PROTOTYPE_CONFIG.latencyThresholdMs,
      defaultPresentationProfile:
        parsed.defaultPresentationProfile || DEFAULT_PROTOTYPE_CONFIG.defaultPresentationProfile,
      institutionalChannels:
        Array.isArray(parsed.institutionalChannels) && parsed.institutionalChannels.length > 0
          ? parsed.institutionalChannels
          : DEFAULT_INSTITUTIONAL_CHANNELS
    };
  } catch {
    return { ...DEFAULT_PROTOTYPE_CONFIG };
  }
}

export function savePrototypeConfig(config: PrototypeConfig, storage?: StorageLike): void {
  const store = getBrowserStorage(storage);
  if (!store) return;
  try {
    store.setItem(IMPULSA_STORAGE_KEYS.prototypeConfig, JSON.stringify(config));
  } catch {}
}

export function loadResponseLatencies(storage?: StorageLike): ResponseTelemetryItem[] {
  const store = getBrowserStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(IMPULSA_STORAGE_KEYS.latencyTelemetry);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordResponseLatency(
  entry: Omit<ResponseTelemetryItem, 'timestamp'>,
  storage?: StorageLike
): ResponseTelemetryItem[] {
  const existing = loadResponseLatencies(storage);
  const next: ResponseTelemetryItem[] = [
    {
      ...entry,
      timestamp: new Date().toISOString()
    },
    ...existing
  ].slice(0, 20);
  const store = getBrowserStorage(storage);
  if (store) {
    try {
      store.setItem(IMPULSA_STORAGE_KEYS.latencyTelemetry, JSON.stringify(next));
    } catch {}
  }
  return next;
}

export function loadExperienceFeedbacks(storage?: StorageLike): ExperienceFeedbackRecord[] {
  const store = getBrowserStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(IMPULSA_STORAGE_KEYS.feedbackRecords);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveExperienceFeedback(
  record: ExperienceFeedbackRecord,
  storage?: StorageLike
): ExperienceFeedbackRecord[] {
  const existing = loadExperienceFeedbacks(storage).filter((r) => r.id !== record.id);
  const next = [record, ...existing].slice(0, 30);
  const store = getBrowserStorage(storage);
  if (store) {
    try {
      store.setItem(IMPULSA_STORAGE_KEYS.feedbackRecords, JSON.stringify(next));
    } catch {}
  }
  return next;
}

export function persistLocalUserState(
  state: {
    a11ySettings: AccessibilitySettings;
    history: HistoryItem[];
    savedStrategies: SavedStrategy[];
    customResources: CustomPedagogicalResource[];
  },
  storage?: StorageLike
): void {
  const store = getBrowserStorage(storage);
  if (!store) return;
  try {
    store.setItem(IMPULSA_STORAGE_KEYS.a11y, JSON.stringify(state.a11ySettings));
    store.setItem(IMPULSA_STORAGE_KEYS.history, JSON.stringify(state.history));
    store.setItem(IMPULSA_STORAGE_KEYS.savedStrategies, JSON.stringify(state.savedStrategies));
    store.setItem(IMPULSA_STORAGE_KEYS.customPedagogy, JSON.stringify(state.customResources));
    store.removeItem(IMPULSA_STORAGE_KEYS.legacyCloudResources);
  } catch {}
}

/**
 * Removes all locally persisted Impulsa data keys in the browser (Ley 1581 de 2012 local erasure).
 */
export function clearAllLocalUserData(storage?: StorageLike): string[] {
  const store = getBrowserStorage(storage);
  const removedKeys: string[] = [];
  if (!store) return removedKeys;

  for (const key of Object.values(IMPULSA_STORAGE_KEYS)) {
    try {
      store.removeItem(key);
      removedKeys.push(key);
    } catch {}
  }
  return removedKeys;
}

export interface ControlledDeletionReport {
  cloudSqlDeleted: boolean;
  firestoreDeletedCount: number;
  localClearedKeys: string[];
  summaryMessage: string;
}

/**
 * Executes controlled deletion of a user's personal data under Ley 1581 de 2012 (Colombia):
 * 1) Deletes Cloud SQL user row, chat sessions, messages, and custom pedagogical guidelines via DELETE /api/user/data.
 * 2) Runs caller-provided Firestore owner cleanup callback (profile, savedStrategies, feedback).
 * 3) Clears local browser storage keys.
 */
export async function executeControlledDataDeletion(options: {
  idToken?: string | null;
  deleteFirestoreOwnerData?: () => Promise<number>;
  storage?: StorageLike;
  fetchFn?: FetchLike;
}): Promise<ControlledDeletionReport> {
  let cloudSqlDeleted = false;
  let firestoreDeletedCount = 0;

  if (options.idToken) {
    const res = await fetchWithTimeout(
      '/api/user/data',
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${options.idToken}`
        }
      },
      APP_TIMEOUTS.deletionMs,
      'La solicitud de supresión de datos en el servidor superó el tiempo de espera. Intenta nuevamente.',
      options.fetchFn || fetch
    );

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(
        errData.error || 'No pudimos completar la supresión en el servidor. Intenta de nuevo.'
      );
    }
    const payload = (await res.json().catch(() => ({}))) as { deletedFromCloudSql?: boolean };
    cloudSqlDeleted = Boolean(payload.deletedFromCloudSql);
  }

  if (options.deleteFirestoreOwnerData) {
    firestoreDeletedCount = await options.deleteFirestoreOwnerData();
  }

  const localClearedKeys = clearAllLocalUserData(options.storage);

  const summaryMessage = options.idToken
    ? `Supresión controlada completada conforme a la Ley 1581 de 2012: se eliminaron ${firestoreDeletedCount} registros personales en la nube, tu historial del servidor y los datos locales de este navegador.`
    : 'Supresión controlada completada conforme a la Ley 1581 de 2012: se eliminaron tu historial, pautas y preferencias guardadas en este navegador.';

  return {
    cloudSqlDeleted,
    firestoreDeletedCount,
    localClearedKeys,
    summaryMessage
  };
}
