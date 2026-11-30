import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, test, expect, vi, beforeEach } from 'vitest';
import type { KeywordRules } from '../../src/shared/keywordRules';

const state = vi.hoisted(() => ({
  rules: { mutedKeywords: ['slur1'], allowedKeywords: ['gg'] } as KeywordRules,
}));

const getKeywordRules = vi.fn(async () => ({
  mutedKeywords: [...state.rules.mutedKeywords],
  allowedKeywords: [...state.rules.allowedKeywords],
}));
const saveKeywordRules = vi.fn(async (next: KeywordRules) => {
  state.rules = {
    mutedKeywords: [...new Set(next.mutedKeywords)],
    allowedKeywords: [...new Set(next.allowedKeywords)],
  };
  return state.rules;
});

vi.mock('../../src/shared/keywordRules', async () => {
  const actual = await vi.importActual<typeof import('../../src/shared/keywordRules')>(
    '../../src/shared/keywordRules'
  );
  return {
    ...actual,
    getKeywordRules: () => getKeywordRules(),
    saveKeywordRules: (rules: KeywordRules) => saveKeywordRules(rules),
  };
});

const { default: KeywordRulesPanel } = await import('../../src/settings/KeywordRulesPanel');

describe('KeywordRulesPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.rules = { mutedKeywords: ['slur1'], allowedKeywords: ['gg'] };
  });

  test('renders persisted muted and allowed keyword chips', async () => {
    render(<KeywordRulesPanel />);
    expect(await screen.findByText('slur1')).toBeInTheDocument();
    expect(screen.getByText('gg')).toBeInTheDocument();
  });

  test('adds and removes muted and allowed keywords', async () => {
    const user = userEvent.setup();
    render(<KeywordRulesPanel />);
    await screen.findByText('slur1');

    // Add muted keyword
    await user.type(screen.getByPlaceholderText(/always flag/i), 'BadTerm');
    await user.click(screen.getByTestId('add-muted-btn'));
    expect(await screen.findByText('badterm')).toBeInTheDocument();
    expect(saveKeywordRules).toHaveBeenCalledWith({
      mutedKeywords: ['slur1', 'badterm'],
      allowedKeywords: ['gg'],
    });

    // Remove muted keyword
    await user.click(screen.getByRole('button', { name: /remove slur1/i }));
    expect(screen.queryByText('slur1')).not.toBeInTheDocument();

    // Add allowed keyword
    await user.type(screen.getByPlaceholderText(/ignore/i), 'Noob');
    await user.click(screen.getByTestId('add-allowed-btn'));
    expect(await screen.findByText('noob')).toBeInTheDocument();
  });
});
