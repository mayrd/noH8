import { createDebouncedScan } from './adapters/observeDom';

/**
 * Pure, dependency-injected SPA lifecycle helpers for the content script.
 *
 * Social platforms (YouTube, Instagram, Facebook, TikTok) navigate between
 * videos/posts via client-side routing and hydrate comment composers lazily
 * inside shadow roots when clicked. These helpers let the content script
 * react to route transitions and composer focus events without polling.
 */

export interface EventTargetLike {
  addEventListener(type: string, listener: () => void): void;
  removeEventListener?(type: string, listener: () => void): void;
  location?: { href?: string };
}

export interface CleanupDocLike {
  querySelectorAll(selector: string): ArrayLike<{
    remove?: () => void;
    removeAttribute?: (name: string) => void;
    dataset?: Record<string, string | undefined>;
  }>;
}

const NAV_EVENTS = ['yt-navigate-finish', 'popstate', 'hashchange'] as const;

/**
 * Subscribe to client-side SPA navigation events and invoke `onNavigate`
 * whenever the route changes. Returns an unsubscribe callback.
 */
export function watchSpaNavigation(
  win: EventTargetLike | null | undefined,
  onNavigate: () => void
): () => void {
  if (!win || typeof win.addEventListener !== 'function') {
    return () => {};
  }

  let lastHref = win.location?.href ?? '';
  const handleEvent = (): void => {
    const currentHref = win.location?.href ?? '';
    if (currentHref !== lastHref || currentHref === '') {
      lastHref = currentHref;
      onNavigate();
    }
  };

  for (const eventName of NAV_EVENTS) {
    win.addEventListener(eventName, handleEvent);
  }

  return () => {
    for (const eventName of NAV_EVENTS) {
      win.removeEventListener?.(eventName, handleEvent);
    }
  };
}

/**
 * Watch `focusin` events on the document so clicking into a lazily hydrated
 * comment composer (e.g. YouTube's `#simplebox-placeholder` expanding into
 * `ytd-commentbox`) immediately triggers composer discovery.
 */
export function watchComposerFocus(
  doc: EventTargetLike | null | undefined,
  onFocus: () => void,
  delayMs = 120
): () => void {
  if (!doc || typeof doc.addEventListener !== 'function') {
    return () => {};
  }

  const debounced = createDebouncedScan(onFocus, delayMs);
  doc.addEventListener('focusin', debounced.trigger);

  return () => {
    debounced.cancel();
    doc.removeEventListener?.('focusin', debounced.trigger);
  };
}

/**
 * Remove all injected draft-review buttons and notes from the page and reset
 * composer markers so re-enabling draft review in Settings can re-attach them.
 */
export function removeDraftReviewButtons(doc: CleanupDocLike | null | undefined): void {
  if (!doc || typeof doc.querySelectorAll !== 'function') return;

  for (const el of Array.from(
    doc.querySelectorAll('[data-noh8-draft-rainbow], [data-noh8-draft-empty]')
  )) {
    el.remove?.();
  }
  for (const composer of Array.from(doc.querySelectorAll('[data-noh8-draft]'))) {
    composer.removeAttribute?.('data-noh8-draft');
    if (composer.dataset) {
      delete composer.dataset['noh8DraftButton'];
    }
  }
}
