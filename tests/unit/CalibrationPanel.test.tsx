import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, test, expect, vi, beforeEach } from 'vitest';
import type { CalibrationSnapshot } from '../../src/offscreen/calibration';

const state = vi.hoisted(() => ({
  snapshot: {
    baseThreshold: 0.5,
    learnedDismissals: 3,
    learnedAdjustment: 0.06,
    effectiveThreshold: 0.56,
  } as CalibrationSnapshot,
}));

const getCalibrationSnapshot = vi.fn(async () => ({ ...state.snapshot }));
const setBaseThreshold = vi.fn(async (threshold: number) => {
  state.snapshot = {
    ...state.snapshot,
    baseThreshold: threshold,
    effectiveThreshold: Math.round((threshold + state.snapshot.learnedAdjustment) * 100) / 100,
  };
  return { ...state.snapshot };
});
const resetLearnedCalibration = vi.fn(async () => {
  state.snapshot = {
    ...state.snapshot,
    learnedDismissals: 0,
    learnedAdjustment: 0,
    effectiveThreshold: state.snapshot.baseThreshold,
  };
});

vi.mock('../../src/offscreen/calibration', async () => {
  const actual = await vi.importActual<typeof import('../../src/offscreen/calibration')>(
    '../../src/offscreen/calibration'
  );
  return {
    ...actual,
    getCalibrationSnapshot: (...args: unknown[]) => getCalibrationSnapshot(...args),
    setBaseThreshold: (threshold: number) => setBaseThreshold(threshold),
    resetLearnedCalibration: () => resetLearnedCalibration(),
  };
});

const { default: CalibrationPanel } = await import('../../src/settings/CalibrationPanel');

describe('CalibrationPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.snapshot = {
      baseThreshold: 0.5,
      learnedDismissals: 3,
      learnedAdjustment: 0.06,
      effectiveThreshold: 0.56,
    };
  });

  test('renders initial base, learned adjustment, and effective threshold', async () => {
    render(<CalibrationPanel />);
    expect(await screen.findByTestId('effective-threshold-badge')).toHaveTextContent('56%');
    expect(screen.getByTestId('calibration-breakdown')).toHaveTextContent('Base 50% + learned +6% (3 dismissals)');
    expect(screen.getByTestId('preset-balanced')).toHaveAttribute('aria-pressed', 'true');
  });

  test('clicking Strict preset updates baseThreshold and effective readout', async () => {
    const user = userEvent.setup();
    render(<CalibrationPanel />);
    await screen.findByTestId('effective-threshold-badge');

    await user.click(screen.getByTestId('preset-strict'));
    expect(setBaseThreshold).toHaveBeenCalledWith(0.35);
    expect(await screen.findByTestId('effective-threshold-badge')).toHaveTextContent('41%');
    expect(screen.getByTestId('preset-strict')).toHaveAttribute('aria-pressed', 'true');
  });

  test('moving the sensitivity slider updates baseThreshold', async () => {
    render(<CalibrationPanel />);
    await screen.findByTestId('effective-threshold-badge');

    const slider = screen.getByRole('slider', { name: /base flag threshold/i });
    fireEvent.change(slider, { target: { value: '75' } });
    expect(setBaseThreshold).toHaveBeenCalledWith(0.75);
    expect(await screen.findByTestId('base-threshold-value')).toHaveTextContent('75%');
  });

  test('clearing learned calibration resets the learned bump while keeping base threshold', async () => {
    const user = userEvent.setup();
    render(<CalibrationPanel />);
    await screen.findByTestId('effective-threshold-badge');

    await user.click(screen.getByTestId('clear-learned-calibration'));
    expect(resetLearnedCalibration).toHaveBeenCalledTimes(1);
    expect(await screen.findByTestId('effective-threshold-badge')).toHaveTextContent('50%');
    expect(screen.getByRole('status')).toHaveTextContent(/learned calibration cleared/i);
    expect(screen.getByTestId('clear-learned-calibration')).toBeDisabled();
  });
});
