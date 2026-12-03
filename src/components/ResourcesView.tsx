import React, { useState } from 'react';
import type {
  EducationalResource,
  InstitutionalChannel,
  ModalityKey,
  PedagogicalNeed,
  PrototypeConfig,
  ResourceContentType
} from '../types/impulsa.ts';
import {
  exportResourceToLmsJson,
  filterEducationalResources
} from '../utils/pedagogicalMatcher.ts';
import {
  buildSimplifiedResourcePdfData,
  downloadResourceAsSimplifiedPdf
} from '../utils/pdfExporter.ts';
import { ResourceInteractiveViewer } from './ResourceInteractiveViewer.tsx';
import { AdminResourceModal } from './AdminResourceModal.tsx';
import {
  Plus,
  Search,
  Download,
  Check,
  X,
  FileText,
  Eye,
  Sparkles,
  BookOpen,
  ShieldCheck,
  Lock,
  Layers,
  Pencil,
  Trash2,
  Settings
} from 'lucide-react';

interface ResourcesViewProps {
  resources: EducationalResource[];
  isAdmin: boolean;
  isSignedIn: boolean;
  onRequestSignIn: () => void;
  onSaveAdminResource: (resource: EducationalResource) => Promise<void>;
  onDeleteAdminResource: (resourceId: string) => Promise<void>;
  onOpenInAssistant: (resource: EducationalResource) => void;
  onSaveResource: (resource: EducationalResource) => void;
  savedResourceIds: Set<string>;
  onOpenPedagogyPersonalizer?: () => void;
  prototypeConfig?: PrototypeConfig;
  onSavePrototypeConfig?: (nextConfig: PrototypeConfig) => Promise<void>;
}

