import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  FLAGGED_STORAGE_KEY,
  recordFlaggedComment,
  getFlaggedComments,
  clearFlaggedComments,
  filterFlaggedComments,
  dismissFlaggedComment,
  getDismissedKeys,
  dismissalKeyFor,
  useFlagStore,
  initFlagStore,
  type FlaggedComment,
} from '../../src/sidepanel/flagStore';

function createMockChromeStorage(initialData: Record<string, unknown> = {}) {
  const store: Record<string, unknown> = { ...initialData };
  const listeners: Array<(changes: Record<string, { oldValue?: unknown; newValue?: unknown }>, area: string) => void> = [];

  return {
    storage: {
      local: {
        get: vi.fn((key: string | string[] | null, callback?: (res: Record<string, unknown>) => void) => {
          let result: Record<string, unknown> = {};
          if (typeof key === 'string') {
            result = { [key]: store[key] };
          } else if (Array.isArray(key)) {
            key.forEach((k) => {
              result[k] = store[k];
            });
          } else {
            result = { ...store };
          }
          if (callback) callback(result);
          return Promise.resolve(result);
        }),
        set: vi.fn((items: Record<string, unknown>, callback?: () => void) => {
          const changes: Record<string, { oldValue?: unknown; newValue?: unknown }> = {};
          Object.entries(items).forEach(([k, v]) => {
            changes[k] = { oldValue: store[k], newValue: v };
            store[k] = v;
          });
          listeners.forEach((listener) => listener(changes, 'local'));
          if (callback) callback();
          return Promise.resolve();
        }),
        remove: vi.fn((key: string | string[], callback?: () => void) => {
          const keys = Array.isArray(key) ? key : [key];
          const changes: Record<string, { oldValue?: unknown; newValue?: unknown }> = {};
          keys.forEach((k) => {
            changes[k] = { oldValue: store[k], newValue: undefined };
            delete store[k];
          });
          listeners.forEach((listener) => listener(changes, 'local'));
          if (callback) callback();
          return Promise.resolve();
        }),
      },
      onChanged: {
        addListener: vi.fn((fn) => listeners.push(fn)),
        removeListener: vi.fn((fn) => {
          const idx = listeners.indexOf(fn);
          if (idx !== -1) listeners.splice(idx, 1);
        }),
      },
    },
    rawStore: store,
  };
}

