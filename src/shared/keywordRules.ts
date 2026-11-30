import type { CommentAnalysis } from './types';

/**
 * 100% on-device custom keyword mute & allow-list rules.
 *
 * Persisted in `chrome.storage.sync` under `noh8_keyword_rules` and applied in
 * `inferComment()` so custom rules work identically across live social pages
 * and the Settings "Try it out" playground regardless of whether the ML model
 * or heuristic fallback produced the base analysis.
 */

export const KEYWORD_RULES_STORAGE_KEY = 'noh8_keyword_rules';

export interface KeywordRules {
  /** Terms/phrases that always flag a comment as hate speech. */
  mutedKeywords: string[];
  /** Terms/phrases that suppress hate-speech flags (false-positive allow-list). */
  allowedKeywords: string[];
}

export const EMPTY_KEYWORD_RULES: KeywordRules = {
  mutedKeywords: [],
  allowedKeywords: [],
};

/** Normalize a single keyword/phrase (trim, collapse spaces, lowercase). */
export function normalizeKeyword(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Deduplicate and normalize a list of raw keywords. */
export function sanitizeKeywordList(list: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of list) {
    const normalized = normalizeKeyword(item);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Case-insensitive keyword matcher. Uses word boundaries (`\b`) for terms
 * starting/ending with ASCII word characters so short words like "ass" do not
 * match "class", and falls back to substring matching for symbol/non-ASCII terms.
 */
export function matchesKeyword(text: string, keyword: string): boolean {
  const term = normalizeKeyword(keyword);
  if (!term) return false;
  const normalizedText = text.toLowerCase();
  const startsWord = /^[a-z0-9_]/i.test(term);
  const endsWord = /[a-z0-9_]$/i.test(term);
  const pattern = `${startsWord ? '\\b' : ''}${escapeRegex(term)}${endsWord ? '\\b' : ''}`;
  return new RegExp(pattern, 'i').test(normalizedText);
}

/**
 * Apply user keyword rules to a base `CommentAnalysis`.
 *
 * Precedence: muted keywords win over allowed keywords (safety-first). When
 * both lists are empty, returns `analysis` by reference with zero overhead.
 */
export function applyKeywordRules(
  text: string,
  analysis: CommentAnalysis,
  rules: KeywordRules
): CommentAnalysis {
  if (rules.mutedKeywords.length === 0 && rules.allowedKeywords.length === 0) {
    return analysis;
  }

  const matchedMute = rules.mutedKeywords.find((kw) => matchesKeyword(text, kw));
  if (matchedMute) {
    const hasHateIssue = analysis.issues.some((issue) => issue.id === 'hate_speech');
    const customIssue = {
      id: 'hate_speech' as const,
      label: 'Custom muted keyword',
      description: `Matched your custom muted keyword "${matchedMute}".`,
    };
    return {
      ...analysis,
      isHateSpeech: true,
      hateSpeechScore: Math.max(analysis.hateSpeechScore, 0.95),
      issues: hasHateIssue ? analysis.issues : [customIssue, ...analysis.issues],
    };
  }

  const matchedAllow = rules.allowedKeywords.find((kw) => matchesKeyword(text, kw));
  if (matchedAllow && analysis.isHateSpeech) {
    return {
      ...analysis,
      isHateSpeech: false,
      issues: analysis.issues.filter((issue) => issue.id !== 'hate_speech'),
    };
  }

  return analysis;
}

function hasSyncStorage(): boolean {
  return Boolean(typeof chrome !== 'undefined' && chrome.storage?.sync);
}

/** Read persisted custom keyword rules from `chrome.storage.sync`. */
export async function getKeywordRules(): Promise<KeywordRules> {
  if (!hasSyncStorage()) return { ...EMPTY_KEYWORD_RULES };
  return new Promise((resolve) => {
    chrome.storage.sync.get(KEYWORD_RULES_STORAGE_KEY, (result) => {
      const stored = result?.[KEYWORD_RULES_STORAGE_KEY] as Partial<KeywordRules> | undefined;
      resolve({
        mutedKeywords: Array.isArray(stored?.mutedKeywords)
          ? sanitizeKeywordList(stored.mutedKeywords)
          : [],
        allowedKeywords: Array.isArray(stored?.allowedKeywords)
          ? sanitizeKeywordList(stored.allowedKeywords)
          : [],
      });
    });
  });
}

/** Persist sanitized custom keyword rules to `chrome.storage.sync`. */
export async function saveKeywordRules(rules: KeywordRules): Promise<KeywordRules> {
  const sanitized: KeywordRules = {
    mutedKeywords: sanitizeKeywordList(rules.mutedKeywords),
    allowedKeywords: sanitizeKeywordList(rules.allowedKeywords),
  };
  if (hasSyncStorage()) {
    await new Promise<void>((resolve) => {
      chrome.storage.sync.set({ [KEYWORD_RULES_STORAGE_KEY]: sanitized }, () => resolve());
    });
  }
  return sanitized;
}
