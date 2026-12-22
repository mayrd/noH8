import type { CommentAnalysis, CommentData } from '../../shared/types';
import { t } from '../../shared/i18n';
import {
  reportActionLabel,
  reportComment,
  type ClipboardSeam,
} from './reportHelper';
import type { UiDocument, UiElement } from './uiTypes';

/** Append a child element to a parent. */
export function append(parent: UiElement, child: UiElement): void {
  parent.appendChild?.(child);
}

/** Apply inline CSS values to a UI element. */
export function styles(el: UiElement, values: Record<string, string>): void {
  if (el.style) Object.assign(el.style, values);
}

/** Append an uppercase section heading to the modal card. */
function appendSectionHeading(doc: UiDocument, card: UiElement, heading: string): void {
  const h = doc.createElement('div');
  h.textContent = heading;
  styles(h, {
    fontWeight: '600',
    fontSize: '13px',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    color: '#555',
    margin: '14px 0 6px',
  });
  append(card, h);
}

/**
 * (L3) Pre-post warning: a flagged own-draft shows an i18n banner above the
 * analysis so the user sees the verdict before posting.
 */
export function renderDraftWarning(
  doc: UiDocument,
  card: UiElement,
  draftWarning: string
): void {
  const warning = doc.createElement('div');
  warning.setAttribute?.('data-noh8-draft-warning', 'true');
  if (warning.dataset) warning.dataset['noh8DraftWarning'] = 'true';
  warning.setAttribute?.('role', 'alert');
  warning.textContent = draftWarning;
  styles(warning, {
    background: '#fff1f1',
    border: '1px solid #f5b5b5',
    borderRadius: '10px',
    padding: '8px 10px',
    marginTop: '10px',
    color: '#b00020',
    fontWeight: '600',
  });
  append(card, warning);
}

/** Render the sentiment score and on-device privacy explanation. */
export function renderSentimentSection(
  doc: UiDocument,
  card: UiElement,
  analysis: CommentAnalysis
): void {
  appendSectionHeading(doc, card, t('modal.section.sentiment'));
  const scorePercent = Math.round(((analysis.sentiment.score + 1) / 2) * 100);
  const sentimentLine = doc.createElement('div');
  sentimentLine.textContent = t('modal.sentiment.line', {
    label: analysis.sentiment.label,
    percent: scorePercent,
  });
  append(card, sentimentLine);

  const scoredBy = doc.createElement('div');
  scoredBy.textContent = t('modal.sentiment.privacy');
  styles(scoredBy, { color: '#666', fontSize: '13px', marginTop: '4px' });
  append(card, scoredBy);
}

/** Render the hate speech verdict line. */
export function renderHateSpeechSection(
  doc: UiDocument,
  card: UiElement,
  analysis: CommentAnalysis
): void {
  appendSectionHeading(doc, card, t('modal.section.hate'));
  const hateLine = doc.createElement('div');
  const hatePercent = Math.round(analysis.hateSpeechScore * 100);
  hateLine.textContent = analysis.isHateSpeech
    ? t('modal.flagged', { percent: hatePercent })
    : t('modal.notFlagged', { percent: hatePercent });
  styles(hateLine, {
    color: analysis.isHateSpeech ? '#b00020' : '#1a7f37',
    fontWeight: '600',
  });
  append(card, hateLine);
}

/**
 * (M17) Multi-model consensus: when the analysis carries per-model verdicts,
 * show each model's own verdict so agreement (or a disagreement) stays
 * inspectable instead of collapsing into a single score.
 */