describe('flagStore', () => {
  let mockChrome: ReturnType<typeof createMockChromeStorage>;

  beforeEach(() => {
    mockChrome = createMockChromeStorage();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).chrome = mockChrome;
    useFlagStore.setState({
      comments: [],
      activeUrl: '',
      activeTabId: null,
      filterIssue: 'all',
      sortBy: 'newest',
    });
  });

  const sampleComment1: Omit<FlaggedComment, 'id' | 'timestamp'> = {
    commentId: 'yt-123',
    platform: 'youtube',
    author: 'Troll42',
    text: 'Hateful abusive statement',
    url: 'https://www.youtube.com/watch?v=abc',
    sentiment: { score: -0.9, label: 'negative' },
    isHateSpeech: true,
    hateSpeechScore: 0.95,
    issues: [
      {
        id: 'hate_speech',
        label: 'Hate Speech',
        description: 'Contains hateful language',
      },
    ],
  };

  const sampleComment2: Omit<FlaggedComment, 'id' | 'timestamp'> = {
    commentId: 'ig-456',
    platform: 'instagram',
    author: 'Bully99',
    text: 'Harassing message',
    url: 'https://www.instagram.com/p/xyz/',
    sentiment: { score: -0.6, label: 'negative' },
    isHateSpeech: false,
    hateSpeechScore: 0.4,
    issues: [
      {
        id: 'harassment',
        label: 'Harassment',
        description: 'Targeted harassment',
      },
    ],
  };

  it('records a new flagged comment into chrome.storage.local', async () => {
    const saved = await recordFlaggedComment(sampleComment1);
    expect(saved.id).toBeDefined();
    expect(saved.timestamp).toBeGreaterThan(0);
    expect(saved.commentId).toBe('yt-123');

    const stored = await getFlaggedComments();
    expect(stored).toHaveLength(1);
    expect(stored[0].author).toBe('Troll42');
  });

  it('deduplicates comments by commentId and url', async () => {
    await recordFlaggedComment(sampleComment1);
    await recordFlaggedComment({ ...sampleComment1, hateSpeechScore: 0.98 });

    const stored = await getFlaggedComments();
    expect(stored).toHaveLength(1);
    expect(stored[0].hateSpeechScore).toBe(0.98);
  });

  it('clears flagged comments globally or filtered by url', async () => {
    await recordFlaggedComment(sampleComment1);
    await recordFlaggedComment(sampleComment2);

    expect(await getFlaggedComments()).toHaveLength(2);

    await clearFlaggedComments({ url: 'https://www.youtube.com/watch?v=abc' });
    const remaining = await getFlaggedComments();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].platform).toBe('instagram');

    await clearFlaggedComments();
    expect(await getFlaggedComments()).toHaveLength(0);
  });

  it('filters and sorts flagged comments correctly', () => {
    const item1: FlaggedComment = {
      ...sampleComment1,
      id: '1',
      timestamp: 1000,
      hateSpeechScore: 0.8,
    };
    const item2: FlaggedComment = {
      ...sampleComment2,
      id: '2',
      timestamp: 2000,
      hateSpeechScore: 0.95,
    };
    const list = [item1, item2];

    // Filter by issue
    const filteredHarassment = filterFlaggedComments(list, { issue: 'harassment' });
    expect(filteredHarassment).toHaveLength(1);
    expect(filteredHarassment[0].id).toBe('2');

    // Filter by url match
    const filteredUrl = filterFlaggedComments(list, { url: 'https://www.youtube.com/watch?v=abc' });
    expect(filteredUrl).toHaveLength(1);
    expect(filteredUrl[0].id).toBe('1');

    // Sort by score
    const sortedByScore = filterFlaggedComments(list, { sortBy: 'score' });
    expect(sortedByScore[0].id).toBe('2'); // 0.95 > 0.8

    // Sort by newest
    const sortedByNewest = filterFlaggedComments(list, { sortBy: 'newest' });
    expect(sortedByNewest[0].id).toBe('2'); // timestamp 2000 > 1000
  });

  it('initializes the store and reacts to chrome.storage.onChanged', async () => {
    await recordFlaggedComment(sampleComment1);
    await initFlagStore();

    expect(useFlagStore.getState().comments).toHaveLength(1);

    // Simulate external change
    await recordFlaggedComment(sampleComment2);
    // Simulate external change
    await recordFlaggedComment(sampleComment2);
    expect(useFlagStore.getState().comments).toHaveLength(2);
  });

  it('dismisses a flagged comment and persists the dismissal', async () => {
    const saved = await recordFlaggedComment(sampleComment1);
    await dismissFlaggedComment(saved.id);

    // The flag itself is gone...
    expect(await getFlaggedComments()).toHaveLength(0);
    // ...and the dismissal is remembered.
    const dismissed = await getDismissedKeys();
    expect(dismissed).toContain(dismissalKeyFor(sampleComment1.commentId, sampleComment1.url));

    // Store state reflects the removal.
    expect(useFlagStore.getState().comments).toHaveLength(0);
  });

  it('does not re-record a comment that was dismissed as a false positive', async () => {
    const saved = await recordFlaggedComment(sampleComment1);
    await dismissFlaggedComment(saved.id);

    const again = await recordFlaggedComment({ ...sampleComment1, hateSpeechScore: 0.99 });
    expect(again).toBeNull();
    expect(await getFlaggedComments()).toHaveLength(0);
  });

  it('still records different comments after one dismissal', async () => {
    const saved = await recordFlaggedComment(sampleComment1);
    await dismissFlaggedComment(saved.id);

    await recordFlaggedComment(sampleComment2);
    const stored = await getFlaggedComments();
    expect(stored).toHaveLength(1);
    expect(stored[0].commentId).toBe('ig-456');
  });

  it('clears dismissals together with a global clear but keeps them on scoped clears', async () => {
    const saved1 = await recordFlaggedComment(sampleComment1);
    await recordFlaggedComment(sampleComment2);
    await dismissFlaggedComment(saved1.id);

    // Scoped clear: dismissal retention is preserved.
    await clearFlaggedComments({ url: 'https://www.youtube.com/watch?v=abc' });
    expect(await getDismissedKeys()).toContain(
      dismissalKeyFor(sampleComment1.commentId, sampleComment1.url)
    );

    // Global clear: fresh start — dismissals are wiped too.
    await clearFlaggedComments();
    expect(await getDismissedKeys()).toHaveLength(0);
  });

  it('filters flagged comments by platform and search query and bulk-dismisses in one call', async () => {
    const { dismissFlaggedComments } = await import('../../src/sidepanel/flagStore');
    const saved1 = await recordFlaggedComment(sampleComment1);
    const saved2 = await recordFlaggedComment(sampleComment2);
    const all = [saved1!, saved2!];

    expect(filterFlaggedComments(all, { platform: 'instagram' })).toHaveLength(1);
    expect(filterFlaggedComments(all, { query: saved1!.author.toLowerCase() })).toHaveLength(1);
    expect(filterFlaggedComments(all, { query: 'nonexistent-needle' })).toHaveLength(0);

    const dismissedCount = await dismissFlaggedComments([saved1!.id, saved2!.id]);
    expect(dismissedCount).toBe(2);
    expect(await getFlaggedComments()).toHaveLength(0);
    expect(await getDismissedKeys()).toHaveLength(2);
  });
});

