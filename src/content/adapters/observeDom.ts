import type { ElementLike } from './selectorStrategy';

/**
 * Shared adapter helpers for DOM observation debouncing, collision-safe
 * comment IDs, and hashing. Kept pure and dependency-injected so every
 * platform adapter stays concise and testable without jsdom.
 */

/** Deterministic djb2 hash formatted as base-36 for fallback comment IDs. */
export function djb2Hash(input: string): string {
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 33) ^ input.charCodeAt(i);
  }
  return (hash >>> 0).toString(36);
}

/**
 * Return a unique comment ID for `item` given a `base` ID.
 *
 * Hash collisions (e.g. multiple identical "lol" comments from the same author
 * on a busy thread) previously collapsed distinct comments into one ID so
 * `observe()` deduplication dropped them. Appending a per-element counter on
 * collision guarantees every distinct DOM element receives its own ID.
 */
export function uniqueCommentId(
  base: string,
  item: ElementLike,
  elements: Map<string, ElementLike>
): string {
  if (!elements.has(base) || elements.get(base) === item) {
    return base;
  }
  let n = 1;
  while (elements.has(`${base}-${n}`) && elements.get(`${base}-${n}`) !== item) {
    n += 1;
  }
  return `${base}-${n}`;
}

/** Format a [0, 1] confidence score as a rounded percentage string. */
export function formatPercent(score: number): string {
  return `${Math.round(Math.min(1, Math.max(0, score)) * 100)}%`;
}

export interface DebouncedScan {
  trigger: () => void;
  cancel: () => void;
}

/**
 * Coalesce bursts of `MutationObserver` callbacks into a single DOM scan.
 *
 * When `delayMs <= 0` (e.g. unit tests injecting a synchronous fake
 * `MutationObserver`), `trigger()` invokes `scan` synchronously so test
 * assertions remain deterministic without fake timers.
 */
export function createDebouncedScan(
  scan: () => void,
  delayMs = 80
): DebouncedScan {
  if (delayMs <= 0 || typeof setTimeout !== 'function') {
    return { trigger: scan, cancel: () => {} };
  }

  let timer: ReturnType<typeof setTimeout> | null = null;
  return {
    trigger: () => {
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        scan();
      }, delayMs);
    },
    cancel: () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    },
  };
}
