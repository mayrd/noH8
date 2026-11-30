import type { Platform } from '../settings/types';
import type { IssueId } from '../shared/types';
import type { FlaggedComment } from './flagStore';

export interface FlagFilterOptions {
  url?: string;
  platform?: Platform | 'all';
  issue?: IssueId | 'all';
  query?: string;
  sortBy?: 'newest' | 'score';
}

/**
 * Pure helper function to filter and sort flagged comments by page URL,
 * platform, issue category, search query (text/author/issue label), and sort
 * order.
 */
export function filterFlaggedComments(
  comments: FlaggedComment[],
  options: FlagFilterOptions = {}
): FlaggedComment[] {
  let result = [...comments];

  if (options.url) {
    result = result.filter((c) => c.url === options.url);
  }

  if (options.platform && options.platform !== 'all') {
    result = result.filter((c) => c.platform === options.platform);
  }

  if (options.issue && options.issue !== 'all') {
    result = result.filter((c) => c.issues.some((issue) => issue.id === options.issue));
  }

  const normalizedQuery = (options.query ?? '').trim().toLowerCase();
  if (normalizedQuery.length > 0) {
    result = result.filter(
      (c) =>
        c.text.toLowerCase().includes(normalizedQuery) ||
        c.author.toLowerCase().includes(normalizedQuery) ||
        c.issues.some((issue) => issue.label.toLowerCase().includes(normalizedQuery))
    );
  }

  if (options.sortBy === 'score') {
    result.sort((a, b) => b.hateSpeechScore - a.hateSpeechScore);
  } else if (options.sortBy === 'newest') {
    result.sort((a, b) => b.timestamp - a.timestamp);
  }

  return result;
}
