import { describe, test, expect, vi } from 'vitest';
import {
  watchSpaNavigation,
  watchComposerFocus,
  removeDraftReviewButtons,
} from '../../src/content/spaLifecycle';
import { renderDraftReviewButton } from '../../src/content/ui/draftReview';
import type { UiDocument, UiElement } from '../../src/shared/uiTypes';
import type { CommentAnalysis } from '../../src/shared/types';

describe('spaLifecycle & live draft check', () => {
  test('watchSpaNavigation fires when URL changes on yt-navigate-finish or popstate', () => {
    const listeners: Record<string, Array<() => void>> = {};
    const win = {
      location: { href: 'https://www.youtube.com/watch?v=1' },
      addEventListener: (type: string, fn: () => void) => {
        (listeners[type] ??= []).push(fn);
      },
      removeEventListener: (type: string, fn: () => void) => {
        listeners[type] = (listeners[type] ?? []).filter((f) => f !== fn);
      },
    };
    const onNavigate = vi.fn();
    const unsub = watchSpaNavigation(win, onNavigate);

    // Same URL should not fire
    listeners['yt-navigate-finish'].forEach((fn) => fn());
    expect(onNavigate).not.toHaveBeenCalled();

    // New URL fires once
    win.location.href = 'https://www.youtube.com/watch?v=2';
    listeners['yt-navigate-finish'].forEach((fn) => fn());
    expect(onNavigate).toHaveBeenCalledTimes(1);

    // Unsubscribe detaches listeners
    unsub();
    win.location.href = 'https://www.youtube.com/watch?v=3';
    listeners['popstate'].forEach((fn) => fn());
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });

  test('watchComposerFocus debounces focusin bursts and cancels on unsubscribe', () => {
    vi.useFakeTimers();
    const listeners: Record<string, Array<() => void>> = {};
    const doc = {
      addEventListener: (type: string, fn: () => void) => {
        (listeners[type] ??= []).push(fn);
      },
      removeEventListener: (type: string, fn: () => void) => {
        listeners[type] = (listeners[type] ?? []).filter((f) => f !== fn);
      },
    };
    const onFocus = vi.fn();
    const unsub = watchComposerFocus(doc, onFocus, 100);

    listeners['focusin'].forEach((fn) => fn());
    listeners['focusin'].forEach((fn) => fn());
    vi.advanceTimersByTime(100);
    expect(onFocus).toHaveBeenCalledTimes(1);

    unsub();
    listeners['focusin'].forEach((fn) => fn());
    vi.advanceTimersByTime(100);
    expect(onFocus).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  test('removeDraftReviewButtons removes injected buttons/notes and clears composer flags', () => {
    const removeBtn = vi.fn();
    const removeAttr = vi.fn();
    const composer = {
      removeAttribute: removeAttr,
      dataset: { noh8DraftButton: 'true' } as Record<string, string | undefined>,
    };
    const doc = {
      querySelectorAll: (sel: string) =>
        sel.includes('rainbow') ? [{ remove: removeBtn }] : [composer],
    };

    removeDraftReviewButtons(doc);
    expect(removeBtn).toHaveBeenCalledTimes(1);
    expect(removeAttr).toHaveBeenCalledWith('data-noh8-draft');
    expect(composer.dataset.noh8DraftButton).toBeUndefined();
  });

  test('draftReview updates flagged state live after debounced input without opening modal', async () => {
    vi.useFakeTimers();
    const children: UiElement[] = [];
    const inputHandlers: Array<() => void> = [];
    const attrsByEl = new WeakMap<UiElement, Record<string, string>>();

    const makeNode = (): UiElement => {
      const attrs: Record<string, string> = {};
      const node: UiElement = {
        textContent: '',
        dataset: {},
        style: {},
        setAttribute: (k, v) => {
          attrs[k] = v;
        },
        getAttribute: (k) => attrs[k] ?? null,
        querySelectorAll: () => [],
      };
      attrsByEl.set(node, attrs);
      return node;
    };

    const parent: UiElement = {
      textContent: '',
      querySelectorAll: () => [],
      querySelector: () => null,
      insertBefore: (node) => {
        children.push(node);
      },
    };
    const composer: UiElement = {
      textContent: '',
      value: 'I hate everyone here',
      dataset: {},
      parentNode: parent,
      addEventListener: (type, fn) => {
        if (type === 'input') inputHandlers.push(fn as () => void);
      },
      querySelectorAll: () => [],
    };
    const body = makeNode();
    const appendBody = vi.fn();
    body.appendChild = appendBody;
    const doc: UiDocument = { createElement: makeNode, body };

    const analyze = vi.fn(async (): Promise<CommentAnalysis> => ({
      sentiment: { label: 'negative', score: -0.9 },
      isHateSpeech: true,
      hateSpeechScore: 0.94,
      issues: [],
    }));

    renderDraftReviewButton({ textarea: composer, platform: 'youtube', doc, analyze });
    appendBody.mockClear();
    const btn = children[0];
    expect(btn.dataset?.['noh8DraftFlagged']).toBe('false');

    inputHandlers.forEach((fn) => fn());
    await vi.advanceTimersByTimeAsync(600);

    expect(analyze).toHaveBeenCalledWith({ id: 'draft-youtube', text: 'I hate everyone here' });
    expect(btn.dataset?.['noh8DraftFlagged']).toBe('true');
    // Modal was NOT opened by live typing
    expect(appendBody).not.toHaveBeenCalled();

    // Clearing the composer resets flagged state immediately
    composer.value = '';
    inputHandlers.forEach((fn) => fn());
    expect(btn.dataset?.['noh8DraftFlagged']).toBe('false');

    vi.useRealTimers();
  });
});
