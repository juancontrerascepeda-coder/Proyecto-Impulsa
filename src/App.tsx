/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import type {
  AccessibilitySettings,
  CategoryKey,
  ChatMessageItem,
  CustomPedagogicalResource,
  EducationalResource,
  GeneratedStudyStrategy,
  HistoryItem,
  ModalityKey,
  PedagogicalNeed,
  PrototypeConfig,
  SavedStrategy
} from './types/impulsa.ts';
import { INITIAL_REPOSITORIO } from './data/knowledgeBase.ts';
import { buildFallbackStrategyFromChat } from './lib/aiPromptBuilder.ts';
import {
  APP_TIMEOUTS,
  dispatchGenerateStrategyFromChat,
  fetchPrototypeConfig,
  fetchWithTimeout,
  saveAdminPrototypeConfig
} from './application/applicationLogic.ts';
import {
  DEFAULT_A11Y_SETTINGS,
  DEFAULT_PROTOTYPE_CONFIG,
  executeControlledDataDeletion,
  loadA11ySettings,
  loadCustomPedagogy,
  loadHistoryItems,
  loadPrototypeConfig,
  loadSavedStrategies,
  persistLocalUserState,
  savePrototypeConfig
} from './services/dataGovernanceService.ts';
import { buildFirestoreResourcePayload } from './utils/pedagogicalMatcher.ts';
import {
  auth,
  collection,
  db,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  googleAuthProvider,
  handleFirestoreError,
  OperationType,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where
} from './lib/firebase.ts';
import { AppTab, Navbar } from './components/Navbar.tsx';
import { HomeView, HomeWorkspaceMode } from './components/HomeView.tsx';
import { ResourcesView } from './components/ResourcesView.tsx';
import { StrategiesView } from './components/StrategiesView.tsx';
import { HelpView } from './components/HelpView.tsx';
import { Footer } from './components/Footer.tsx';
import { LegalNoticeModal } from './components/LegalNoticeModal.tsx';

const ADMIN_EMAIL = 'juancontrerascepeda@gmail.com';

function sanitizeFirestoreId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

