import { describe, test, expect, vi } from 'vitest';
import YouTubeAdapter from '../../src/content/adapters/youtubeAdapter';
import TikTokAdapter from '../../src/content/adapters/tiktokAdapter';
import FacebookAdapter from '../../src/content/adapters/facebookAdapter';
import InstagramAdapter from '../../src/content/adapters/instagramAdapter';
import { createDebouncedScan, uniqueCommentId } from '../../src/content/adapters/observeDom';
import { renderDraftReviewButton } from '../../src/content/ui/draftReview';
import type { UiDocument, UiElement } from '../../src/shared/uiTypes';
import type { CommentAnalysis } from '../../src/shared/types';

function makeEl(
  textContent: string | null = '',
  opts: Partial<UiElement> & { attrs?: Record<string, string> } = {}
): UiElement {
  const { attrs = {}, ...rest } = opts;
  return {
    textContent,
    getAttribute: (name: string) => attrs[name] ?? null,
    querySelectorAll: () => [],
    ...rest,
  };
}

describe('Comment & draft detection regressions', () => {
  test('YouTube extracts ytd-comment-view-model top-level and reply inside ytd-comment-thread-renderer', () => {
    const thread = makeEl('', { tagName: 'YTD-COMMENT-THREAD-RENDERER' });
    const topModel = makeEl('', {
      tagName: 'YTD-COMMENT-VIEW-MODEL',
      parentNode: thread,
      querySelector: (sel) => (sel === '#author-text' ? makeEl('@alice') : null),
      querySelectorAll: (sel) => (sel === '#content-text' ? [makeEl('Parent video comment')] : []),
    });
    const replyModel = makeEl('', {
      tagName: 'YTD-COMMENT-VIEW-MODEL',
      parentNode: thread,
      querySelector: (sel) => (sel === '#author-text' ? makeEl('@bob') : null),
      querySelectorAll: (sel) => (sel === '#content-text' ? [makeEl('Reply to parent')] : []),
    });
    thread.querySelectorAll = (sel) =>
      sel.includes('ytd-comment-view-model') ? [topModel, replyModel] : [];

    const root = {
      querySelectorAll: (sel: string) => (sel.includes('ytd-comment-thread-renderer') ? [thread] : []),
    };
    const adapter = new YouTubeAdapter({ root });
    const comments = adapter.extractComments();

    expect(comments).toHaveLength(2);
    expect(comments[0].text).toBe('Parent video comment');
    expect(comments[1].text).toBe('Reply to parent');
    expect(comments[1].parentText).toBe('Parent video comment');
    expect(comments[1].depth).toBe(1);
    expect(YouTubeAdapter.commentTextareaSelector).toContain('#contenteditable-root');
  });

  test('TikTok assigns distinct IDs to multiple comment-level-1 elements and resolves sibling authors', () => {
    const parent1 = makeEl('', {
      querySelector: (sel) => (sel.includes('comment-username') ? makeEl('@user1') : null),
    });
    const p1 = makeEl('First TikTok comment', {
      attrs: { 'data-e2e': 'comment-level-1' },
      parentNode: parent1,
    });
    const parent2 = makeEl('', {
      querySelector: (sel) => (sel.includes('comment-username') ? makeEl('@user2') : null),
    });
    const p2 = makeEl('Second TikTok comment', {
      attrs: { 'data-e2e': 'comment-level-1' },
      parentNode: parent2,
    });
    const reply = makeEl('Nested reply', {
      attrs: { 'data-e2e': 'comment-level-2' },
    });

    const root = {
      querySelectorAll: (sel: string) =>
        sel.includes('comment-level-1') && sel.includes('comment-level-2')
          ? [p1, p2, reply]
          : [],
    };
    const adapter = new TikTokAdapter({ root });
    const comments = adapter.extractComments();

    expect(comments).toHaveLength(3);
    expect(new Set(comments.map((c) => c.id)).size).toBe(3);
    expect(comments[0].id).not.toBe('comment-level-1');
    expect(comments[0].author).toBe('@user1');
    expect(comments[1].author).toBe('@user2');
    expect(TikTokAdapter.commentTextareaSelector).toContain('contenteditable="true"');
  });

  test('Facebook primary selectors cover Comet article comments and Lexical contenteditable composers', () => {
    expect(FacebookAdapter.selectors.primary.some((s) => s.includes('role="article"'))).toBe(true);
    expect(FacebookAdapter.commentTextareaSelector).toContain('contenteditable="true"');
  });

  test('Instagram skips author username span[dir="auto"] in favor of the comment body span', () => {
    const authorSpan = makeEl('alex_ig');
    const bodySpan = makeEl('Actual Instagram comment body');
    const item = makeEl('', {
      querySelector: (sel) => (sel.includes('href^="/"') ? authorSpan : null),
      querySelectorAll: (sel) => (sel === 'span[dir="auto"]' ? [authorSpan, bodySpan] : []),
    });
    const root = {
      querySelectorAll: (sel: string) => (sel.includes('contentinfo') ? [item] : []),
    };
    const adapter = new InstagramAdapter({ root });
    const comments = adapter.extractComments();

    expect(comments).toHaveLength(1);
    expect(comments[0].author).toBe('alex_ig');
    expect(comments[0].text).toBe('Actual Instagram comment body');
  });

  test('draftReview treats zero-width-space Lexical content as empty and re-attaches after SPA button removal', async () => {
    const children: UiElement[] = [];
    const handlers: Record<string, Array<() => Promise<void> | void>> = {};
    const makeDomNode = (tag: string): UiElement => {
      const attrs: Record<string, string> = {};
      return {
        tagName: tag.toUpperCase(),
        textContent: '',
        dataset: {},
        style: {},
        setAttribute: (k, v) => {
          attrs[k] = v;
        },
        getAttribute: (k) => attrs[k] ?? null,
        addEventListener: (type, fn) => {
          (handlers[type] ??= []).push(fn as () => void);
        },
        querySelectorAll: () => [],
      };
    };

    const parent: UiElement = {
      textContent: '',
      querySelectorAll: () => [],
      querySelector: (sel) =>
        children.find((c) => {
          if (sel === '[data-noh8-draft-rainbow]') return c.getAttribute?.('data-noh8-draft-rainbow') === 'true';
          if (sel === '[data-noh8-draft-empty]') return c.getAttribute?.('data-noh8-draft-empty') === 'true';
          return false;
        }) ?? null,
      insertBefore: (node) => {
        children.push(node);
      },
    };
    const composer = makeEl('\u200B  ', {
      dataset: {},
      parentNode: parent,
      innerText: '\u200B',
    });
    const doc: UiDocument = {
      createElement: makeDomNode,
      body: makeDomNode('body'),
    };
    const analyze = vi.fn(async (): Promise<CommentAnalysis> => ({
      sentiment: { label: 'neutral', score: 0 },
      isHateSpeech: false,
      hateSpeechScore: 0,
      issues: [],
    }));

    renderDraftReviewButton({ textarea: composer, platform: 'facebook', doc, analyze });
    expect(children.length).toBe(1);

    // Clicking with only zero-width spaces should not call analyze.
    await handlers['click'][0]();
    expect(analyze).not.toHaveBeenCalled();

    // Simulate SPA re-render stripping the injected button while keeping the composer.
    children.length = 0;
    renderDraftReviewButton({ textarea: composer, platform: 'facebook', doc, analyze });
    expect(children.length).toBe(1);
  });

  test('observeDom coalesces debounced scans and suffixes colliding IDs', async () => {
    vi.useFakeTimers();
    const scan = vi.fn();
    const debounced = createDebouncedScan(scan, 50);
    debounced.trigger();
    debounced.trigger();
    debounced.trigger();
    expect(scan).not.toHaveBeenCalled();
    vi.advanceTimersByTime(50);
    expect(scan).toHaveBeenCalledTimes(1);
    vi.useRealTimers();

    const map = new Map<string, UiElement>();
    const el1 = makeEl('lol');
    const el2 = makeEl('lol');
    const id1 = uniqueCommentId('tiktok-abc', el1, map);
    map.set(id1, el1);
    const id2 = uniqueCommentId('tiktok-abc', el2, map);
    expect(id1).toBe('tiktok-abc');
    expect(id2).toBe('tiktok-abc-1');
  });
});
