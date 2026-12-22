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
 * DOM so its logic can be unit tested in Node without jsdom. The real DOM
 * (`Element`, `Document`, `MutationObserver`) satisfies them structurally.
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
 * Instagram DOM selector strategy.
 *
 * Instagram obfuscates its class names and frequently re-ships, so we lean on
 * structural + `role`/`dir` attributes rather than class names.
 */
const SIG_ROLE_CONTENTINFO = 'li[role="contentinfo"][dir]';
const SIG_FEED_LIST_ITEM = 'div[role="article"] ul li[dir]';
const SIG_MODAL_LIST_ITEM = 'div[role="dialog"] ul[role="list"] > li';
const SIG_ARTICLE_LIST_ITEM = 'article ul li';

/** Primary selectors tried first when locating comment containers. */
const COMMENT_PRIMARY_SELECTORS = [SIG_ROLE_CONTENTINFO];
/** Fallback selectors tried (only) when the primary selectors yield nothing. */
const COMMENT_SECONDARY_SELECTORS = [
  SIG_FEED_LIST_ITEM,
  SIG_MODAL_LIST_ITEM,
  SIG_ARTICLE_LIST_ITEM,
];

/** Selector used to grab the author handle from a comment container. */
const AUTHOR_SELECTOR =
  'a[href^="/"], a[href^="https://www.instagram.com/"], span[dir="auto"]';

/**
 * Instagram renders each comment's heart/like control either as a labelled
 * `<button>` / `[role="button"]` or (in modern web builds) as an unlabelled
 * `[role="button"]` wrapping a 12×12 `<svg>` with a localized `aria-label`
 * (e.g. "Like"/"Unlike" in English, "Gefällt mir" in German). Trying direct
 * button labels first, then `:has(svg[...])` variants, and finally the
 * locale-independent 12px heart SVG keeps anchoring reliable across locales.
 */
const HEART_BUTTON_SELECTOR = [
  'button[aria-label*="like" i]',
  '[role="button"][aria-label*="like" i]',
  'button:has(svg[aria-label*="like" i])',
  '[role="button"]:has(svg[aria-label*="like" i])',
  'button[aria-label*="gefällt mir" i]',
  '[role="button"][aria-label*="gefällt mir" i]',
  'button:has(svg[aria-label*="gefällt mir" i])',
  '[role="button"]:has(svg[aria-label*="gefällt mir" i])',
  'button:has(svg[height="12"])',
  '[role="button"]:has(svg[height="12"])',
].join(', ');

/**
 * Selector for the comment composer. Scoped to comment placeholders/aria-labels
 * and form composers so unrelated textareas (e.g. DM or bio inputs) aren't
 * decorated.
 */
const COMMENT_TEXTAREA_SELECTOR =
  'textarea[placeholder*="comment" i], textarea[aria-label*="comment" i], form textarea, form [role="textbox"][contenteditable="true"]';

interface InstagramAdapterOptions {
  root?: RootLike | null;
  document?: DocumentLike | null;
  MutationObserver?: MutationObserverCtor | null;
}

export default class InstagramAdapter extends BaseAdapter {
  /** Selectors exposed for reuse/customisation and used by the unit tests. */
  static readonly selectors: CommentSelectors = {
    primary: COMMENT_PRIMARY_SELECTORS,
    secondary: COMMENT_SECONDARY_SELECTORS,
  };
  static readonly commentTextSelector = 'span[dir="auto"]';
  static readonly authorSelector = AUTHOR_SELECTOR;
  static readonly heartButtonSelector = HEART_BUTTON_SELECTOR;
  commentAnchorSelector = InstagramAdapter.heartButtonSelector;

  platformName = 'instagram' as const;

  /** Selector identifying the comment composer textarea(s). */
  static readonly commentTextareaSelector = COMMENT_TEXTAREA_SELECTOR;
  commentTextareaSelector = InstagramAdapter.commentTextareaSelector;

  /** Domains/pages this adapter parses when opened in the browser. */
  hostPermissions: string[] = getMatchesForPlatform(this.platformName);

  private readonly root: RootLike | null;
  private readonly documentRef: DocumentLike | null;
  private readonly MutationObserverCtor: MutationObserverCtor;
  private readonly hasCustomObserver: boolean;
  private readonly commentElements = new Map<string, ElementLike>();
  /** (M14) Already-parsed comments keyed by element, for reply-context resolution. */
  private readonly parsedByElement = new Map<ElementLike, ParsedCommentInfo>();
  private mutationObserver: { disconnect(): void } | null = null;

  constructor(options: InstagramAdapterOptions = {}) {
    super();
    const hasDocument = typeof document !== 'undefined' ? document : null;
    this.root = options.root !== undefined ? options.root : hasDocument;
    this.documentRef = options.document !== undefined ? options.document : hasDocument;
    const globalMO =
      typeof MutationObserver !== 'undefined' ? MutationObserver : NoopMutationObserver;
    this.hasCustomObserver = Boolean(options.MutationObserver);
    this.MutationObserverCtor = options.MutationObserver ?? globalMO;
  }

  private queryAll(el: RootLike | ElementLike, selector: string): ElementLike[] {
    return queryAll(el, selector);
  }

  private resolveAuthor(item: ElementLike): string {
    const anchor = queryOne(item, AUTHOR_SELECTOR);
    return (anchor?.textContent ?? '').trim() || 'unknown';
  }

  private resolveId(item: ElementLike, author: string, text: string): string {
    const attr =
      item.getAttribute?.('id') || item.getAttribute?.('data-comment-id');
    if (attr) return attr;
    return uniqueCommentId(`instagram-${djb2Hash(author + text)}`, item, this.commentElements);
  }

  private parseComment(item: ElementLike): CommentData | null {
    const author = this.resolveAuthor(item);
    const candidates = this.queryAll(item, InstagramAdapter.commentTextSelector)
      .map((node) => (node.textContent ?? '').trim())
      .filter((candidate) => candidate.length > 0);
    // Prefer the first span whose text isn't the author username itself —
    // Instagram renders the author handle in an earlier `span[dir="auto"]`.
    const text =
      candidates.find((candidate) => candidate !== author) ?? candidates[0] ?? '';
    if (!text) return null;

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

  /** Parses the Instagram DOM for top-level and nested comments. */
  extractComments(): CommentData[] {
    if (!this.root) return [];

    const items = selectCommentContainers(this.root, InstagramAdapter.selectors);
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
    banner.setAttribute?.(
      'class',
      'noh8-comment-warning noh8-comment-warning--flagged'
    );
    banner.textContent = `⚠ Hate speech detected: ${result.label} (${formatPercent(
      result.score
    )} confidence)`;
    target.appendChild?.(banner);
  }

  /** Watches the DOM for infinite scroll / dynamically added comments. */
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