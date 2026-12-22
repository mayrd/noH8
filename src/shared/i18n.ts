/**
 * Shared i18n seam (M15 — accessibility & internationalization).
 *
 * A single typed message catalog with `en` as the source of truth. All
 * user-facing strings in `content/ui`, `sidepanel`, and `settings` resolve
 * through `t()`. The locale is resolved from `chrome.i18n.getUILanguage()`
 * (no new permissions) with an `en` fallback; this is a pure-TS catalog —
 * the manifest `default_locale`/`_locales` mechanism is deliberately NOT used
 * so there is exactly one seam.
 *
 * Placeholders use `{name}` syntax and are interpolated by `t(key, params)`.
 * Missing params are left as-is rather than rendering "undefined".
 */

/** The English catalog — the single source of truth for message keys. */
export const en = {
  // Injected rainbow buttons (content/ui)
  'rainbowButton.label': 'View NoH8 analysis for comment by {author}',
  'draftReview.label': 'Review this comment draft with NoH8 ({author})',
  // L3 — draft-review composer coverage: pre-post check of the user's own draft.
  'draftReview.empty': 'Nothing to review yet — write your comment first.',
  'draftReview.flaggedTitle': '⚠ Your draft may read as hateful — review before posting.',
  'draftReview.flaggedButton': 'Your draft was flagged — review before posting ({author})',
  'report.action': 'Report on {platform}',

  // Analysis modal (content/ui/analysisModal.ts)
  'modal.title': '🌈 NoH8 Comment Analysis',
  'modal.ariaLabel': 'NoH8 comment analysis',
  'modal.close': 'Close analysis',
  'modal.section.sentiment': 'How sentiment is scored',
  'modal.sentiment.line':
    '{label} · local score {percent}% on a scale of -1 (very negative) to +1 (very positive).',
  'modal.sentiment.privacy':
    'Sentiment is estimated entirely on-device from the balance of positive and negative words in the comment. Nothing is sent to a server.',
  'modal.section.hate': 'Hate speech detection',
  'modal.flagged': '⚠ Flagged — {percent}% confidence.',
  'modal.notFlagged': 'Not flagged ({percent}% confidence).',
  'modal.section.issues': 'Detected issues',
  'modal.noIssues': 'No hate speech or other issues detected.',
  'modal.issue.bullet': '• {label}',
  'modal.privacy.note':
    'This analysis ran 100% locally in your browser. For context on the sensitive words involved, tap {report}.',
  'modal.privacy.noteDraft':
    'This analysis ran 100% locally in your browser. Nothing is sent to a server.',

  // Sidepanel dashboard
  'sidepanel.dashboard': 'Dashboard',
  'sidepanel.flaggedCount': '{count} flagged',
  'sidepanel.currentPage': 'Current Page',
  'sidepanel.allPages': 'All Pages ({count})',
  'sidepanel.filterIssues': 'Filter issues',
  'sidepanel.sortComments': 'Sort comments',
  'sidepanel.newest': 'Newest',
  'sidepanel.highestScore': 'Highest Score',
  'sidepanel.noFlagged': 'No flagged comments',
  'sidepanel.emptyPage': 'No hate speech detected on this page yet.',
  'sidepanel.emptyAll': 'Your review list is empty.',
  'sidepanel.setUp': 'Set up NoH8',
  'sidepanel.anonymous': 'Anonymous',
  'sidepanel.jump': 'Jump',
  'sidepanel.dismiss': 'Dismiss',
  'sidepanel.report': 'Report',
  'sidepanel.exportJson': 'Export JSON',
  'sidepanel.clearPage': 'Clear page flags',
  'sidepanel.clearAll': 'Clear all flags',
  'sidepanel.onDevice': '100% on-device',
  'sidepanel.notVisible': 'Not visible on page',
  'sidepanel.tabNotReady': 'Tab not ready',
  'sidepanel.issue.all': 'All Issues',
  'sidepanel.issue.hateSpeech': 'Hate Speech',
  'sidepanel.issue.harassment': 'Harassment',
  'sidepanel.issue.profanity': 'Profanity',
  'sidepanel.issue.negativeTone': 'Negative Tone',

  // Settings page
  'settings.title': 'NoH8 Settings',
  'settings.subtitle':
    'Configure which platforms to scan and manage your on-device detection model.',
  'settings.platformsActive': '{count}/4 platforms active',
  'settings.section.platforms': 'Platforms',
  'settings.platforms.desc':
    "Turn on the social platforms you want NoH8 to scan for hate speech. When enabled for the first time, you'll be asked to grant permission to read those sites.",
  'settings.scansOrigins': 'Scans {count} origin{plural}',
  'settings.toggleScanning': 'Toggle {platform} scanning',
  'settings.section.handling': 'Comment Handling',
  'settings.handling.desc':
    'Optionally review your own comment drafts for harmful language before you post them.',
  'settings.reviewDrafts': 'Review my own comment drafts',
  'settings.reviewDraftsAria': 'Review own comment drafts',
  // Test-comment playground: try the rainbow button on any text in settings.
  'settings.section.tryIt': 'Try it out',
  'settings.tryIt.desc':
    'Type any comment below to preview exactly what you would see on social media: the comment with its rainbow button and full analysis.',
  'settings.tryIt.label': 'Type a comment to preview',
  'settings.tryIt.placeholder': 'Type a comment to test NoH8…',
  'settings.tryIt.author': 'You',
  'settings.tryIt.empty': 'Your preview comment will appear here.',
  'settings.tryIt.analyzing': 'Analyzing…',
  'settings.tryIt.flagged': 'Flagged — click the rainbow button for details.',
  'settings.tryIt.clean': 'Not flagged — click the rainbow button for details.',
  // M19 — settings filter-as-you-type search (pure client-side, no network).
  'settings.search.label': 'Search settings',
  'settings.search.placeholder': 'Filter settings… (press / to focus)',
  'settings.search.noResults': 'No settings match “{query}”.',
  'settings.search.results': '{count} section{plural} match',
  'settings.reset': 'Reset to Defaults',
  'settings.reset.confirm':
    'Reset all settings to defaults?\n\nThis will restore the default platform selection and model choice.',
  'settings.resetCalibration': 'Reset learned calibration',
  'settings.resetCalibration.confirm':
    'Reset learned calibration?\n\nThis clears the flag-threshold adjustments NoH8 learned from your dismissed false positives. Your dismissal history is kept.',
  'settings.calibration.title': 'Sensitivity & Calibration',
  'settings.calibration.desc':
    'Choose how strict NoH8 should be when flagging comments. Dismissing false positives in the sidepanel also nudges the threshold up automatically.',
  'settings.calibration.preset.strict': 'Strict (35%)',
  'settings.calibration.preset.balanced': 'Balanced (50%)',
  'settings.calibration.preset.relaxed': 'Relaxed (70%)',
  'settings.calibration.sliderLabel': 'Base flag threshold',
  'settings.calibration.effective': 'Effective threshold: {effective}%',
  'settings.calibration.breakdown': 'Base {base}% + learned +{learned}% ({count} dismissal{plural})',
  'settings.calibration.resetInline': 'Clear learned bump',
  'settings.calibration.resetDone': 'Learned calibration cleared.',
  'settings.keywords.title': 'Custom Keyword Rules',
  'settings.keywords.desc':
    'Fine-tune detection on-device with words or phrases that should always be flagged or never flagged.',
  'settings.keywords.mutedTitle': 'Always flag (muted keywords)',
  'settings.keywords.mutedPlaceholder': 'Add a word or phrase to always flag…',
  'settings.keywords.mutedEmpty': 'No muted keywords yet.',
  'settings.keywords.allowedTitle': 'Never flag (allow-list)',
  'settings.keywords.allowedPlaceholder': 'Add a word or phrase to ignore…',
  'settings.keywords.allowedEmpty': 'No allowed keywords yet.',
  'settings.keywords.add': 'Add',
  'settings.keywords.removeAria': 'Remove {keyword}',

  // Popup
  'popup.platformsEnabled': '{count}/4 platforms',
  'popup.flaggedComments': 'Flagged Comments',
  'popup.openSettings': 'Open Settings',
  'popup.tagline': 'Privacy-first hate speech detection',

  // Settings welcome guide (settings page doubles as the welcome screen)
  'settings.guide.title': 'How NoH8 works',
  'settings.guide.intro':
    'NoH8 detects hate speech in social media comments in real time — 100% on your device. Nothing leaves your browser. No servers, no accounts, no tracking.',
  'settings.guide.icon.title': 'The rainbow button',
  'settings.guide.icon.desc':
    'Every scanned comment gets a small rainbow button next to it. Click it to open that comment’s NoH8 analysis.',
  'settings.guide.verdict.title': 'What the colors mean',
  'settings.guide.verdict.flagged':
    'Flagged (red) — NoH8 thinks the comment may contain hate speech, with a confidence score.',
  'settings.guide.verdict.clean':
    'Not flagged (green) — NoH8 did not detect hate speech in the comment.',
  'settings.guide.verdict.issues':
    'Each verdict lists the detected issues (hate speech, harassment, profanity, negative tone) so you can see why it was flagged.',
  'settings.guide.drafts.title': 'Your own drafts',
  'settings.guide.drafts.desc':
    'When draft review is enabled below, a matching rainbow button appears next to your own comment box so you can review a draft before posting. A red outline means your draft was flagged.',
  'settings.guide.privacy':
    'All analysis runs 100% on-device in your browser. The detection model is downloaded once and then works offline.',

  // Model manager
  'models.title': 'Detection Model',
  'models.desc':
    'The machine-learning model used to analyse comments. It is downloaded once and runs 100% on-device. Delete models you no longer need to free up space.',
  'models.status.notDownloaded': 'Not downloaded',
  'models.status.downloading': 'Downloading…',
  'models.status.ready': 'Ready on device',
  'models.status.error': 'Download failed',
  'models.mode': 'Mode: {mode}',
  'models.size': 'Download size: {size}',
  'models.downloadedSize': 'On device · {size}',
  'models.downloadingFromHub': 'Downloading from Hugging Face…',
  'models.download.progress': '{loaded} of {total} · {percent}%',
  'models.download.file': 'File: {file}',
  'models.download.success': '{name} downloaded successfully and is ready on-device.',
  'models.action.failed': 'Could not {action} "{name}": {error}',
  'models.action.download': 'download',
  'models.action.refresh': 'refresh',
  'models.action.delete': 'delete',
  'models.button.download': 'Download',
  'models.button.refresh': 'Refresh',
  'models.button.delete': 'Delete',
  'models.button.refreshing': 'Refreshing…',
  'models.button.retry': 'Retry download',

  // M16 — download-failure classification & recovery
  'models.failure.network':
    'Network problem while downloading. Check your connection and retry — the model comes from the Hugging Face Hub.',
  'models.failure.corrupt':
    'The downloaded model files look corrupted. Retry the download to fetch them again.',
  'models.failure.quota':
    'Browser storage quota reached. Delete an unused model below to free space, then retry.',
  'models.failure.unknown': 'The download failed for an unexpected reason. Retry the download.',
  'models.staleSelected':
    'The selected model "{modelId}" is no longer available in the catalog. Please choose another model below.',

  // M17 — multi-model consensus
  'modal.section.consensus': 'Model consensus',
  'modal.consensus.flagged': '⚠ {name} flagged it ({percent}% confidence)',
  'modal.consensus.notFlagged': '✓ {name} did not flag it ({percent}% confidence)',
  'models.consensus.label': 'Require this model to agree (consensus)',
  'models.consensus.hint':
    'When this model and the selected model are both downloaded, a comment is only flagged if both agree. Per-model scores stay visible in the analysis.',
  'models.consensus.aria': 'Require {name} to agree (consensus second opinion)',
  'models.consensus.disabledSelf': 'The selected model cannot be its own second opinion.',

  // M16 — sidepanel heuristic-fallback badge
  'sidepanel.fallbackBadge': 'Heuristic fallback — model unavailable',

  // L2 — reporting flow hardening (evidence snippet + copy status)
  'report.snippet.header': 'NoH8 evidence — report on {platform}',
  'report.snippet.author': 'Author: {author}',
  'report.snippet.score': 'NoH8 score: {percent}% — flagged as possible hate speech',
  'report.snippet.scoreClean': 'NoH8 score: {percent}% — not flagged',
  'report.snippet.comment': 'Comment: "{text}"',
  'modal.report.copied': 'Evidence copied to clipboard.',
  'modal.report.copyFailed': 'Could not copy evidence.',
  'sidepanel.reportCopied': 'Evidence copied',
  'sidepanel.reportCopyFailed': 'Copy failed',
  'sidepanel.searchLabel': 'Search flagged comments',
  'sidepanel.searchPlaceholder': 'Search text, author, or issue…',
  'sidepanel.filterPlatform': 'Filter by platform',
  'sidepanel.platform.all': 'All platforms',
  'sidepanel.dismissShown': 'Dismiss shown ({count})',
} as const;

