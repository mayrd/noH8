import type { CommentData } from '../../shared/types';
import { t } from '../../shared/i18n';
import { buildReportUrl } from './reportHelper';
import {
  RAINBOW_GRADIENT,
  type ModalOptions,
  type UiElement,
} from './uiTypes';
import {
  append,
  styles,
  renderDraftWarning,
  renderSentimentSection,
  renderHateSpeechSection,
  renderConsensusSection,
  renderIssuesSection,
  renderReportSection,
  renderDraftPrivacyNote,
} from './analysisModalSections';

/**
 * Destination for the modal's "Report on <Platform>" action.
 *
 * Delegates to the per-platform `buildReportUrl` helper in `reportHelper.ts`.
 */
export function buildCommentReportUrl(
  comment: Pick<CommentData, 'id' | 'platform'>
): string {
  return buildReportUrl(comment.platform, comment);
}

/**
 * Close a modal overlay and return keyboard focus to the element that opened
 * it (M15 accessibility).
 */
export function closeModal(overlay: UiElement, trigger?: UiElement): void {
  overlay.remove?.();
  if (trigger?.focus) trigger.focus();
}

/**
 * Build the modal overlay that explains a comment's analysis. Returns the
 * overlay so callers/tests can keep a reference to it.
 *
 * Accessibility (M15): the card is `role="dialog"` + `aria-modal`, receives
 * keyboard focus when opened, `Escape` closes it, and focus returns to the
 * `trigger` on any close path.
 */
export function openAnalysisModal(options: ModalOptions): UiElement {
  const { doc, comment, analysis, trigger, clipboard, draftWarning, isDraft } = options;

  const overlay = doc.createElement('div');
  overlay.setAttribute?.('data-noh8-modal-overlay', 'true');
  if (overlay.dataset) overlay.dataset['noh8ModalOverlay'] = 'true';
  styles(overlay, {
    position: 'fixed',
    inset: '0',
    zIndex: '2147483000',
    background: 'rgba(20, 20, 20, 0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  });

  const card = doc.createElement('div');
  card.setAttribute?.('data-noh8-modal', 'true');
  if (card.dataset) card.dataset['noh8Modal'] = 'true';
  card.setAttribute?.('role', 'dialog');
  card.setAttribute?.('aria-modal', 'true');
  card.setAttribute?.('aria-label', t('modal.ariaLabel'));
  card.setAttribute?.('tabindex', '-1');
  styles(card, {
    position: 'relative',
    maxWidth: '420px',
    width: '100%',
    maxHeight: '80vh',
    overflowY: 'auto',
    background: '#ffffff',
    color: '#1a1a1a',
    borderRadius: '16px',
    padding: '20px',
    boxShadow: '0 12px 40px rgba(0,0,0,0.35)',
    textAlign: 'left',
    fontSize: '14px',
    lineHeight: '1.5',
  });

  append(overlay, card);

  // Header row
  const header = doc.createElement('div');
  styles(header, {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    marginBottom: '12px',
  });

  const title = doc.createElement('span');
  title.textContent = t('modal.title');
  styles(title, {
    fontWeight: '700',
    fontSize: '16px',
    backgroundImage: `linear-gradient(90deg, ${RAINBOW_GRADIENT})`,
    WebkitBackgroundClip: 'text',
    backgroundClip: 'text',
    color: 'transparent',
  });
  append(header, title);

  const closeBtn = doc.createElement('button');
  closeBtn.textContent = '✕';
  closeBtn.setAttribute?.('type', 'button');
  closeBtn.setAttribute?.('aria-label', t('modal.close'));
  if (closeBtn.dataset) closeBtn.dataset['noh8Close'] = 'true';
  styles(closeBtn, {
    border: 'none',
    background: '#f1f1f1',
    borderRadius: '999px',
    width: '28px',
    height: '28px',
    cursor: 'pointer',
    fontWeight: '700',
    color: '#333',
  });
  closeBtn.addEventListener?.('click', () => closeModal(overlay, trigger));
  append(header, closeBtn);
  append(card, header);

  if (draftWarning) {
    renderDraftWarning(doc, card, draftWarning);
  }

  renderSentimentSection(doc, card, analysis);
  renderHateSpeechSection(doc, card, analysis);
  renderConsensusSection(doc, card, analysis);
  renderIssuesSection(doc, card, analysis);
  if (isDraft || draftWarning) {
    renderDraftPrivacyNote(doc, card);
  } else {
    renderReportSection(doc, card, comment, analysis, clipboard);
  }

  // Close when clicking the backdrop.
  overlay.addEventListener?.('click', (event) => {
    const target = event as { target?: UiElement };
    if (target && target.target === overlay) closeModal(overlay, trigger);
  });

  // Keyboard path: Escape closes the modal (M15 accessibility). The card
  // receives focus when opened so the keydown event reaches the overlay.
  overlay.addEventListener?.('keydown', (event) => {
    const key = (event as { key?: string } | undefined)?.key;
    if (key === 'Escape') closeModal(overlay, trigger);
  });

  append(doc.body, overlay);
  card.focus?.();
  return overlay;
}
