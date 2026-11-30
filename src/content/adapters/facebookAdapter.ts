import { BaseAdapter } from './baseAdapter';
import type { CommentData, AnalysisResult } from '../../shared/types';
import { getMatchesForPlatform } from '../platformConfig';
import {
  selectCommentContainers,
  queryAll,
  queryOne,
  type CommentSelectors,
} from './selectorStrategy';
import { findParsedAncestor, type ParsedCommentInfo } from './replyContext';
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
 * Facebook DOM selector strategy.
 *
 * Facebook obfuscates its class names aggressively, so we lean on structural
 * `role` + `aria-label` attributes instead of hashed class names. Legacy builds
 * expose `div[role="comment"]`, while modern Comet renders comments/replies as
 * `div[role="article"][aria-label*="Comment" i]` / `Reply`.
 */
const COMMENT_PRIMARY_SELECTORS = [
  'div[role="comment"]',
  'div[role="article"][aria-label*="Comment" i]',
  'div[role="article"][aria-label*="Reply" i]',
];
const COMMENT_SECONDARY_SELECTORS = ['div[role="article"] ul div[dir]'];

/** Selector used to grab the comment body text. */
const COMMENT_TEXT_SELECTOR = 'div[dir="auto"]';

/**
 * Facebook's modern comment composer is a Lexical `contenteditable="true"`
 * element with `role="textbox"` and a comment/reply `aria-label`. Keep the
 * legacy `textarea` variant as a fallback.
 */
const COMMENT_TEXTAREA_SELECTOR =
  'div[contenteditable="true"][role="textbox"][aria-label*="comment" i], div[contenteditable="true"][role="textbox"][aria-label*="reply" i], form [contenteditable="true"][role="textbox"], div[role="comment"] textarea';

/** Selector used to grab the author handle from a comment container. */
const AUTHOR_SELECTOR = 'a[role="link"], h4, a[href*="="]';

interface FacebookAdapterOptions {
  root?: RootLike | null;
  document?: DocumentLike | null;
  MutationObserver?: MutationObserverCtor | null;
}

export default class FacebookAdapter extends BaseAdapter {
  /** Selectors exposed for reuse/customisation and used by the unit tests. */
  static readonly selectors: CommentSelectors = {
    primary: COMMENT_PRIMARY_SELECTORS,
    secondary: COMMENT_SECONDARY_SELECTORS,
  };
  static readonly commentTextSelector = COMMENT_TEXT_SELECTOR;
  static readonly authorSelector = AUTHOR_SELECTOR;

  platformName = 'facebook' as const;

  /** Domains/pages this adapter parses when opened in the browser. */
  hostPermissions: string[] = getMatchesForPlatform(this.platformName);

  /** Selector identifying the comment composer textarea(s). */
  static readonly commentTextareaSelector = COMMENT_TEXTAREA_SELECTOR;
  commentTextareaSelector = FacebookAdapter.commentTextareaSelector;

  private readonly root: RootLike | null;
  private readonly documentRef: DocumentLike | null;
  private readonly MutationObserverCtor: MutationObserverCtor;
  private readonly hasCustomObserver: boolean;
  private readonly commentElements = new Map<string, ElementLike>();
  /** (M14) Already-parsed comments keyed by element, for reply-context resolution. */
  private readonly parsedByElement = new Map<ElementLike, ParsedCommentInfo>();
  private mutationObserver: { disconnect(): void } | null = null;

  constructor(options: FacebookAdapterOptions = {}) {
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
    const anchor = queryOne(item, AUTHOR_SELECTOR);
    return (anchor?.textContent ?? '').trim() || 'unknown';
  }

  private resolveId(item: ElementLike, author: string, text: string): string {
    const attr = item.getAttribute?.('data-commentid') || item.getAttribute?.('id');
    if (attr) return attr;
    return uniqueCommentId(`facebook-${djb2Hash(author + text)}`, item, this.commentElements);
  }

  private parseComment(item: ElementLike): CommentData | null {
    const text =
      this.queryAll(item, COMMENT_TEXT_SELECTOR)
        .map((node) => (node.textContent ?? '').trim())
        .find((candidate) => candidate.length > 0) ?? '';
    if (!text) return null;

    const author = this.resolveAuthor(item);
    const id = this.resolveId(item, author, text);
    this.commentElements.set(id, item);

    const parent = findParsedAncestor(item, this.parsedByElement);
    const depth = parent ? parent.depth + 1 : undefined;
    this.parsedByElement.set(item, { id, text, depth: depth ?? 0 });

    return {
      id,
      platform: this.platformName,
      author,
      text,
      ...(parent ? { parentId: parent.id, parentText: parent.text, depth } : {}),
      elementRef: item,
    };
  }

  /** Parses the Facebook DOM for top-level and nested comments. */
  extractComments(): CommentData[] {
    if (!this.root) return [];

    const items = selectCommentContainers(this.root, FacebookAdapter.selectors);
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

  /** Watches the DOM for dynamic thread expansion. */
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
