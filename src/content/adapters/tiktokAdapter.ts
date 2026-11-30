import { BaseAdapter } from './baseAdapter';
import type { CommentData, AnalysisResult } from '../../shared/types';
import { getMatchesForPlatform } from '../platformConfig';
import {
  selectCommentContainers,
  queryAll,
  queryOne,
  type CommentSelectors,
} from './selectorStrategy';
import {
  createDebouncedScan,
  djb2Hash,
  formatPercent,
  uniqueCommentId,
} from './observeDom';

/**
 * Structural DOM interfaces. These keep the adapter decoupled from the real
 * DOM so its logic can be unit tested in Node without jsdom.
 */
import type { UiElement } from '../../shared/uiTypes';

/** Structural element type — single source of truth in shared/uiTypes.ts. */
export type ElementLike = UiElement;

interface RootLike {
  querySelectorAll(selector: string): ElementLike[] | NodeListOf<Element>;
}

interface DocumentLike {
  createElement(tagName: string): ElementLike;
}

type MutationObserverCtor = new (callback: () => void) => {
  observe(target: unknown, options?: unknown): void;
  disconnect(): void;
};

const NoopMutationObserver = class {
  observe(_target: unknown, _options?: unknown): void {}
  disconnect(): void {}
} as MutationObserverCtor;

/**
 * TikTok DOM selector strategy.
 *
 * TikTok renders top-level comments as `<p data-e2e="comment-level-1">` and
 * nested replies as `comment-level-2` / `comment-level-3`. Including all
 * levels in `primary` ensures replies are scanned alongside top-level comments
 * rather than only when level-1 selectors yield nothing.
 */
const COMMENT_PRIMARY_SELECTORS = [
  'p[data-e2e="comment-level-1"]',
  'p[data-e2e="comment-level-2"]',
  'p[data-e2e="comment-level-3"]',
];
const COMMENT_SECONDARY_SELECTORS = [
  'span[data-e2e="comment-level-1"]',
  'span[data-e2e="comment-level-2"]',
  '[data-e2e="comment-item"]',
];

/** Fallback selector used to grab the comment body text. */
const COMMENT_TEXT_SELECTOR = 'span[data-e2e="comment-text"], span[data-e2e="comment-content"]';

/** Selector used to grab the author handle from a comment container or parent. */
const AUTHOR_SELECTOR =
  'a[data-e2e="comment-username"], span[data-e2e="comment-author-username"], a[href^="/@"]';

/**
 * Selector for the comment composer. Modern TikTok web renders a Draft.js /
 * Lexical `contenteditable="true"` editor inside `div[data-e2e="comment-input"]`,
 * alongside legacy textarea variants.
 */
const COMMENT_TEXTAREA_SELECTOR =
  'div[data-e2e="comment-input"] [contenteditable="true"], [data-e2e*="comment"] [contenteditable="true"], textarea[data-e2e*="comment"], div[data-e2e*="comment"] textarea';

interface TikTokAdapterOptions {
  root?: RootLike | null;
  document?: DocumentLike | null;
  MutationObserver?: MutationObserverCtor | null;
}

export default class TikTokAdapter extends BaseAdapter {
  /** Selectors exposed for reuse/customisation and used by the unit tests. */
  static readonly selectors: CommentSelectors = {
    primary: COMMENT_PRIMARY_SELECTORS,
    secondary: COMMENT_SECONDARY_SELECTORS,
  };
  static readonly commentTextSelector = COMMENT_TEXT_SELECTOR;
  static readonly authorSelector = AUTHOR_SELECTOR;

  platformName = 'tiktok' as const;

  /** Selector identifying the comment composer textarea(s). */
  static readonly commentTextareaSelector = COMMENT_TEXTAREA_SELECTOR;
  commentTextareaSelector = TikTokAdapter.commentTextareaSelector;

  /** Domains/pages this adapter parses when opened in the browser. */
  hostPermissions: string[] = getMatchesForPlatform(this.platformName);

  private readonly root: RootLike | null;
  private readonly documentRef: DocumentLike | null;
  private readonly MutationObserverCtor: MutationObserverCtor;
  private readonly hasCustomObserver: boolean;
  private readonly commentElements = new Map<string, ElementLike>();
  private mutationObserver: { disconnect(): void } | null = null;

  constructor(options: TikTokAdapterOptions = {}) {
    super();
    const hasDocument = typeof document !== 'undefined' ? document : null;
    this.root = options.root !== undefined ? options.root : hasDocument;
    this.documentRef = options.document !== undefined ? options.document : hasDocument;
    const globalMO =
      typeof MutationObserver !== 'undefined' ? MutationObserver : NoopMutationObserver;
    this.hasCustomObserver = Boolean(options.MutationObserver);
    this.MutationObserverCtor = options.MutationObserver ?? globalMO;
  }

