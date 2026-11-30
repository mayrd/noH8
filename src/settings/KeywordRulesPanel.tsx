import React, { useEffect, useState } from 'react';
import {
  EMPTY_KEYWORD_RULES,
  getKeywordRules,
  normalizeKeyword,
  saveKeywordRules,
  type KeywordRules,
} from '../shared/keywordRules';
import { t } from '../shared/i18n';

/**
 * Custom Keyword Rules card for Settings: lets users manage on-device
 * "Always flag" (muted) and "Never flag" (allow-list) keyword chips.
 */
const KeywordRulesPanel: React.FC = () => {
  const [rules, setRules] = useState<KeywordRules>(EMPTY_KEYWORD_RULES);
  const [mutedInput, setMutedInput] = useState<string>('');
  const [allowedInput, setAllowedInput] = useState<string>('');

  useEffect(() => {
    let active = true;
    void getKeywordRules().then((loaded) => {
      if (active) setRules(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  const persist = async (next: KeywordRules): Promise<void> => {
    const saved = await saveKeywordRules(next);
    setRules(saved);
  };

  const handleAdd = async (kind: 'muted' | 'allowed'): Promise<void> => {
    const raw = kind === 'muted' ? mutedInput : allowedInput;
    const term = normalizeKeyword(raw);
    if (!term) return;

    const next: KeywordRules =
      kind === 'muted'
        ? { ...rules, mutedKeywords: [...rules.mutedKeywords, term] }
        : { ...rules, allowedKeywords: [...rules.allowedKeywords, term] };

    if (kind === 'muted') setMutedInput('');
    else setAllowedInput('');
    await persist(next);
  };

  const handleRemove = async (kind: 'muted' | 'allowed', keyword: string): Promise<void> => {
    const next: KeywordRules =
      kind === 'muted'
        ? { ...rules, mutedKeywords: rules.mutedKeywords.filter((k) => k !== keyword) }
        : { ...rules, allowedKeywords: rules.allowedKeywords.filter((k) => k !== keyword) };
    await persist(next);
  };

  return (
    <div
      data-testid="keyword-rules-panel"
      className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-5"
    >
      {/* Always flag (muted keywords) */}
      <div className="space-y-2.5">
        <label htmlFor="noh8-muted-input" className="text-sm font-medium text-gray-800 block">
          {t('settings.keywords.mutedTitle')}
        </label>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void handleAdd('muted');
          }}
        >
          <input
            id="noh8-muted-input"
            type="text"
            value={mutedInput}
            onChange={(e) => setMutedInput(e.target.value)}
            placeholder={t('settings.keywords.mutedPlaceholder')}
            className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-noh8-500"
          />
          <button
            type="submit"
            data-testid="add-muted-btn"
            className="px-3.5 py-1.5 text-xs font-medium text-white bg-noh8-600 hover:bg-noh8-700 rounded-lg transition-colors"
          >
            {t('settings.keywords.add')}
          </button>
        </form>
        {rules.mutedKeywords.length === 0 ? (
          <p className="text-xs text-gray-400">{t('settings.keywords.mutedEmpty')}</p>
        ) : (
          <div className="flex flex-wrap gap-1.5" data-testid="muted-keywords-list">
            {rules.mutedKeywords.map((kw) => (
              <span
                key={kw}
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded-full bg-rose-50 text-rose-700 border border-rose-200"
              >
                {kw}
                <button
                  type="button"
                  aria-label={t('settings.keywords.removeAria', { keyword: kw })}
                  onClick={() => void handleRemove('muted', kw)}
                  className="text-rose-500 hover:text-rose-800"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Never flag (allow-list) */}
      <div className="space-y-2.5 pt-4 border-t border-gray-100">
        <label htmlFor="noh8-allowed-input" className="text-sm font-medium text-gray-800 block">
          {t('settings.keywords.allowedTitle')}
        </label>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void handleAdd('allowed');
          }}
        >
          <input
            id="noh8-allowed-input"
            type="text"
            value={allowedInput}
            onChange={(e) => setAllowedInput(e.target.value)}
            placeholder={t('settings.keywords.allowedPlaceholder')}
            className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-noh8-500"
          />
          <button
            type="submit"
            data-testid="add-allowed-btn"
            className="px-3.5 py-1.5 text-xs font-medium text-white bg-noh8-600 hover:bg-noh8-700 rounded-lg transition-colors"
          >
            {t('settings.keywords.add')}
          </button>
        </form>
        {rules.allowedKeywords.length === 0 ? (
          <p className="text-xs text-gray-400">{t('settings.keywords.allowedEmpty')}</p>
        ) : (
          <div className="flex flex-wrap gap-1.5" data-testid="allowed-keywords-list">
            {rules.allowedKeywords.map((kw) => (
              <span
                key={kw}
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200"
              >
                {kw}
                <button
                  type="button"
                  aria-label={t('settings.keywords.removeAria', { keyword: kw })}
                  onClick={() => void handleRemove('allowed', kw)}
                  className="text-emerald-600 hover:text-emerald-900"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default KeywordRulesPanel;
