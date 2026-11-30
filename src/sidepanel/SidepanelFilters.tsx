import React from 'react';
import type { IssueId } from '../shared/types';
import type { Platform } from '../settings/types';
import { PLATFORM_LABELS } from '../content/ui/reportHelper';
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

const PLATFORM_OPTIONS: Array<{ value: Platform | 'all'; label: string }> = [
  { value: 'all', label: t('sidepanel.platform.all') },
  { value: 'youtube', label: PLATFORM_LABELS.youtube },
  { value: 'instagram', label: PLATFORM_LABELS.instagram },
  { value: 'facebook', label: PLATFORM_LABELS.facebook },
  { value: 'tiktok', label: PLATFORM_LABELS.tiktok },
];

export interface SidepanelFiltersProps {
  scope: SidepanelScope;
  totalCount: number;
  searchQuery: string;
  filterPlatform: Platform | 'all';
  filterIssue: IssueId | 'all';
  sortBy: SidepanelSortBy;
  onScopeChange: (scope: SidepanelScope) => void;
  onSearchQueryChange: (query: string) => void;
  onFilterPlatformChange: (platform: Platform | 'all') => void;
  onFilterIssueChange: (issue: IssueId | 'all') => void;
  onSortByChange: (sortBy: SidepanelSortBy) => void;
}

/**
 * Scope toggle ("Current page" / "All pages"), search-as-you-type input,
 * platform filter, issue-category filter, and sort order controls for the
 * flagged comments sidepanel.
 */
export const SidepanelFilters: React.FC<SidepanelFiltersProps> = ({
  scope,
  totalCount,
  searchQuery,
  filterPlatform,
  filterIssue,
  sortBy,
  onScopeChange,
  onSearchQueryChange,
  onFilterPlatformChange,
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

    <input
      type="search"
      value={searchQuery}
      onChange={(e) => onSearchQueryChange(e.target.value)}
      placeholder={t('sidepanel.searchPlaceholder')}
      aria-label={t('sidepanel.searchLabel')}
      className="w-full bg-slate-950 border border-slate-700 text-slate-200 placeholder:text-slate-500 rounded-md px-2.5 py-1.5 focus:outline-none focus:border-indigo-500"
    />

    <div className="flex gap-1.5">
      <select
        value={filterPlatform}
        onChange={(e) => onFilterPlatformChange(e.target.value as Platform | 'all')}
        className="flex-1 bg-slate-950 border border-slate-700 text-slate-200 rounded-md px-2 py-1 focus:outline-none focus:border-indigo-500"
        aria-label={t('sidepanel.filterPlatform')}
      >
        {PLATFORM_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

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
