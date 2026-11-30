import React, { useEffect, useState } from 'react';
import {
  DEFAULT_THRESHOLD,
  MIN_BASE_THRESHOLD,
  MAX_BASE_THRESHOLD,
  getCalibrationSnapshot,
  setBaseThreshold,
  resetLearnedCalibration,
  type CalibrationSnapshot,
} from '../offscreen/calibration';
import { t } from '../shared/i18n';

const PRESETS = [
  { id: 'strict', value: 0.35, labelKey: 'settings.calibration.preset.strict' as const },
  { id: 'balanced', value: 0.5, labelKey: 'settings.calibration.preset.balanced' as const },
  { id: 'relaxed', value: 0.7, labelKey: 'settings.calibration.preset.relaxed' as const },
];

const INITIAL_SNAPSHOT: CalibrationSnapshot = {
  baseThreshold: DEFAULT_THRESHOLD,
  learnedDismissals: 0,
  learnedAdjustment: 0,
  effectiveThreshold: DEFAULT_THRESHOLD,
};

function toPercent(value: number): number {
  return Math.round(value * 100);
}

/**
 * Sensitivity & Calibration control panel for the Settings page.
 * Lets users choose a preset or fine-grained flag threshold (30%–85%),
 * inspect the learned false-positive adjustment, and clear learned bumps.
 */
const CalibrationPanel: React.FC = () => {
  const [snapshot, setSnapshot] = useState<CalibrationSnapshot>(INITIAL_SNAPSHOT);
  const [resetNotice, setResetNotice] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    void getCalibrationSnapshot().then((next) => {
      if (active) setSnapshot(next);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectThreshold = async (threshold: number): Promise<void> => {
    setResetNotice(false);
    const next = await setBaseThreshold(threshold);
    setSnapshot(next);
  };

  const handleClearLearned = async (): Promise<void> => {
    await resetLearnedCalibration();
    const next = await getCalibrationSnapshot();
    setSnapshot(next);
    setResetNotice(true);
  };

  const basePercent = toPercent(snapshot.baseThreshold);
  const learnedPercent = toPercent(snapshot.learnedAdjustment);
  const effectivePercent = toPercent(snapshot.effectiveThreshold);

  return (
    <div
      data-testid="calibration-panel"
      className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4"
    >
      {/* Preset buttons */}
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((preset) => {
          const active = Math.abs(snapshot.baseThreshold - preset.value) < 0.005;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              data-testid={`preset-${preset.id}`}
              onClick={() => void handleSelectThreshold(preset.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                active
                  ? 'bg-noh8-600 text-white border-noh8-600'
                  : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
              }`}
            >
              {t(preset.labelKey)}
            </button>
          );
        })}
      </div>

      {/* Fine-grained slider */}
      <div>
        <div className="flex items-center justify-between text-xs font-medium text-gray-700 mb-1.5">
          <label htmlFor="noh8-sensitivity-slider">{t('settings.calibration.sliderLabel')}</label>
          <span data-testid="base-threshold-value">{basePercent}%</span>
        </div>
        <input
          id="noh8-sensitivity-slider"
          type="range"
          min={Math.round(MIN_BASE_THRESHOLD * 100)}
          max={Math.round(MAX_BASE_THRESHOLD * 100)}
          step={5}
          value={basePercent}
          aria-label={t('settings.calibration.sliderLabel')}
          onChange={(e) => void handleSelectThreshold(Number(e.target.value) / 100)}
          className="w-full accent-noh8-600 cursor-pointer"
        />
      </div>

      {/* Live effective threshold breakdown + inline reset */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-gray-100">
        <div className="space-y-0.5">
          <span
            data-testid="effective-threshold-badge"
            className="inline-block text-xs font-semibold text-noh8-700 bg-noh8-50 border border-noh8-200 px-2.5 py-0.5 rounded-full"
          >
            {t('settings.calibration.effective', { effective: effectivePercent })}
          </span>
          <p className="text-xs text-gray-500" data-testid="calibration-breakdown">
            {t('settings.calibration.breakdown', {
              base: basePercent,
              learned: learnedPercent,
              count: snapshot.learnedDismissals,
              plural: snapshot.learnedDismissals !== 1 ? 's' : '',
            })}
          </p>
        </div>

        <button
          type="button"
          data-testid="clear-learned-calibration"
          disabled={snapshot.learnedDismissals === 0}
          onClick={() => void handleClearLearned()}
          className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 disabled:opacity-40 rounded-lg transition-colors"
        >
          {t('settings.calibration.resetInline')}
        </button>
      </div>

      {resetNotice && (
        <p role="status" className="text-xs text-green-700">
          {t('settings.calibration.resetDone')}
        </p>
      )}
    </div>
  );
};

export default CalibrationPanel;
