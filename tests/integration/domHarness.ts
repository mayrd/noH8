import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { CommentAnalysis } from '../../src/shared/types';

/**
 * Load a saved platform HTML fixture into `document.body` and hydrate any
 * `<template data-shadow="open">` nodes into genuine open `ShadowRoot` trees.
 */
export function loadFixtureIntoDocument(fixtureName: string): void {
  const fixturePath = resolve(import.meta.dirname, '..', 'fixtures', fixtureName);
  const html = readFileSync(fixturePath, 'utf8');
  document.body.innerHTML = html;

  const templates = Array.from(document.querySelectorAll('template[data-shadow="open"]'));
  for (const tpl of templates) {
    const host = tpl.parentElement;
    if (!host) continue;
    const shadow = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
    shadow.appendChild((tpl as HTMLTemplateElement).content.cloneNode(true));
    tpl.remove();
  }
}

/** Deterministic stub analyzer for integration tests (flags hate/idiot/loser/ruin). */
export function mockAnalyze(text: string): CommentAnalysis {
  const flagged = /\b(hate|idiot|loser|ruin|shut up)\b/i.test(text);
  return {
    sentiment: {
      label: flagged ? 'negative' : 'positive',
      score: flagged ? -0.85 : 0.7,
    },
    isHateSpeech: flagged,
    hateSpeechScore: flagged ? 0.91 : 0.05,
    issues: flagged
      ? [{ id: 'hate_speech', label: 'Hate Speech', description: 'Flagged by test stub' }]
      : [],
  };
}

/** Wait for real MutationObserver + 80ms debounce window to settle. */
export async function waitForObserverFlush(ms = 120): Promise<void> {
  await new Promise((resolveTimer) => setTimeout(resolveTimer, ms));
}
