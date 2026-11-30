import React, { useState } from 'react';
import { useModelStore } from './modelStore';
import { MODEL_CATALOG, type ModelDescriptor } from '../offscreen/modelCatalog';
import { requestModelCommand } from '../offscreen/client';
import { classifyModelFailure, type ModelFailureKind } from './modelFailure';
import { t } from '../shared/i18n';
import { ModelCard, statusFor, type ModelAction, type ModelNotice } from './ModelCard';

/**
 * "Detection Model" section of the settings page. Lets the user choose which
 * on-device model to use and download / refresh / delete models from a curated
 * catalog of suitable Transformers.js models.
 */
const ModelManager: React.FC = () => {
  const {
    selectedModelId,
    secondaryModelId,
    downloadedModels,
    modelStatus,
    downloadProgress,
    downloadDetails,
    setSelectedModel,
    setSecondaryModel,
    setModelStatus,
    markModelDownloaded,
    setDownloadDetail,
  } = useModelStore();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  /** (M16) Classified failure kind per model, shown with a retry affordance. */
  const [failureKinds, setFailureKinds] = useState<Record<string, ModelFailureKind>>({});
  const [notice, setNotice] = useState<ModelNotice | null>(null);

  // (M16) Nudge when the persisted selection no longer resolves in the catalog,
  // instead of silently running the heuristic fallback forever.
  const selectedModelIsStale =
    selectedModelId !== null &&
    selectedModelId !== undefined &&
    !MODEL_CATALOG.some((model) => model.id === selectedModelId);

  const run = async (action: ModelAction, model: ModelDescriptor): Promise<void> => {
    setBusyId(model.id);
    setActionError(null);
    setNotice(null);
    // Optimistic status so the badge flips to "Downloading…" immediately,
    // even when the offscreen pipeline's storage writes land a tick later.
    const previousStatus = modelStatus[model.id];
    const previouslyDownloaded = downloadedModels.includes(model.id);
    if (action === 'download') {
      setModelStatus(model.id, 'downloading');
      setDownloadDetail(model.id, {
        loadedBytes: 0,
        totalBytes: model.sizeBytes,
        percent: 0,
        file: 'onnx/model_quantized.onnx',
      });
    }
    try {
      await requestModelCommand(action, model.id);
      if (action === 'download') {
        // Flip "Not downloaded" -> downloaded even if the offscreen
        // pipeline's `markModelDownloaded` storage write has not propagated
        // to this settings context yet.
        markModelDownloaded(model.id);
        setModelStatus(model.id, 'ready');
        setDownloadDetail(model.id, {
          loadedBytes: model.sizeBytes,
          totalBytes: model.sizeBytes,
          percent: 100,
          file: 'onnx/model_quantized.onnx',
        });
        setFailureKinds((prev) => {
          const { [model.id]: _cleared, ...rest } = prev;
          return rest;
        });
        setNotice({
          modelId: model.id,
          kind: 'success',
          text: t('models.download.success', { name: model.name }),
        });
      }
    } catch (error) {
      const message = t('models.action.failed', {
        action: t(`models.action.${action}` as 'models.action.download'),
        name: model.name,
        error: String((error as Error)?.message ?? error),
      });
      if (action === 'download') {
        // Roll back the optimistic "downloading" badge so the card returns
        // to its pre-click state instead of sticking on "Downloading…".
        if (previousStatus !== undefined) {
          setModelStatus(model.id, previousStatus);
        } else if (!previouslyDownloaded) {
          setModelStatus(model.id, 'not_downloaded');
        }
        const kind = classifyModelFailure(error);
        setFailureKinds((prev) => ({ ...prev, [model.id]: kind }));
      }
      setActionError(message);
      setNotice({ modelId: model.id, kind: 'error', text: message });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div data-testid="model-manager">
      {/* Section header */}
      <div className="mb-6">
        <h2 className="text-lg font-semibold text-gray-800">{t('models.title')}</h2>
        <p className="text-sm text-gray-500 mt-1">
          {t('models.desc')}
        </p>
      </div>

      {/* M16: stale-model nudge — the persisted selection is no longer in the catalog. */}
      {selectedModelIsStale && (
        <p
          data-testid="stale-model-warning"
          role="alert"
          className="mb-6 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3"
        >
          {t('models.staleSelected', { modelId: String(selectedModelId) })}
        </p>
      )}

      {/* Model cards */}
      <div className="space-y-4">
        {MODEL_CATALOG.map((model) => (
          <ModelCard
            key={model.id}
            model={model}
            status={statusFor(model.id, downloadedModels, modelStatus)}
            isSelected={selectedModelId === model.id}
            isSecondary={secondaryModelId === model.id}
            isDownloaded={downloadedModels.includes(model.id)}
            isBusy={busyId === model.id}
            anyBusy={busyId !== null}
            downloadDetail={downloadDetails[model.id]}
            legacyProgress={downloadProgress[model.id]}
            notice={notice}
            failureKind={failureKinds[model.id]}
            onSelect={setSelectedModel}
            onToggleSecondary={setSecondaryModel}
            onAction={(action, target) => void run(action, target)}
          />
        ))}

        {actionError && (
          <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">
            {actionError}
          </p>
        )}
      </div>
    </div>
  );
};

export default ModelManager;