/** All available locale catalogs. `en` is the source of truth. */
export const MESSAGES: Record<string, Partial<Record<MessageKey, string>>> = {
  en,
};

/** A message key from the `en` catalog. */
export type MessageKey = keyof typeof en;

let activeLocale = 'en';

/** The current UI locale (always one with a resolvable catalog). */
export function getLocale(): string {
  return activeLocale;
}

/** Switch the active locale. Unknown locales fall back to `en`. */
export function setLocale(locale: string): void {
  activeLocale = locale in MESSAGES ? locale : 'en';
}

/**
 * Resolve the UI locale from the runtime environment: `chrome.i18n`
 * (MV3 extension context, no extra permissions) first, then
 * `navigator.language`. Only locales whose base has a catalog are returned;
 * everything else falls back to `en`.
 */
export function resolveLocale(): string {
  const chromeRef = (globalThis as { chrome?: unknown }).chrome;
  const i18n = chromeRef as { i18n?: { getUILanguage?: () => string } } | undefined;
  const fromChrome =
    typeof i18n?.i18n?.getUILanguage === 'function' ? i18n.i18n.getUILanguage() : null;

  const navigatorRef = (globalThis as { navigator?: { language?: string } }).navigator;
  const raw = fromChrome ?? (typeof navigatorRef?.language === 'string' ? navigatorRef.language : null);
  if (!raw) return 'en';

  const base = raw.split('-')[0]?.toLowerCase() ?? 'en';
  return base in MESSAGES ? base : 'en';
}

/** Interpolate `{param}` placeholders, leaving unknown placeholders intact. */
function interpolate(
  template: string,
  params: Record<string, string | number> | undefined
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match
  );
}

/**
 * Translate a catalog key in the active locale, interpolating `params`.
 * Unknown keys resolve to the key itself; unknown locales resolve to `en`.
 */
export function t(key: MessageKey, params?: Record<string, string | number>): string {
  const template = MESSAGES[activeLocale]?.[key] ?? en[key];
  if (template === undefined) return key;
  return interpolate(template, params);
}
