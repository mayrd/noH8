import React from 'react';
import type { ModelDescriptor } from '../offscreen/modelCatalog';
import type { DownloadDetail, ModelStatusId } from './modelStore';
import type { ModelFailureKind } from './modelFailure';
import { ModelSizeLine, DownloadProgressBar } from './ModelDownloadProgress';
import { t } from '../shared/i18n';

export type ModelAction = 'download' | 'refresh' | 'delete';

export interface ModelNotice {
  modelId: string;
  kind: 'success' | 'error';
  text: string;
}

const STATUS_LABELS: Record<ModelStatusId, { label: string; className: string; icon: string }> = {
  not_downloaded: { label: t('models.status.notDownloaded'), className: 'bg-gray-100 text-gray-500', icon: '○' },
  downloading: { label: t('models.status.downloading'), className: 'bg-blue-100 text-blue-700', icon: '↻' },
  ready: { label: t('models.status.ready'), className: 'bg-green-100 text-green-700', icon: '✓' },
  error: { label: t('models.status.error'), className: 'bg-red-100 text-red-700', icon: '⚠' },
};

export function statusFor(
  modelId: string,
  downloaded: string[],
  status: Record<string, ModelStatusId>
): ModelStatusId {
  return status[modelId] ?? (downloaded.includes(modelId) ? 'ready' : 'not_downloaded');
}

export interface ModelCardProps {
  model: ModelDescriptor;
  status: ModelStatusId;
  isSelected: boolean;
  isSecondary: boolean;
  isDownloaded: boolean;
  isBusy: boolean;
  anyBusy: boolean;
  downloadDetail?: DownloadDetail;
  legacyProgress?: number;
  notice?: ModelNotice | null;
  failureKind?: ModelFailureKind;
  onSelect: (modelId: string) => void;
  onToggleSecondary: (modelId: string | null) => void;
  onAction: (action: ModelAction, model: ModelDescriptor) => void;
}

/**
 * Single model entry card inside the Detection Model settings section.
 * Displays selection state, download progress, consensus toggle, failure
 * diagnostics, and download/refresh/delete controls.
 */
export const ModelCard: React.FC<ModelCardProps> = ({
  model,
  status,
  isSelected,
  isSecondary,
  isDownloaded,
  isBusy,
  anyBusy,
  downloadDetail,
  legacyProgress,
  notice,
  failureKind,
  onSelect,
  onToggleSecondary,
  onAction,
}) => {
  const statusMeta = STATUS_LABELS[status];
  const canDownload = status === 'not_downloaded' || status === 'error';

  return (
    <div
      data-model-id={model.id}
      data-testid={`model-card-${model.id}`}
      className={
        isSelected
          ? 'rounded-xl border border-noh8-500 ring-2 ring-noh8-200 bg-noh8-50 p-4 transition-all'
          : 'rounded-xl border border-gray-200 bg-white hover:border-gray-300 p-4 transition-all'
      }
    >
      {/* Top row: selection + status */}
      <div className="flex items-start justify-between gap-3">
        <label className="flex items-start gap-3 cursor-pointer flex-1">
          <input
            type="radio"
            name="noh8-model"
            checked={isSelected}
            onChange={() => onSelect(model.id)}
            aria-label={model.name}
            className="mt-1 accent-noh8-600"
          />
          <span className="flex-1">
            <span className="text-sm font-medium text-gray-800 block">{model.name}</span>
            <span className="text-xs text-gray-500 block mt-0.5">{model.description}</span>
            <span className="text-xs text-gray-400 block mt-0.5">{t('models.mode', { mode: model.mode })}</span>
            <ModelSizeLine
              modelId={model.id}
              sizeBytes={model.sizeBytes}
              downloaded={isDownloaded}
            />
          </span>
        </label>

        <span
          className={`shrink-0 inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full ${statusMeta.className}`}
          data-testid={`status-${model.id}`}
        >
          <span>{statusMeta.icon}</span>
          {statusMeta.label}
        </span>
      </div>

      {/* Download progress on the file size */}
      {(status === 'downloading' || isBusy) && (
        <DownloadProgressBar
          modelId={model.id}
          detail={downloadDetail}
          legacyPercent={legacyProgress}
        />
      )}

      {/* Success / error feedback for the last action */}
      {notice?.modelId === model.id && (
        <p
          data-testid={`notice-${model.id}`}
          className={`mt-4 text-xs font-medium rounded-lg p-2.5 ${
            notice.kind === 'success'
              ? 'text-green-700 bg-green-50 border border-green-200'
              : 'text-red-700 bg-red-50 border border-red-200'
          }`}
        >
          {notice.text}
        </p>
      )}

      {/* M17: secondary (consensus) selection — a comment is only flagged
          when the primary and secondary models agree. */}
      <label className="mt-4 flex items-start gap-2 cursor-pointer">
        <input
          type="checkbox"
          data-testid={`secondary-${model.id}`}
          checked={isSecondary}
          disabled={isSelected}
          onChange={() => onToggleSecondary(isSecondary ? null : model.id)}
          aria-label={t('models.consensus.aria', { name: model.name })}
          title={
            isSelected
              ? t('models.consensus.disabledSelf')
              : t('models.consensus.hint')
          }
          className="mt-0.5 accent-noh8-600"
        />
        <span className="flex-1">
          <span className="text-xs font-medium text-gray-700 block">
            {t('models.consensus.label')}
          </span>
          <span className="text-xs text-gray-500 block mt-0.5">
            {t('models.consensus.hint')}
          </span>
        </span>
      </label>

      {/* M16: classified failure explanation + retry affordance */}
      {status === 'error' && (
        <>
          <p
            data-testid={`failure-${model.id}`}
            className="mt-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5"
          >
            {t(`models.failure.${failureKind ?? 'unknown'}` as
              | 'models.failure.network'
              | 'models.failure.corrupt'
              | 'models.failure.quota'
              | 'models.failure.unknown')}
          </p>
          <button
            type="button"
            data-testid={`retry-${model.id}`}
            disabled={anyBusy}
            onClick={() => onAction('download', model)}
            className="px-3 py-1.5 text-xs font-medium text-white bg-noh8-600 rounded-lg hover:bg-noh8-700 disabled:opacity-50 transition-colors"
          >
            {isBusy ? t('models.status.downloading') : t('models.button.retry')}
          </button>
        </>
      )}

      {/* Action buttons */}
      <div className="mt-4 flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
        {canDownload && (
          <button
            type="button"
            disabled={anyBusy}
            onClick={() => onAction('download', model)}
            className="px-3 py-1.5 text-xs font-medium text-white bg-noh8-600 rounded-lg hover:bg-noh8-700 disabled:opacity-50 transition-colors"
          >
            {isBusy ? t('models.status.downloading') : t('models.button.download')}
          </button>
        )}
        {isDownloaded && (
          <>
            <button
              type="button"
              disabled={anyBusy}
              onClick={() => onAction('refresh', model)}
              className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50 transition-colors"
            >
              {isBusy ? t('models.button.refreshing') : t('models.button.refresh')}
            </button>
            <button
              type="button"
              disabled={anyBusy}
              onClick={() => onAction('delete', model)}
              className="px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-50 transition-colors"
            >
              {t('models.button.delete')}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