  private queryAll(item: ElementLike | RootLike, selector: string): ElementLike[] {
    return queryAll(item, selector);
  }

  private resolveAuthor(item: ElementLike): string {
    // Check inside the comment element first, then walk up to 2 ancestor
    // levels because TikTok renders the author link as a sibling of `<p data-e2e="comment-level-1">`.
    let scope: ElementLike | null | undefined = item;
    for (let depth = 0; depth < 3 && scope; depth += 1) {
      const anchor = queryOne(scope, AUTHOR_SELECTOR);
      const name = (anchor?.textContent ?? '').trim();
      if (name) return name;
      scope = scope.parentNode;
    }
    return 'unknown';
  }

  private resolveId(item: ElementLike, author: string, text: string): string {
    // Do NOT use `data-e2e` as an ID: TikTok sets `data-e2e="comment-level-1"`
    // on every top-level comment, which would collapse all comments into one ID.
    const attr = item.getAttribute?.('data-comment-id') || item.getAttribute?.('id');
    if (attr) return attr;
    return uniqueCommentId(`tiktok-${djb2Hash(author + text)}`, item, this.commentElements);
  }

  private parseComment(item: ElementLike): CommentData | null {
    // The container is itself the body text node; fall back to a child node.
    const directText = (item.textContent ?? '').trim();
    const text =
      directText ||
      (this.queryAll(item, COMMENT_TEXT_SELECTOR)
        .map((node) => (node.textContent ?? '').trim())
        .find((candidate) => candidate.length > 0) ?? '');
    if (!text) return null;

    const author = this.resolveAuthor(item);
    const id = this.resolveId(item, author, text);
    this.commentElements.set(id, item);

    return {
      id,
      platform: this.platformName,
      author,
      text,
      elementRef: item,
    };
  }

  /** Parses the TikTok DOM for top-level and nested comments. */
  extractComments(): CommentData[] {
    if (!this.root) return [];

    const items = selectCommentContainers(this.root, TikTokAdapter.selectors);
    const comments: CommentData[] = [];
    for (const item of items) {
      const comment = this.parseComment(item);
      if (comment) comments.push(comment);
    }
    return comments;
  }

  /**
   * List the currently rendered comment composers (L3). Uses the adapter's
   * `commentTextareaSelector` — never a hard-coded selector.
   */
  extractComposers(): ElementLike[] {
    if (!this.root || !this.commentTextareaSelector) return [];
    try {
      return this.queryAll(this.root, this.commentTextareaSelector);
    } catch {
      return [];
    }
  }

  /** Injects a warning banner onto the comment element. */
  injectWarning(commentId: string, result: AnalysisResult): void {
    const target = this.commentElements.get(commentId);
    if (!target || !this.documentRef) return;
    if (this.queryAll(target, '[data-noh8-warning]').length > 0) return;

    const banner = this.documentRef.createElement('div');
    banner.setAttribute?.('data-noh8-warning', 'true');
    banner.setAttribute?.('class', 'noh8-comment-warning noh8-comment-warning--flagged');
    banner.textContent = `⚠ Hate speech detected: ${result.label} (${formatPercent(
      result.score
    )} confidence)`;
    target.appendChild?.(banner);
  }

  /** Watches the DOM for lazy-loaded comment sections. */
  observe(
    onNewCommentsFound: (comments: CommentData[]) => void,
    onComposersFound?: (composers: ElementLike[]) => void
  ): void {
    const seen = new Set<string>();
    const seenComposers = new Set<ElementLike>();

    const scan = (): void => {
      const fresh: CommentData[] = [];
      for (const comment of this.extractComments()) {
        if (seen.has(comment.id)) continue;
        seen.add(comment.id);
        fresh.push(comment);
      }
      if (fresh.length > 0) onNewCommentsFound(fresh);

      if (onComposersFound) {
        const freshComposers = this.extractComposers().filter((el) => !seenComposers.has(el));
        for (const el of freshComposers) seenComposers.add(el);
        if (freshComposers.length > 0) onComposersFound(freshComposers);
      }
    };

    // Report anything already rendered on first boot.
    scan();

    const debounced = createDebouncedScan(scan, this.hasCustomObserver ? 0 : 80);
    const observer = new this.MutationObserverCtor(debounced.trigger);
    this.mutationObserver = observer;
    if (this.root) {
      observer.observe(this.root, { childList: true, subtree: true });
    }
  }
}