export const ResourcesView: React.FC<ResourcesViewProps> = ({
  resources,
  isAdmin,
  isSignedIn,
  onRequestSignIn,
  onSaveAdminResource,
  onDeleteAdminResource,
  onOpenInAssistant,
  onSaveResource,
  savedResourceIds,
  onOpenPedagogyPersonalizer,
  prototypeConfig,
  onSavePrototypeConfig
}) => {
  const [selectedModality, setSelectedModality] = useState<ModalityKey | 'todos'>('todos');
  const [selectedContentType, setSelectedContentType] = useState<ResourceContentType | 'todos'>('todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [adminModalOpen, setAdminModalOpen] = useState<boolean>(false);
  const [editingResource, setEditingResource] = useState<EducationalResource | null>(null);
  const [interactiveResource, setInteractiveResource] = useState<EducationalResource | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exportedPdfId, setExportedPdfId] = useState<string | null>(null);
  const [previewResource, setPreviewResource] = useState<EducationalResource | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [configOpen, setConfigOpen] = useState<boolean>(false);
  const [thresholdDraft, setThresholdDraft] = useState<number>(prototypeConfig?.latencyThresholdMs || 5000);
  const [defaultProfileDraft, setDefaultProfileDraft] = useState<PedagogicalNeed>(
    prototypeConfig?.defaultPresentationProfile || 'lectura_facil'
  );
  const [channelsDraft, setChannelsDraft] = useState<InstitutionalChannel[]>(
    prototypeConfig?.institutionalChannels || []
  );
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelUrl, setNewChannelUrl] = useState('');
  const [newChannelDesc, setNewChannelDesc] = useState('');
  const [configNotice, setConfigNotice] = useState<string | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);

  const filtered = filterEducationalResources(resources, {
    modalidad: selectedModality,
    contentType: selectedContentType,
    query: searchQuery
  });

  const handleCopyLmsJson = (res: EducationalResource) => {
    const jsonStr = exportResourceToLmsJson(res);
    navigator.clipboard.writeText(jsonStr);
    setCopiedId(res.id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleExportPdf = (res: EducationalResource) => {
    downloadResourceAsSimplifiedPdf(res);
    setExportedPdfId(res.id);
    setTimeout(() => setExportedPdfId(null), 3000);
  };

  const handleDeleteClick = async (res: EducationalResource) => {
    if (!isAdmin || !res.isCloudAdminManaged) return;
    setDeletingId(res.id);
    try {
      await onDeleteAdminResource(res.id);
    } finally {
      setDeletingId(null);
    }
  };

  const previewPdfData = previewResource ? buildSimplifiedResourcePdfData(previewResource) : null;

  const contentTypeBadges: Record<ResourceContentType, { label: string; classes: string } | null> = {
    general: null,
    tutorial_comparativo: {
      label: '📊 Tutorial + Cuadro comparativo',
      classes: 'bg-indigo-50 text-indigo-800 border-indigo-200'
    },
    imagen_educativa: {
      label: '🖼️ Imagen educativa accesible',
      classes: 'bg-purple-50 text-purple-800 border-purple-200'
    },
    texto_psicosocial: {
      label: '🧠 Texto simple psicosocial',
      classes: 'bg-emerald-50 text-emerald-800 border-emerald-200'
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-12 animate-in fade-in duration-200">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-extrabold tracking-widest uppercase text-blue-700 mb-1 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" />
            <span>BIBLIOTECA DE ESTRATEGIAS Y REPOSITORIOS ESTRUCTURADOS</span>
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
            Recursos educativos
          </h1>
          <p className="text-sm sm:text-base text-slate-600 hc-muted mt-1 leading-relaxed">
            Explora tutoriales con cuadros comparativos interactivos, imágenes accesibles, textos estructurados psicosocialmente y guías en Lectura Fácil.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start shrink-0">
          {onOpenPedagogyPersonalizer && (
            <button
              type="button"
              onClick={onOpenPedagogyPersonalizer}
              className="inline-flex items-center gap-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs sm:text-sm font-bold px-4 py-2.5 rounded-2xl shadow-xs transition-all"
            >
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span>Personalizar Pedagogía IA</span>
            </button>
          )}

          {isAdmin ? (
            <button
              type="button"
              onClick={() => {
                setEditingResource(null);
                setAdminModalOpen(true);
              }}
              className="hc-btn-primary inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold px-4 py-2.5 rounded-2xl shadow-sm transition-all hover:shadow-md"
            >
              <Plus className="w-4 h-4" />
              <span>Añadir recurso (Admin)</span>
            </button>
          ) : !isSignedIn ? (
            <button
              type="button"
              onClick={onRequestSignIn}
              title="Inicia sesión con la cuenta de administrador para añadir o editar recursos compartidos"
              className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs font-bold px-3.5 py-2.5 rounded-2xl transition-colors"
            >
              <Lock className="w-3.5 h-3.5 text-slate-600" />
              <span>Acceso Administrador</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold px-3.5 py-2 rounded-2xl">
              <Lock className="w-3.5 h-3.5 text-slate-500" />
              <span>Solo administrador puede publicar</span>
            </span>
          )}
        </div>
      </div>

      {/* Barra informativa de rol Admin cuando está activo */}
      {isAdmin && (
        <div className="mb-6 space-y-3">
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                Cuenta de Administrador activa: puedes publicar, editar o eliminar tutoriales comparativos, imágenes educativas, guías psicosociales, configuraciones y canales institucionales verificados.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {onSavePrototypeConfig && prototypeConfig && (
                <button
                  type="button"
                  onClick={() => {
                    setThresholdDraft(prototypeConfig.latencyThresholdMs);
                    setDefaultProfileDraft(prototypeConfig.defaultPresentationProfile);
                    setChannelsDraft(prototypeConfig.institutionalChannels);
                    setConfigNotice(null);
                    setConfigOpen((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1 font-bold text-blue-800 hover:underline"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>{configOpen ? 'Ocultar configuración y canales' : 'Configuración y canales verificados'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setEditingResource(null);
                  setAdminModalOpen(true);
                }}
                className="font-bold text-emerald-800 hover:underline"
              >
                + Nuevo recurso ahora
              </button>
            </div>
          </div>

          {configOpen && onSavePrototypeConfig && (
            <div className="bg-white rounded-3xl border-2 border-blue-200 p-5 space-y-4 hc-card">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Actualización de configuraciones y canales institucionales verificados (Admin)
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label htmlFor="admin-threshold-ms" className="block font-bold text-slate-700 mb-1">
                    Umbral de referencia de latencia (ms)
                  </label>
                  <input
                    id="admin-threshold-ms"
                    type="number"
                    min={1000}
                    max={25000}
                    step={500}
                    value={thresholdDraft}
                    onChange={(e) => setThresholdDraft(Number(e.target.value) || 5000)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="admin-default-profile" className="block font-bold text-slate-700 mb-1">
                    Perfil de presentación predeterminado
                  </label>
                  <select
                    id="admin-default-profile"
                    value={defaultProfileDraft}
                    onChange={(e) => setDefaultProfileDraft(e.target.value as PedagogicalNeed)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-slate-900 bg-white"
                  >
                    <option value="lectura_facil">Lectura Fácil</option>
                    <option value="tdah_estructura">Paso a paso</option>
                    <option value="apoyo_visual">Con ejemplos visuales</option>
                    <option value="auditivo_subtitulos">Explicado para escuchar con calma</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <p className="font-bold text-slate-800">Canales institucionales verificados activos ({channelsDraft.length})</p>
                <div className="space-y-2">
                  {channelsDraft.map((ch) => (
                    <div key={ch.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{ch.nombre}</p>
                        <p className="text-[11px] text-blue-700 truncate">{ch.url}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setChannelsDraft((prev) => prev.filter((item) => item.id !== ch.id))
                        }
                        aria-label={`Quitar canal ${ch.nombre}`}
                        className="p-1.5 text-rose-700 hover:bg-rose-50 rounded-lg shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                  <input
                    type="text"
                    value={newChannelName}
                    onChange={(e) => setNewChannelName(e.target.value)}
                    placeholder="Nombre del canal oficial"
                    aria-label="Nombre del nuevo canal institucional"
                    className="border border-slate-300 rounded-xl px-3 py-2"
                  />
                  <input
                    type="url"
                    value={newChannelUrl}
                    onChange={(e) => setNewChannelUrl(e.target.value)}
                    placeholder="https://..."
                    aria-label="URL verificada del canal"
                    className="border border-slate-300 rounded-xl px-3 py-2"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newChannelDesc}
                      onChange={(e) => setNewChannelDesc(e.target.value)}
                      placeholder="Descripción corta"
                      aria-label="Descripción del canal"
                      className="flex-1 border border-slate-300 rounded-xl px-3 py-2"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newChannelName.trim() || !/^https:\/\//i.test(newChannelUrl.trim())) {
                          setConfigNotice('Ingresa nombre y URL segura https:// válida para añadir el canal.');
                          return;
                        }
                        setChannelsDraft((prev) => [
                          ...prev,
                          {
                            id: `ch-${Date.now()}`,
                            nombre: newChannelName.trim(),
                            url: newChannelUrl.trim(),
                            descripcion: newChannelDesc.trim()
                          }
                        ]);
                        setNewChannelName('');
                        setNewChannelUrl('');
                        setNewChannelDesc('');
                        setConfigNotice(null);
                      }}
                      className="px-3 py-2 rounded-xl bg-slate-800 text-white font-bold shrink-0"
                    >
                      Añadir
                    </button>
                  </div>
                </div>
              </div>

              {configNotice && (
                <p role="status" aria-live="polite" className="text-xs font-semibold text-blue-800">
                  {configNotice}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingConfig}
                  onClick={async () => {
                    setSavingConfig(true);
                    setConfigNotice(null);
                    try {
                      await onSavePrototypeConfig({
                        latencyThresholdMs: thresholdDraft,
                        defaultPresentationProfile: defaultProfileDraft,
                        institutionalChannels: channelsDraft
                      });
                      setConfigNotice('Configuración y canales verificados guardados correctamente.');
                    } catch (err) {
                      setConfigNotice(err instanceof Error ? err.message : 'No se pudo guardar.');
                    } finally {
                      setSavingConfig(false);
                    }
                  }}
                  className="hc-btn-primary px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  {savingConfig ? 'Guardando...' : 'Guardar configuración y canales'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Barra de Filtros y Búsqueda */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 p-4 mb-8 hc-card shadow-xs space-y-3">
        {/* Búsqueda en vivo */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por título, cuadro comparativo, psicosocial, pomodoro..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-2.5 text-xs text-slate-400 hover:text-slate-700"
            >
              Borrar ✕
            </button>
          )}
        </div>

        {/* Chips de formato multimodal */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100" role="group" aria-label="Filtrar por formato multimodal">
          <span className="text-xs font-bold text-slate-600 hc-muted mr-1">Formato DUA:</span>
          <button
            type="button"
            onClick={() => setSelectedModality('todos')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              selectedModality === 'todos'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Todos ({resources.length})
          </button>
          <button
            type="button"
            onClick={() => setSelectedModality('texto')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              selectedModality === 'texto'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            📝 Lectura Fácil / PDF
          </button>
          <button
            type="button"
            onClick={() => setSelectedModality('imagen')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              selectedModality === 'imagen'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            🖼️ Imágenes y Pictogramas
          </button>
          <button
            type="button"
            onClick={() => setSelectedModality('audio')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              selectedModality === 'audio'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            🔊 Audio-guías
          </button>
          <button
            type="button"
            onClick={() => setSelectedModality('video')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              selectedModality === 'video'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            🎬 Videos REA
          </button>
        </div>

        {/* Chips de contenido interactivo */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100" role="group" aria-label="Filtrar por tipo interactivo">
          <span className="text-xs font-bold text-slate-600 hc-muted mr-1">Contenido especial:</span>
          <button
            type="button"
            onClick={() => setSelectedContentType('todos')}
            className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${
              selectedContentType === 'todos'
                ? 'bg-slate-800 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Todos
          </button>
          <button
            type="button"
            onClick={() => setSelectedContentType('tutorial_comparativo')}
            className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${
              selectedContentType === 'tutorial_comparativo'
                ? 'bg-indigo-600 text-white'
                : 'bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
            }`}
          >
            📊 Cuadro comparativo interactivo
          </button>
          <button
            type="button"
            onClick={() => setSelectedContentType('texto_psicosocial')}
            className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${
              selectedContentType === 'texto_psicosocial'
                ? 'bg-emerald-600 text-white'
                : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            🧠 Texto psicosocial
          </button>
          <button
            type="button"
            onClick={() => setSelectedContentType('imagen_educativa')}
            className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${
              selectedContentType === 'imagen_educativa'
                ? 'bg-purple-600 text-white'
                : 'bg-purple-50 text-purple-800 hover:bg-purple-100'
            }`}
          >
            🖼️ Imagen educativa
          </button>
        </div>
      </div>

      {/* Grid de Recursos Estructurados */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-3xl border-2 border-dashed border-slate-300 p-8 text-center hc-card">
          <p className="text-slate-500 hc-muted text-sm mb-3">
            No se encontraron recursos que coincidan con tus filtros actuales.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedModality('todos');
              setSelectedContentType('todos');
            }}
            className="text-xs font-bold text-blue-600 hover:underline"
          >
            Restablecer todos los filtros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filtered.map((res) => {
            const isSaved = savedResourceIds.has(res.id);
            const badge = res.contentType ? contentTypeBadges[res.contentType] : null;
            const hasInteractiveContent = Boolean(
              res.comparativeTable || res.imageAsset || res.psychosocialGuide || (res.tutorialSteps && res.tutorialSteps.length > 0)
            );

            return (
              <div
                key={res.id}
                className="bg-white rounded-3xl border-2 border-slate-200 p-5 flex flex-col justify-between shadow-xs hover:border-blue-300 hover:shadow-md transition-all hc-card"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-3xl p-1 bg-slate-50 rounded-xl border border-slate-200/60 shadow-xs">
                      {res.icono}
                    </span>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {res.isCloudAdminManaged && (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Admin
                        </span>
                      )}
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200/60">
                        {res.fuente}
                      </span>
                    </div>
                  </div>

                  {badge && (
                    <span className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-lg border mb-2 ${badge.classes}`}>
                      {badge.label}
                    </span>
                  )}

                  <h3 className="font-bold text-slate-900 text-base mb-1.5 leading-snug">
                    {res.titulo}
                  </h3>
                  <p className="text-xs text-slate-600 hc-muted leading-relaxed mb-3 font-normal">
                    {res.descripcion}
                  </p>

                  {/* Mini vista previa de imagen si existe */}
                  {res.imageAsset && (
                    <div className="mb-3 rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
                      <img
                        src={res.imageAsset.url}
                        alt={res.imageAsset.altText}
                        className="w-full h-32 object-cover"
                      />
                    </div>
                  )}

                  {/* LMS Tags */}
                  {res.lmsCompatibility && (
                    <div className="flex flex-wrap items-center gap-1.5 mb-3">
                      <span className="text-[10px] text-slate-400 font-semibold uppercase">LMS:</span>
                      {res.lmsCompatibility.map((lms, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200"
                        >
                          {lms}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2 pt-3 border-t border-slate-100">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {hasInteractiveContent ? (
                        <button
                          type="button"
                          onClick={() => setInteractiveResource(res)}
                          className="text-xs font-bold px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white inline-flex items-center gap-1 shadow-xs"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>Explorar interactivo</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenInAssistant(res)}
                          className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 group"
                        >
                          <span>Abrir en el asistente</span>
                          <span className="group-hover:translate-x-1 transition-transform">→</span>
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onSaveResource(res)}
                      className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-all ${
                        isSaved
                          ? 'bg-amber-50 border-amber-300 text-amber-800'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      {isSaved ? '⭐ Guardado' : '⭐ Guardar'}
                    </button>
                  </div>

                  {/* Controles exclusivos del Administrador para recursos en Firestore */}
                  {isAdmin && res.isCloudAdminManaged && (
                    <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100/80">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingResource(res);
                          setAdminModalOpen(true);
                        }}
                        className="text-[11px] font-bold text-slate-700 hover:text-blue-700 inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-50"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Editar (Admin)</span>
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === res.id}
                        onClick={() => handleDeleteClick(res)}
                        className="text-[11px] font-bold text-red-700 hover:text-red-900 inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-red-200 bg-red-50/70 hover:bg-red-100 disabled:opacity-50"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>{deletingId === res.id ? 'Eliminando...' : 'Eliminar'}</span>
                      </button>
                    </div>
                  )}

                  {/* Exportar PDF simplificado (Offline) y JSON (LMS) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100/80">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleExportPdf(res)}
                        className="text-[11px] font-bold text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded-lg flex items-center gap-1 transition-colors"
                        title="Descargar guía simplificada en PDF para leer sin internet"
                      >
                        {exportedPdfId === res.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span className="text-emerald-700">¡PDF descargado!</span>
                          </>
                        ) : (
                          <>
                            <FileText className="w-3 h-3" />
                            <span>Exportar PDF (Sin conexión)</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setPreviewResource(res)}
                        aria-label={`Vista previa PDF simplificado de ${res.titulo}`}
                        title="Ver hoja simplificada antes de descargar"
                        className="text-[11px] font-semibold text-slate-600 hover:text-slate-900 px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center gap-1 transition-colors"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Vista previa</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyLmsJson(res)}
                      className="text-[11px] text-slate-500 hover:text-slate-800 flex items-center gap-1 hover:underline"
                      title="Copiar esquema JSON compatible con Moodle o Classroom"
                    >
                      {copiedId === res.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span className="text-emerald-700 font-bold">¡Esquema JSON copiado!</span>
                        </>
                      ) : (
                        <>
                          <Download className="w-3 h-3" />
                          <span>Exportar JSON (LMS)</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VISOR INTERACTIVO DE RECURSO */}
      {interactiveResource && (
        <ResourceInteractiveViewer
          resource={interactiveResource}
          onClose={() => setInteractiveResource(null)}
          onExportPdf={handleExportPdf}
          onOpenInAssistant={onOpenInAssistant}
        />
      )}

      {/* MODAL VISTA PREVIA DE PDF SIMPLIFICADO PARA LECTURA SIN CONEXIÓN */}
      {previewResource && previewPdfData && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdf-preview-title"
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border-2 border-slate-300 hc-card max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-700">
                  Vista previa · PDF simplificado sin conexión
                </p>
                <h3 id="pdf-preview-title" className="font-bold text-slate-900 text-lg mt-0.5 leading-snug">
                  {previewPdfData.title}
                </h3>
                <p className="text-xs text-slate-500 hc-muted mt-0.5">
                  {previewPdfData.categoryLabel} · {previewPdfData.modalityLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewResource(null)}
                aria-label="Cerrar vista previa PDF"
                className="text-slate-400 hover:text-slate-800 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
              <span className="block text-[11px] font-extrabold uppercase text-blue-800 mb-1">
                Idea principal (Lectura Fácil)
              </span>
              <p className="text-sm text-slate-900 font-medium leading-relaxed">
                {previewPdfData.mainIdea}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-extrabold uppercase text-slate-700 mb-1">
                Resumen del recurso
              </h4>
              <p className="text-sm text-slate-700 leading-relaxed">
                {previewPdfData.description}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-extrabold uppercase text-slate-700 mb-2">
                Pasos sencillos incluidos en el PDF
              </h4>
              <ol className="space-y-2">
                {previewPdfData.steps.map((step, idx) => (
                  <li
                    key={idx}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-800 flex items-start gap-2.5"
                  >
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <span className="text-[11px] text-slate-500 hc-muted">
                Formato A4 limpio, tipografía clara, sin distracciones visuales.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewResource(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleExportPdf(previewResource);
                    setPreviewResource(null);
                  }}
                  className="hc-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Descargar PDF simplificado</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL SOLO ADMINISTRADOR PARA CREAR/EDITAR RECURSO */}
      {isAdmin && adminModalOpen && (
        <AdminResourceModal
          initialResource={editingResource}
          onClose={() => {
            setAdminModalOpen(false);
            setEditingResource(null);
          }}
          onSave={onSaveAdminResource}
        />
      )}
    </div>
  );
};

