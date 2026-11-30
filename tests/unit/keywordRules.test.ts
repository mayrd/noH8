import { describe, test, expect, beforeEach } from 'vitest';
import {
  KEYWORD_RULES_STORAGE_KEY,
  normalizeKeyword,
  sanitizeKeywordList,
  matchesKeyword,
  applyKeywordRules,
  getKeywordRules,
  saveKeywordRules,
} from '../../src/shared/keywordRules';
import type { CommentAnalysis } from '../../src/shared/types';

const cleanAnalysis: CommentAnalysis = {
  commentId: 'c1',
  sentiment: { label: 'neutral', score: 0 },
  isHateSpeech: false,
  hateSpeechScore: 0.1,
  issues: [],
};

const flaggedAnalysis: CommentAnalysis = {
  commentId: 'c2',
  sentiment: { label: 'negative', score: -0.8 },
  isHateSpeech: true,
  hateSpeechScore: 0.88,
  issues: [{ id: 'hate_speech', label: 'Hate Speech', description: 'Flagged by model' }],
};

describe('keywordRules', () => {
  beforeEach(() => {
    delete (globalThis as { chrome?: unknown }).chrome;
  });

  test('normalizes and deduplicates keyword lists', () => {
    expect(normalizeKeyword('  Bad   Word  ')).toBe('bad word');
    expect(sanitizeKeywordList([' Foo ', 'foo', '', '  BAR  '])).toEqual(['foo', 'bar']);
  });

  test('matchesKeyword respects word boundaries for alphanumeric terms', () => {
    expect(matchesKeyword('what a class act', 'ass')).toBe(false);
    expect(matchesKeyword('stop being an ass today', 'ass')).toBe(true);
    expect(matchesKeyword('check out this bad phrase here', 'bad phrase')).toBe(true);
  });

  test('applyKeywordRules flags muted keywords, suppresses allowed keywords, and prioritizes muted over allowed', () => {
    // Muted keyword flags clean comment
    const muted = applyKeywordRules('this contains slurredterm here', cleanAnalysis, {
      mutedKeywords: ['slurredterm'],
      allowedKeywords: [],
    });
    expect(muted.isHateSpeech).toBe(true);
    expect(muted.hateSpeechScore).toBeGreaterThanOrEqual(0.95);
    expect(muted.issues[0].label).toBe('Custom muted keyword');

    // Allowed keyword suppresses false positive while preserving raw score
    const allowed = applyKeywordRules('great gg noob match', flaggedAnalysis, {
      mutedKeywords: [],
      allowedKeywords: ['noob'],
    });
    expect(allowed.isHateSpeech).toBe(false);
    expect(allowed.hateSpeechScore).toBe(0.88);
    expect(allowed.issues).toEqual([]);

    // Muted wins when both match
    const both = applyKeywordRules('noob slurredterm', cleanAnalysis, {
      mutedKeywords: ['slurredterm'],
      allowedKeywords: ['noob'],
    });
    expect(both.isHateSpeech).toBe(true);
  });

  test('getKeywordRules and saveKeywordRules round-trip through chrome.storage.sync', async () => {
    const store: Record<string, unknown> = {};
    (globalThis as { chrome?: unknown }).chrome = {
      storage: {
        sync: {
          get: (key: string, cb: (res: Record<string, unknown>) => void) =>
            cb({ [key]: store[key] }),
          set: (items: Record<string, unknown>, cb: () => void) => {
            Object.assign(store, items);
            cb();
          },
        },
      },
    };

    await saveKeywordRules({
      mutedKeywords: ['  ToxicWord ', 'toxicword'],
      allowedKeywords: ['GG', 'gg'],
    });
    expect(store[KEYWORD_RULES_STORAGE_KEY]).toEqual({
      mutedKeywords: ['toxicword'],
      allowedKeywords: ['gg'],
    });

    const loaded = await getKeywordRules();
    expect(loaded).toEqual({
      mutedKeywords: ['toxicword'],
      allowedKeywords: ['gg'],
    });
  });
});