export function renderConsensusSection(
  doc: UiDocument,
  card: UiElement,
  analysis: CommentAnalysis
): void {
  if (!analysis.perModel || analysis.perModel.length === 0) return;

  appendSectionHeading(doc, card, t('modal.section.consensus'));
  const consensus = doc.createElement('div');
  if (consensus.dataset) consensus.dataset['noh8Consensus'] = 'true';
  styles(consensus, {
    background: '#f7f5ff',
    border: '1px solid #e2d9fb',
    borderRadius: '10px',
    padding: '8px 10px',
    marginBottom: '6px',
  });
  for (const verdict of analysis.perModel) {
    const row = doc.createElement('div');
    const percent = Math.round(verdict.hateSpeechScore * 100);
    row.textContent = t(
      verdict.isHateSpeech ? 'modal.consensus.flagged' : 'modal.consensus.notFlagged',
      { name: verdict.modelName ?? verdict.modelId, percent }
    );
    styles(row, {
      color: verdict.isHateSpeech ? '#b00020' : '#1a7f37',
      fontSize: '13px',
      marginBottom: '2px',
    });
    append(consensus, row);
  }
  append(card, consensus);
}

/** Render the list of detected issues (or the "no issues" confirmation). */
export function renderIssuesSection(
  doc: UiDocument,
  card: UiElement,
  analysis: CommentAnalysis
): void {
  appendSectionHeading(doc, card, t('modal.section.issues'));
  if (analysis.issues.length > 0) {
    for (const detected of analysis.issues) {
      const row = doc.createElement('div');
      styles(row, {
        background: '#fff4f4',
        border: '1px solid #ffd7d7',
        borderRadius: '10px',
        padding: '8px 10px',
        marginBottom: '6px',
      });
      const rowTitle = doc.createElement('div');
      rowTitle.textContent = t('modal.issue.bullet', { label: detected.label });
      styles(rowTitle, { fontWeight: '600', color: '#b00020' });
      append(row, rowTitle);
      const rowDesc = doc.createElement('div');
      rowDesc.textContent = detected.description;
      styles(rowDesc, { color: '#555', fontSize: '13px' });
      append(row, rowDesc);
      append(card, row);
    }
  } else {
    const none = doc.createElement('div');
    none.textContent = t('modal.noIssues');
    styles(none, { color: '#1a7f37' });
    append(card, none);
  }
}

/** Render the report button, async copy-status feedback line, and privacy note. */
export function renderReportSection(
  doc: UiDocument,
  card: UiElement,
  comment: CommentData,
  analysis: CommentAnalysis,
  clipboard?: ClipboardSeam
): void {
  const reportBtn = doc.createElement('button');
  reportBtn.textContent = reportActionLabel(comment.platform);
  reportBtn.setAttribute?.('type', 'button');
  if (reportBtn.dataset) reportBtn.dataset['noh8Report'] = 'true';
  styles(reportBtn, {
    display: 'block',
    width: '100%',
    marginTop: '16px',
    padding: '11px 14px',
    border: 'none',
    borderRadius: '10px',
    cursor: 'pointer',
    fontWeight: '600',
    fontSize: '14px',
    color: '#ffffff',
    background: 'linear-gradient(90deg, #f4287d, #9b59b6)',
  });
  reportBtn.addEventListener?.('click', () => {
    // (L2) Copy the structured evidence snippet to the clipboard first, then
    // open the platform report URL in a new tab via a popup-safe anchor.
    void reportComment(comment, analysis, { doc, clipboard }).then((outcome) => {
      status.textContent = t(
        outcome.copied ? 'modal.report.copied' : 'modal.report.copyFailed'
      );
    });
  });
  append(card, reportBtn);

  // (L2) Copy status feedback line, filled in asynchronously by the handler.
  const status = doc.createElement('div');
  styles(status, { color: '#1a7f37', fontSize: '12px', marginTop: '8px', minHeight: '14px' });
  append(card, status);

  // Privacy note
  const note = doc.createElement('div');
  note.textContent = t('modal.privacy.note', {
    report: reportActionLabel(comment.platform).toLowerCase(),
  });
  styles(note, { color: '#888', fontSize: '12px', marginTop: '10px' });
  append(card, note);
}

/** Render the privacy footer for own-draft reviews (no report button). */
export function renderDraftPrivacyNote(doc: UiDocument, card: UiElement): void {
  const note = doc.createElement('div');
  note.textContent = t('modal.privacy.noteDraft');
  styles(note, { color: '#888', fontSize: '12px', marginTop: '14px' });
  append(card, note);
}
