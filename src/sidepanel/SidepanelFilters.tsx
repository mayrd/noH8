import React from 'react';
import type { IssueId } from '../shared/types';
import { t } from '../shared/i18n';

export type SidepanelScope = 'page' | 'all';
export type SidepanelSortBy = 'newest' | 'score';

const ISSUE_OPTIONS: Array<{ value: IssueId | 'all'; label: string }> = [
  { value: 'all', label: t('sidepanel.issue.all') },
  { value: 'hate_speech', label: t('sidepanel.issue.hateSpeech') },
  { value: 'harassment', label: t('sidepanel.issue.harassment') },
  { value: 'profanity', label: t('sidepanel.issue.profanity') },
  { value: 'negative_tone', label: t('sidepanel.issue.negativeTone') },
];

export interface SidepanelFiltersProps {
  scope: SidepanelScope;
  totalCount: number;
  filterIssue: IssueId | 'all';
  sortBy: SidepanelSortBy;
  onScopeChange: (scope: SidepanelScope) => void;
  onFilterIssueChange: (issue: IssueId | 'all') => void;
  onSortByChange: (sortBy: SidepanelSortBy) => void;
}

/**
 * Scope toggle ("Current page" / "All pages") plus issue-category filter and
 * sort order controls for the flagged comments sidepanel.
 */
export const SidepanelFilters: React.FC<SidepanelFiltersProps> = ({
  scope,
  totalCount,
  filterIssue,
  sortBy,
  onScopeChange,
  onFilterIssueChange,
  onSortByChange,
}) => (
  <div className="p-3 border-b border-slate-800 bg-slate-900/90 space-y-2 text-xs">
    <div className="flex gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800">
      <button
        type="button"
        className={`flex-1 py-1 px-2 rounded-md font-medium transition ${
          scope === 'page'
            ? 'bg-indigo-600 text-white shadow-sm'
            : 'text-slate-400 hover:text-slate-200'
        }`}
        onClick={() => onScopeChange('page')}
      >
        {t('sidepanel.currentPage')}
      </button>
      <button
        type="button"
        className={`flex-1 py-1 px-2 rounded-md font-medium transition ${
          scope === 'all'
            ? 'bg-indigo-600 text-white shadow-sm'
            : 'text-slate-400 hover:text-slate-200'
        }`}
        onClick={() => onScopeChange('all')}
      >
        {t('sidepanel.allPages', { count: totalCount })}
      </button>
    </div>

    <div className="flex gap-2">
      <select
        value={filterIssue}
        onChange={(e) => onFilterIssueChange(e.target.value as IssueId | 'all')}
        className="flex-1 bg-slate-950 border border-slate-700 text-slate-200 rounded-md px-2 py-1 focus:outline-none focus:border-indigo-500"
        aria-label={t('sidepanel.filterIssues')}
      >
        {ISSUE_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      <select
        value={sortBy}
        onChange={(e) => onSortByChange(e.target.value as SidepanelSortBy)}
        className="bg-slate-950 border border-slate-700 text-slate-200 rounded-md px-2 py-1 focus:outline-none focus:border-indigo-500"
        aria-label={t('sidepanel.sortComments')}
      >
        <option value="newest">{t('sidepanel.newest')}</option>
        <option value="score">{t('sidepanel.highestScore')}</option>
      </select>
    </div>
  </div>
);