export default function App() {
  // Navegación principal
  const [currentTab, setCurrentTab] = useState<AppTab>('inicio');
  const [homeMode, setHomeMode] = useState<HomeWorkspaceMode>('chat');

  // Autenticación Firebase y Rol Administrador
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const isAdmin = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      firebaseUser.email?.toLowerCase() === ADMIN_EMAIL
  );

  // Ajustes de accesibilidad WCAG 2.2 (fuente especializada y alto contraste opcionales) y Modal Legal
  const [a11yOpen, setA11yOpen] = useState(false);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [globalLiveNotice, setGlobalLiveNotice] = useState('');
  const [a11ySettings, setA11ySettings] = useState<AccessibilitySettings>(() => loadA11ySettings());

  // Estado del Asistente y Configuración del Prototipo
  const [externalHomePrompt, setExternalHomePrompt] = useState<string | null>(null);
  const [prototypeConfig, setPrototypeConfig] = useState<PrototypeConfig>(() => loadPrototypeConfig());

  // Repositorio Educativo (visible EXCLUSIVAMENTE para cuenta administrativa verificada)
  const [cloudResources, setCloudResources] = useState<EducationalResource[]>([]);
  const cloudResourceIds = new Set(cloudResources.map((r) => r.id));
  const resources: EducationalResource[] = isAdmin
    ? [
        ...cloudResources,
        ...INITIAL_REPOSITORIO.filter((item) => !cloudResourceIds.has(item.id))
      ]
    : [];

  // Estado compartido de conversación para generar Pautas de estudio desde el chat
  const [activeChatMessages, setActiveChatMessages] = useState<ChatMessageItem[]>([]);
  const [isGeneratingChatStrategy, setIsGeneratingChatStrategy] = useState(false);
  const [chatStrategyNotice, setChatStrategyNotice] = useState<string | null>(null);

  // Recursos Pedagógicos Personalizados para la IA (Cloud SQL cuando autenticado, local como respaldo)
  const [customResources, setCustomResources] = useState<CustomPedagogicalResource[]>(() =>
    loadCustomPedagogy()
  );

  // Historial de Consultas
  const [history, setHistory] = useState<HistoryItem[]>(() => loadHistoryItems());

  // Estrategias Guardadas
  const [savedStrategies, setSavedStrategies] = useState<SavedStrategy[]>(() =>
    loadSavedStrategies()
  );

  const getIdToken = useCallback(async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    return await auth.currentUser.getIdToken();
  }, []);

  const syncUserProfileToCloud = useCallback(
    async (user: User, settings: AccessibilitySettings) => {
      if (!user.email) return;
      const profilePath = `users/${user.uid}/private/profile`;
      try {
        await setDoc(
          doc(db, 'users', user.uid, 'private', 'profile'),
          {
            uid: user.uid,
            email: user.email,
            displayName: user.displayName || user.email.split('@')[0],
            fontSize: settings.fontSize,
            highContrast: settings.highContrast,
            dyslexiaFont: settings.dyslexiaFont,
            reduceMotion: settings.reduceMotion,
            defaultModality: settings.defaultModality,
            pedagogicalNeed: settings.pedagogicalNeed || 'lectura_facil',
            updatedAt: serverTimestamp()
          },
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, profilePath);
      }

      try {
        const token = await user.getIdToken();
        await fetchWithTimeout(
          '/api/user/profile',
          {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ accessibilityProfile: settings.pedagogicalNeed || 'lectura_facil' })
          },
          APP_TIMEOUTS.apiMs
        );
      } catch {}
    },
    []
  );

  // Cargar recursos educativos desde Firestore SOLO si es cuenta administrativa verificada
  const loadAdminResourcesFromFirestore = useCallback(async (adminUid: string) => {
    const colPath = 'educationalResources';
    try {
      const q = query(collection(db, colPath), where('createdByUid', '==', adminUid));
      const snap = await getDocs(q);
      const loaded: EducationalResource[] = snap.docs.map((d) => {
        const val = d.data();
        return {
          id: String(val.id || d.id),
          categoria: (val.categoria as CategoryKey) || 'tarea',
          modalidad: (val.modalidad as ModalityKey) || 'texto',
          contentType: val.contentType || 'general',
          icono: String(val.icono || '📄'),
          titulo: String(val.titulo || ''),
          fuente: String(val.fuente || 'Administración Impulsa'),
          descripcion: String(val.descripcion || ''),
          ideaPrincipal: typeof val.ideaPrincipal === 'string' ? val.ideaPrincipal : undefined,
          validadorDocente: typeof val.validadorDocente === 'string' ? val.validadorDocente : undefined,
          lmsCompatibility: Array.isArray(val.lmsCompatibility) ? val.lmsCompatibility : undefined,
          tutorialSteps: Array.isArray(val.tutorialSteps) ? val.tutorialSteps : undefined,
          comparativeTable: val.comparativeTable || undefined,
          imageAsset: val.imageAsset || undefined,
          psychosocialGuide: val.psychosocialGuide || undefined,
          isPublished: Boolean(val.isPublished),
          isCloudAdminManaged: true,
          createdByEmail: typeof val.createdByEmail === 'string' ? val.createdByEmail : undefined
        };
      });
      setCloudResources(loaded);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
  }, []);

  useEffect(() => {
    if (isAdmin && firebaseUser) {
      loadAdminResourcesFromFirestore(firebaseUser.uid).catch(() => {});
    } else {
      setCloudResources([]);
      if (currentTab === 'recursos') {
        setCurrentTab('inicio');
      }
    }
  }, [isAdmin, firebaseUser, currentTab, loadAdminResourcesFromFirestore]);

  // Escuchar sesión Firebase Auth y cargar datos en Firestore + Cloud SQL
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) return;

      // 0. Si es cuenta de Administrador verificada, registrar documento en /admins/{uid}
      if (user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL) {
        const adminPath = `admins/${user.uid}`;
        try {
          const adminRef = doc(db, 'admins', user.uid);
          const adminSnap = await getDoc(adminRef);
          if (!adminSnap.exists()) {
            await setDoc(adminRef, {
              uid: user.uid,
              email: user.email,
              role: 'admin',
              createdAt: serverTimestamp()
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, adminPath);
        }
      }

      // 1. Cargar o crear perfil privado en Firestore
      const profileRef = doc(db, 'users', user.uid, 'private', 'profile');
      try {
        const snap = await getDoc(profileRef);
        if (snap.exists()) {
          const data = snap.data() as Partial<AccessibilitySettings>;
          setA11ySettings((prev) => ({
            ...prev,
            fontSize: data.fontSize || prev.fontSize,
            highContrast: typeof data.highContrast === 'boolean' ? data.highContrast : prev.highContrast,
            dyslexiaFont: typeof data.dyslexiaFont === 'boolean' ? data.dyslexiaFont : prev.dyslexiaFont,
            reduceMotion: typeof data.reduceMotion === 'boolean' ? data.reduceMotion : prev.reduceMotion,
            defaultModality: data.defaultModality || prev.defaultModality,
            pedagogicalNeed: data.pedagogicalNeed || prev.pedagogicalNeed
          }));
        } else {
          await syncUserProfileToCloud(user, a11ySettings);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${user.uid}/private/profile`);
      }

      // 2. Cargar estrategias guardadas desde Firestore
      const stratColRef = collection(db, 'users', user.uid, 'savedStrategies');
      try {
        const snap = await getDocs(stratColRef);
        if (!snap.empty) {
          const remoteStrategies: SavedStrategy[] = snap.docs.map((d) => {
            const val = d.data();
            return {
              id: d.id,
              titulo: String(val.titulo || ''),
              descripcion: String(val.descripcion || ''),
              formato: String(val.formato || 'DUA'),
              categoria: (val.categoria as CategoryKey) || 'tarea',
              fechaGuardado: 'Sincronizado en la nube',
              pasosClave: Array.isArray(val.pasosClave)
                ? val.pasosClave.map((p: unknown) => String(p))
                : undefined
            };
          });
          setSavedStrategies(remoteStrategies);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, `users/${user.uid}/savedStrategies`);
      }

      // 3. Cargar recursos pedagógicos personalizados desde Cloud SQL
      try {
        const token = await user.getIdToken();
        const res = await fetchWithTimeout(
          '/api/pedagogy/resources',
          { headers: { Authorization: `Bearer ${token}` } },
          APP_TIMEOUTS.apiMs
        );
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.resources)) {
            setCustomResources(data.resources);
          }
        }
      } catch {}
    });

    return () => unsubscribe();
  }, [syncUserProfileToCloud]);

  // Persistir estado local mediante servicio de gestión de datos
  useEffect(() => {
    persistLocalUserState({
      a11ySettings,
      history,
      savedStrategies,
      customResources
    });
  }, [a11ySettings, history, savedStrategies, customResources]);

  // Aplicar clases de accesibilidad en DOM
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;

    html.classList.remove('font-size-normal', 'font-size-large', 'font-size-xlarge');
    html.classList.add(`font-size-${a11ySettings.fontSize}`);

    body.classList.toggle('high-contrast', a11ySettings.highContrast);
    body.classList.toggle('dyslexia-font', a11ySettings.dyslexiaFont);
    body.classList.toggle('reduce-motion', a11ySettings.reduceMotion);
  }, [a11ySettings]);

  // Sincronizar configuración pública y canales verificados del prototipo desde el backend
  useEffect(() => {
    fetchPrototypeConfig(DEFAULT_PROTOTYPE_CONFIG)
      .then((cfg) => {
        setPrototypeConfig(cfg);
        savePrototypeConfig(cfg);
      })
      .catch(() => {});
  }, []);

  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      console.error('Error al iniciar sesión con Google:', err);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Error al cerrar sesión:', err);
    }
  };

  const handleUpdateA11y = (newSettings: Partial<AccessibilitySettings>) => {
    setA11ySettings((prev) => {
      const updated = { ...prev, ...newSettings };
      if (firebaseUser) {
        syncUserProfileToCloud(firebaseUser, updated).catch(() => {});
      }
      return updated;
    });
  };

  // CRUD de Recursos Pedagógicos Personalizados (Cloud SQL + respaldo local)
  const handleCreateCustomResource = async (payload: {
    titulo: string;
    categoria: CategoryKey;
    modalidad: ModalityKey;
    nivelLecturaFacil: 'basico' | 'estandar' | 'detallado';
    contenido: string;
    fuente: string;
  }) => {
    if (firebaseUser) {
      const token = await firebaseUser.getIdToken();
      const res = await fetchWithTimeout(
        '/api/pedagogy/resources',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        },
        APP_TIMEOUTS.apiMs
      );
      if (!res.ok) throw new Error('Error al crear recurso');
      const data = await res.json();
      setCustomResources((prev) => [data.resource, ...prev]);
    } else {
      const localItem: CustomPedagogicalResource = {
        id: Date.now(),
        titulo: payload.titulo,
        categoria: payload.categoria,
        modalidad: payload.modalidad,
        nivelLecturaFacil: payload.nivelLecturaFacil,
        contenido: payload.contenido,
        fuente: payload.fuente,
        isActiveInAi: true,
        createdAt: new Date().toISOString()
      };
      setCustomResources((prev) => [localItem, ...prev]);
    }
  };

  const handleToggleCustomResource = async (id: number, nextActive: boolean) => {
    setCustomResources((prev) =>
      prev.map((r) => (r.id === id ? { ...r, isActiveInAi: nextActive } : r))
    );
    if (firebaseUser) {
      try {
        const token = await firebaseUser.getIdToken();
        await fetchWithTimeout(
          `/api/pedagogy/resources/${id}`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ isActiveInAi: nextActive })
          },
          APP_TIMEOUTS.apiMs
        );
      } catch {}
    }
  };

  const handleDeleteCustomResource = async (id: number) => {
    setCustomResources((prev) => prev.filter((r) => r.id !== id));
    if (firebaseUser) {
      try {
        const token = await firebaseUser.getIdToken();
        await fetchWithTimeout(
          `/api/pedagogy/resources/${id}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` }
          },
          APP_TIMEOUTS.apiMs
        );
      } catch {}
    }
  };

  const handleDeleteAllUserDataControlled = useCallback(async (): Promise<string> => {
    const idToken = firebaseUser ? await firebaseUser.getIdToken() : null;
    const report = await executeControlledDataDeletion({
      idToken,
      deleteFirestoreOwnerData: async () => {
        if (!firebaseUser) return 0;
        let deletedCount = 0;

        try {
          await deleteDoc(doc(db, 'users', firebaseUser.uid, 'private', 'profile'));
          deletedCount += 1;
        } catch {}

        try {
          const stratSnap = await getDocs(collection(db, 'users', firebaseUser.uid, 'savedStrategies'));
          for (const itemDoc of stratSnap.docs) {
            await deleteDoc(itemDoc.ref);
            deletedCount += 1;
          }
        } catch {}

        try {
          const fbQuery = query(
            collection(db, 'feedback'),
            where('authorUid', '==', firebaseUser.uid)
          );
          const fbSnap = await getDocs(fbQuery);
          for (const fbDoc of fbSnap.docs) {
            await deleteDoc(fbDoc.ref);
            deletedCount += 1;
          }
        } catch {}

        return deletedCount;
      }
    });

    setHistory([]);
    setSavedStrategies([]);
    setCustomResources([]);
    setActiveChatMessages([]);
    setChatStrategyNotice(null);
    setA11ySettings({ ...DEFAULT_A11Y_SETTINGS });
    setGlobalLiveNotice(report.summaryMessage);
    return report.summaryMessage;
  }, [firebaseUser]);

  const persistStrategyToFirestore = async (strat: SavedStrategy) => {
    if (!firebaseUser) return;
    const sid = sanitizeFirestoreId(strat.id);
    const path = `users/${firebaseUser.uid}/savedStrategies/${sid}`;
    try {
      const payload: Record<string, unknown> = {
        userId: firebaseUser.uid,
        titulo: strat.titulo.slice(0, 200),
        descripcion: strat.descripcion.slice(0, 1000),
        formato: strat.formato.slice(0, 120),
        categoria: strat.categoria,
        createdAt: serverTimestamp()
      };
      if (Array.isArray(strat.pasosClave) && strat.pasosClave.length > 0) {
        payload.pasosClave = strat.pasosClave.slice(0, 8).map((p) => String(p).slice(0, 300));
      }
      await setDoc(doc(db, 'users', firebaseUser.uid, 'savedStrategies', sid), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const removeStrategyFromFirestore = async (id: string) => {
    if (!firebaseUser) return;
    const sid = sanitizeFirestoreId(id);
    const path = `users/${firebaseUser.uid}/savedStrategies/${sid}`;
    try {
      await deleteDoc(doc(db, 'users', firebaseUser.uid, 'savedStrategies', sid));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleSaveGeneratedStudyGuideline = useCallback(
    (generated: GeneratedStudyStrategy) => {
      const todayLabel = new Date().toLocaleDateString('es-CO', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
      const newStrategy: SavedStrategy = {
        id: `strat-${Date.now()}`,
        titulo: generated.titulo,
        descripcion: generated.descripcion,
        formato: generated.formato,
        categoria: generated.categoria,
        fechaGuardado: todayLabel,
        pasosClave: generated.pasosClave
      };
      setSavedStrategies((prev) => [newStrategy, ...prev]);
      persistStrategyToFirestore(newStrategy).catch(() => {});
      setChatStrategyNotice(`Pauta creada y guardada: «${generated.titulo}»`);
    },
    [firebaseUser]
  );

  const handleGenerateStrategyFromActiveChat = async () => {
    if (activeChatMessages.length === 0 || isGeneratingChatStrategy) return;
    setIsGeneratingChatStrategy(true);
    setChatStrategyNotice(null);

    try {
      const activeCustom = customResources
        .filter((r) => r.isActiveInAi)
        .map((r) => ({
          titulo: r.titulo,
          categoria: r.categoria,
          nivelLecturaFacil: r.nivelLecturaFacil,
          contenido: r.contenido
        }));

      const data = await dispatchGenerateStrategyFromChat({
        messages: activeChatMessages.map((m) => ({
          role: m.role,
          content: m.content,
          attachments: m.attachments
        })),
        pedagogicalNeed: a11ySettings.pedagogicalNeed,
        customResources: activeCustom
      });

      if (data.strategy) {
        handleSaveGeneratedStudyGuideline(data.strategy);
        setGlobalLiveNotice(`Pauta creada y guardada: ${data.strategy.titulo}`);
        return;
      }

      const fallback = buildFallbackStrategyFromChat(
        activeChatMessages.map((m) => ({ role: m.role, content: m.content })),
        a11ySettings.pedagogicalNeed
      );
      handleSaveGeneratedStudyGuideline(fallback);
      setGlobalLiveNotice(`Pauta creada y guardada: ${fallback.titulo}`);
    } catch {
      const fallback = buildFallbackStrategyFromChat(
        activeChatMessages.map((m) => ({ role: m.role, content: m.content })),
        a11ySettings.pedagogicalNeed
      );
      handleSaveGeneratedStudyGuideline(fallback);
      setGlobalLiveNotice(`Pauta creada y guardada: ${fallback.titulo}`);
    } finally {
      setIsGeneratingChatStrategy(false);
    }
  };

  const handleRecordHistory = useCallback((queryText: string, need: PedagogicalNeed) => {
    const clean = queryText.trim();
    if (!clean) return;
    const needLabelMap: Record<PedagogicalNeed, string> = {
      lectura_facil: 'Lectura Fácil',
      tdah_estructura: 'Paso a paso',
      apoyo_visual: 'Con ejemplos visuales',
      auditivo_subtitulos: 'Explicado para escuchar con calma'
    };
    const lower = clean.toLowerCase();
    const categoria: CategoryKey = lower.includes('tiempo') || lower.includes('horario')
      ? 'tiempo'
      : lower.includes('instruc') || lower.includes('entiend')
      ? 'instruccion'
      : lower.includes('tarea') || lower.includes('divid')
      ? 'tarea'
      : 'autonomo';
    const newItem: HistoryItem = {
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      pregunta: clean.slice(0, 180),
      fecha: new Date().toLocaleDateString('es-CO', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }),
      modo: needLabelMap[need] || 'Lectura Fácil',
      categoria,
      detailLevel: 'normal',
      modality: 'texto'
    };
    setHistory((prev) => [newItem, ...prev.filter((item) => item.pregunta !== newItem.pregunta)].slice(0, 25));
  }, []);

  const handleRemoveHistoryItem = useCallback((id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    setGlobalLiveNotice('Consulta reciente eliminada.');
  }, []);

  const handleSavePrototypeConfig = useCallback(
    async (nextConfig: PrototypeConfig) => {
      if (!isAdmin || !firebaseUser) {
        throw new Error('Solo la cuenta de administrador verificada puede actualizar configuraciones.');
      }
      const token = await firebaseUser.getIdToken();
      const updated = await saveAdminPrototypeConfig(nextConfig, token);
      setPrototypeConfig(updated);
      savePrototypeConfig(updated);
      setGlobalLiveNotice('Configuración del prototipo y canales verificados actualizados.');
    },
    [isAdmin, firebaseUser]
  );

  // Guardar recurso desde el repositorio (solo admin)
  const handleSaveResource = (res: EducationalResource) => {
    const exists = savedStrategies.find((s) => s.id === res.id || s.titulo === res.titulo);
    if (exists) {
      setSavedStrategies((prev) => prev.filter((s) => s.id !== res.id && s.titulo !== res.titulo));
      removeStrategyFromFirestore(exists.id).catch(() => {});
    } else {
      const newStrategy: SavedStrategy = {
        id: res.id,
        titulo: res.titulo,
        descripcion: res.descripcion,
        formato: res.fuente,
        categoria: res.categoria,
        fechaGuardado: '9 de noviembre de 2026'
      };
      setSavedStrategies((prev) => [newStrategy, ...prev]);
      persistStrategyToFirestore(newStrategy).catch(() => {});
    }
  };

  const handleRateFeedback = async (
    rating: 'muy_clara' | 'confusa' | 'mas_apoyo',
    categoria: CategoryKey
  ) => {
    if (!firebaseUser) return;
    const fbId = `fb-${Date.now()}`;
    const path = `feedback/${fbId}`;
    try {
      await setDoc(doc(db, 'feedback', fbId), {
        authorUid: firebaseUser.uid,
        rating,
        categoria,
        createdAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleOpenResource = (res: EducationalResource) => {
    setCurrentTab('inicio');
    setHomeMode('chat');
    setExternalHomePrompt(`Explícame paso a paso el recurso "${res.titulo}": ${res.descripcion}`);
  };

  const handleReopenQuery = (item: HistoryItem) => {
    setCurrentTab('inicio');
    setHomeMode('chat');
    setExternalHomePrompt(item.pregunta);
  };

  const handleSaveAdminResource = async (res: EducationalResource) => {
    if (!isAdmin || !firebaseUser) {
      throw new Error('Solo la cuenta de administrador verificada puede añadir o modificar recursos.');
    }
    const safeId = sanitizeFirestoreId(res.id);
    const docPath = `educationalResources/${safeId}`;
    const docRef = doc(db, 'educationalResources', safeId);
    const payload = buildFirestoreResourcePayload(
      { ...res, id: safeId },
      firebaseUser.uid,
      firebaseUser.email || ADMIN_EMAIL
    );
    const existsInCloud = cloudResources.some((item) => item.id === safeId);

    try {
      if (existsInCloud) {
        const updatePayload: Record<string, unknown> = { ...payload };
        delete updatePayload.id;
        delete updatePayload.createdByUid;
        delete updatePayload.createdByEmail;
        updatePayload.updatedAt = serverTimestamp();
        await updateDoc(docRef, updatePayload);
      } else {
        await setDoc(docRef, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      const savedItem: EducationalResource = {
        ...res,
        id: safeId,
        isPublished: true,
        isCloudAdminManaged: true,
        createdByEmail: firebaseUser.email || ADMIN_EMAIL
      };
      setCloudResources((prev) => {
        const without = prev.filter((item) => item.id !== safeId);
        return [savedItem, ...without];
      });
    } catch (err) {
      handleFirestoreError(err, existsInCloud ? OperationType.UPDATE : OperationType.CREATE, docPath);
    }
  };

  const handleDeleteAdminResource = async (resourceId: string) => {
    if (!isAdmin || !firebaseUser) {
      throw new Error('Solo la cuenta de administrador verificada puede eliminar recursos.');
    }
    const safeId = sanitizeFirestoreId(resourceId);
    const docPath = `educationalResources/${safeId}`;
    try {
      await deleteDoc(doc(db, 'educationalResources', safeId));
      setCloudResources((prev) => prev.filter((item) => item.id !== safeId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  const handleOpenHomeMode = (mode: HomeWorkspaceMode = 'chat') => {
    setHomeMode(mode);
    setCurrentTab('inicio');
    window.scrollTo({ top: 0, behavior: a11ySettings.reduceMotion ? 'auto' : 'smooth' });
  };

  const savedResourceIds = new Set(savedStrategies.map((s) => s.id));

  const handleSelectTabSafe = (tab: AppTab) => {
    if (tab === 'recursos' && !isAdmin) {
      setCurrentTab('inicio');
      return;
    }
    setCurrentTab(tab);
    window.scrollTo({ top: 0, behavior: a11ySettings.reduceMotion ? 'auto' : 'smooth' });
  };

  return (
    <div className="bg-[#fcfcf9] text-slate-900 antialiased min-h-screen flex flex-col transition-all duration-150">
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {globalLiveNotice}
      </div>

      <Navbar
        currentTab={currentTab}
        onSelectTab={handleSelectTabSafe}
        repoCount={resources.length}
        savedCount={savedStrategies.length}
        isAdmin={isAdmin}
        a11yOpen={a11yOpen}
        onToggleA11y={() => setA11yOpen((prev) => !prev)}
        a11ySettings={a11ySettings}
        onUpdateA11y={handleUpdateA11y}
        userEmail={firebaseUser?.email}
        userDisplayName={firebaseUser?.displayName}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        authBusy={authBusy}
      />

      <main className="flex-1" id="main-content" tabIndex={-1}>
        {currentTab === 'inicio' && (
          <HomeView
            activeMode={homeMode}
            onChangeMode={setHomeMode}
            externalPrompt={externalHomePrompt}
            onConsumedExternalPrompt={() => setExternalHomePrompt(null)}
            pedagogicalNeed={a11ySettings.pedagogicalNeed}
            onChangePedagogicalNeed={(need: PedagogicalNeed) =>
              handleUpdateA11y({ pedagogicalNeed: need })
            }
            customResources={customResources}
            onCreateResource={handleCreateCustomResource}
            onToggleResourceActive={handleToggleCustomResource}
            onDeleteResource={handleDeleteCustomResource}
            isSignedIn={Boolean(firebaseUser)}
            getIdToken={getIdToken}
            onRequestSignIn={handleSignIn}
            onOpenLegalNotice={() => setLegalModalOpen(true)}
            onChatMessagesChange={setActiveChatMessages}
            onSaveStudyGuideline={handleSaveGeneratedStudyGuideline}
            onSwitchToStrategiesTab={() => handleSelectTabSafe('estrategias')}
            onRecordHistory={handleRecordHistory}
            onRateFeedback={handleRateFeedback}
            institutionalChannels={prototypeConfig.institutionalChannels}
            latencyThresholdMs={prototypeConfig.latencyThresholdMs}
          />
        )}

        {currentTab === 'recursos' && isAdmin && (
          <ResourcesView
            resources={resources}
            isAdmin={isAdmin}
            isSignedIn={Boolean(firebaseUser)}
            onRequestSignIn={handleSignIn}
            onSaveAdminResource={handleSaveAdminResource}
            onDeleteAdminResource={handleDeleteAdminResource}
            onOpenInAssistant={handleOpenResource}
            onSaveResource={handleSaveResource}
            savedResourceIds={savedResourceIds}
            onOpenPedagogyPersonalizer={() => handleOpenHomeMode('pedagogia')}
            prototypeConfig={prototypeConfig}
            onSavePrototypeConfig={handleSavePrototypeConfig}
          />
        )}

        {currentTab === 'estrategias' && (
          <StrategiesView
            history={history}
            savedStrategies={savedStrategies}
            onReopenQuery={handleReopenQuery}
            onRemoveHistoryItem={handleRemoveHistoryItem}
            onRemoveSavedStrategy={(id) => {
              setSavedStrategies((prev) => prev.filter((s) => s.id !== id));
              removeStrategyFromFirestore(id).catch(() => {});
            }}
            onSwitchToResourcesTab={() => handleSelectTabSafe('recursos')}
            onSwitchToChat={() => handleOpenHomeMode('chat')}
            isAdmin={isAdmin}
            hasActiveChat={activeChatMessages.length > 0}
            isGeneratingFromChat={isGeneratingChatStrategy}
            onGenerateStrategyFromChat={handleGenerateStrategyFromActiveChat}
            chatStrategyNotice={chatStrategyNotice}
            onDeleteAllUserData={handleDeleteAllUserDataControlled}
          />
        )}

        {currentTab === 'ayuda' && (
          <HelpView
            onSwitchToHome={() => handleSelectTabSafe('inicio')}
            onOpenLegalNotice={() => setLegalModalOpen(true)}
            institutionalChannels={prototypeConfig.institutionalChannels}
            latencyThresholdMs={prototypeConfig.latencyThresholdMs}
          />
        )}
      </main>

      <Footer
        onSelectTab={handleSelectTabSafe}
        onOpenLegalNotice={() => setLegalModalOpen(true)}
        isAdmin={isAdmin}
      />

      <LegalNoticeModal
        isOpen={legalModalOpen}
        onClose={() => setLegalModalOpen(false)}
        onDeleteAllUserData={handleDeleteAllUserDataControlled}
      />
    </div>
  );
}
