// @vitest-environment jsdom
import { describe, test, expect, beforeEach } from 'vitest';
import YouTubeAdapter from '../../src/content/adapters/youtubeAdapter';
import InstagramAdapter from '../../src/content/adapters/instagramAdapter';
import FacebookAdapter from '../../src/content/adapters/facebookAdapter';
import TikTokAdapter from '../../src/content/adapters/tiktokAdapter';
import { renderCommentControls, renderDraftReviewButton } from '../../src/content/ui/commentUi';
import { asUiDocument, asUiWindow } from '../../src/shared/domBridge';
import { queryOne } from '../../src/content/adapters/selectorStrategy';
import {
  loadFixtureIntoDocument,
  mockAnalyze,
  waitForObserverFlush,
} from './domHarness';

describe('Real-DOM platform fixture integration', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  test('YouTube: shadow-DOM view-models, reply context, rainbow anchor, modal Escape, and #contenteditable-root draft', async () => {
    loadFixtureIntoDocument('youtube.html');
    // Verify shadow DOM really hides #content-text from plain document queries.
    expect(document.querySelectorAll('#content-text').length).toBe(0);

    const adapter = new YouTubeAdapter();
    const observed: Array<{ id: string; author: string; text: string; parentText?: string; depth?: number }> = [];
    adapter.observe((fresh) => {
      for (const c of fresh) observed.push(c);
    });
    expect(observed).toHaveLength(3);
    expect(new Set(observed.map((c) => c.id)).size).toBe(3);
    expect(observed[0]).toMatchObject({
      author: '@yt_parent',
      text: 'Great breakdown of the topic!',
    });
    expect(observed[1]).toMatchObject({
      author: '@yt_reply',
      text: 'You are an idiot and everyone hates you',
      parentText: 'Great breakdown of the topic!',
      depth: 1,
    });
    expect(observed[2]).toMatchObject({
      author: '@yt_second',
      text: 'Thanks for sharing this perspective.',
    });

    // Render rainbow button anchored inside open shadow root next to #reply-button for all 3 comments.
    const uiDoc = asUiDocument(document);
    const uiWin = asUiWindow(window);
    const comments = adapter.extractComments();
    expect(comments).toHaveLength(3);
    for (const comment of comments) {
      renderCommentControls({
        container: comment.elementRef!,
        comment,
        analysis: mockAnalyze(comment.text),
        doc: uiDoc,
        windowRef: uiWin,
        heartButtonSelector: adapter.commentAnchorSelector,
      });
      expect(queryOne(comment.elementRef!, '[data-noh8-rainbow="true"]')).not.toBeNull();
    }

    const rainbowBtn = queryOne(comments[1].elementRef!, '[data-noh8-rainbow="true"]');
    expect(rainbowBtn).not.toBeNull();
    rainbowBtn?.click?.();
    const modal = document.querySelector('[data-noh8-modal="true"]');
    expect(modal).not.toBeNull();

    // Escape closes the modal.
    const overlay = document.querySelector('[data-noh8-modal-overlay="true"]')!;
    overlay.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.querySelector('[data-noh8-modal="true"]')).toBeNull();

    // Composer discovery & draft review on #contenteditable-root.
    const composers = adapter.extractComposers();
    expect(composers).toHaveLength(1);
    renderDraftReviewButton({
      textarea: composers[0],
      platform: 'youtube',
      doc: uiDoc,
      windowRef: uiWin,
      analyze: async ({ text }) => mockAnalyze(text),
    });
    const draftBtn = document.querySelector<HTMLButtonElement>('[data-noh8-draft-rainbow="true"]');
    expect(draftBtn).not.toBeNull();

    // Empty click shows empty-draft note, no modal.
    draftBtn!.click();
    expect(document.querySelector('[data-noh8-draft-empty="true"]')).not.toBeNull();
    expect(document.querySelector('[data-noh8-modal="true"]')).toBeNull();

    // Typed flagged draft opens modal with pre-post warning banner and no Report button.
    const rootComposer = document.querySelector<HTMLElement>('#contenteditable-root')!;
    rootComposer.textContent = 'You are an idiot';
    draftBtn!.click();
    await waitForObserverFlush(20);
    expect(document.querySelector('[data-noh8-draft-warning="true"]')).not.toBeNull();
    expect(document.querySelector('[data-noh8-report]')).toBeNull();
    expect(draftBtn!.getAttribute('data-noh8-draft-flagged')).toBe('true');
  });

  test('Instagram: skips author span[dir=auto], anchors to Like button, and ignores unrelated textarea', () => {
    loadFixtureIntoDocument('instagram.html');

    const adapter = new InstagramAdapter();
    const comments = adapter.extractComments();
    expect(comments).toHaveLength(2);
    expect(comments[0]).toMatchObject({
      author: 'alex_ig',
      text: 'Love this photo so much!',
    });
    expect(comments[1]).toMatchObject({
      author: 'troll_ig',
      text: 'Nobody asked you, go away loser',
      parentText: 'Love this photo so much!',
      depth: 1,
    });

    // Only the comment form textarea is matched — Search messages textarea is ignored.
    const composers = adapter.extractComposers();
    expect(composers).toHaveLength(1);
    expect(composers[0].getAttribute?.('placeholder')).toBe('Add a comment...');

    renderCommentControls({
      container: comments[0].elementRef!,
      comment: comments[0],
      analysis: mockAnalyze(comments[0].text),
      doc: asUiDocument(document),
      windowRef: asUiWindow(window),
      heartButtonSelector: adapter.commentAnchorSelector,
    });
    expect(document.querySelectorAll('[data-noh8-rainbow="true"]').length).toBe(1);
  });

  test('Instagram: anchors compact rainbow button after modern localized heart SVG wrapper', () => {
    document.body.innerHTML = `
      <ul role="list">
        <li role="contentinfo" dir="auto">
          <a href="/de_user/"><span dir="auto">de_user</span></a>
          <span dir="auto">Sehr cooler Beitrag!</span>
          <div role="button"><svg aria-label="Gefällt mir" height="12" width="12"></svg></div>
        </li>
      </ul>
    `;

    const adapter = new InstagramAdapter();
    const comments = adapter.extractComments();
    expect(comments).toHaveLength(1);

    renderCommentControls({
      container: comments[0].elementRef!,
      comment: comments[0],
      analysis: mockAnalyze(comments[0].text),
      doc: asUiDocument(document),
      windowRef: asUiWindow(window),
      heartButtonSelector: adapter.commentAnchorSelector,
    });

    const heartWrapper = document.querySelector<HTMLElement>('div[role="button"]')!;
    const rainbowBtn = document.querySelector<HTMLButtonElement>('[data-noh8-rainbow="true"]')!;
    expect(rainbowBtn).not.toBeNull();
    expect(heartWrapper.nextSibling).toBe(rainbowBtn);
    expect(heartWrapper.contains(rainbowBtn)).toBe(false);
    expect(rainbowBtn.style.width).toBe('16px');
    expect(rainbowBtn.style.height).toBe('16px');
    expect(rainbowBtn.style.fontSize).toBe('12px');
    expect(rainbowBtn.style.background).toBe('transparent');
  });

  test('Facebook: Comet article comments, nested reply, and Lexical ZWS-empty composer', async () => {
    loadFixtureIntoDocument('facebook.html');

    const adapter = new FacebookAdapter();
    const comments = adapter.extractComments();
    expect(comments).toHaveLength(2);
    expect(comments[0]).toMatchObject({
      author: 'Jamie',
      text: 'This event was super well organized.',
    });
    expect(comments[1]).toMatchObject({
      author: 'Sam',
      text: 'Shut up, you people ruin everything',
      parentText: 'This event was super well organized.',
      depth: 1,
    });

    const composers = adapter.extractComposers();
    expect(composers).toHaveLength(1);
    renderDraftReviewButton({
      textarea: composers[0],
      platform: 'facebook',
      doc: asUiDocument(document),
      windowRef: asUiWindow(window),
      analyze: async ({ text }) => mockAnalyze(text),
    });

    // Lexical editor starts with U+200B (zero-width space) -> treated as empty.
    const draftBtn = document.querySelector<HTMLButtonElement>('[data-noh8-draft-rainbow="true"]')!;
    draftBtn.click();
    await waitForObserverFlush(20);
    expect(document.querySelector('[data-noh8-draft-empty="true"]')).not.toBeNull();
    expect(document.querySelector('[data-noh8-modal="true"]')).toBeNull();
  });

  test('TikTok: multiple level-1 comments get distinct IDs, level-2 replies & sibling authors resolve, and MutationObserver detects new comments', async () => {
    loadFixtureIntoDocument('tiktok.html');

    const adapter = new TikTokAdapter();
    const discovered: string[] = [];
    adapter.observe((fresh) => {
      for (const c of fresh) discovered.push(`${c.author}:${c.text}`);
    });

    expect(discovered).toEqual([
      '@tt_alice:First comment on this video!',
      '@tt_bob:Second comment should not collide on data-e2e',
      '@tt_carol:Replying directly to the thread',
    ]);

    const composers = adapter.extractComposers();
    expect(composers).toHaveLength(1);

    // Dynamically append a new comment and verify real MutationObserver picks it up.
    const row = document.createElement('div');
    row.innerHTML =
      '<a data-e2e="comment-username">@tt_dave</a><p data-e2e="comment-level-1">Dynamically loaded comment</p>';
    document.getElementById('tiktok-comments')!.appendChild(row);

    await waitForObserverFlush(120);
    expect(discovered).toContain('@tt_dave:Dynamically loaded comment');
    expect(discovered).toHaveLength(4);
  });
});
