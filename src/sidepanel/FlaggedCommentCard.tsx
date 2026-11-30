import React from 'react';
import type { FlaggedComment } from './flagStore';
import type { Platform } from '../settings/types';
import { PLATFORM_LABELS } from '../content/ui/reportHelper';
import { t } from '../shared/i18n';

export interface FlaggedCommentCardProps {
  comment: FlaggedComment;
  jumpStatus?: string;
  reportStatus?: string;
  onJump: (comment: FlaggedComment) => void;
  onDismiss: (comment: FlaggedComment) => void;
  onReport: (comment: FlaggedComment) => void;
}

function formatScorePercent(score: number): string {
  return `${Math.round(score * 100)}%`;
}

/**
 * Renders a single flagged comment card inside the sidepanel list, including
 * author/platform metadata, confidence score, issue tags, transient status
 * feedback, and Jump / Dismiss / Report actions.
 */
export const FlaggedCommentCard: React.FC<FlaggedCommentCardProps> = ({
  comment,
  jumpStatus,
  reportStatus,
  onJump,
  onDismiss,
  onReport,
}) => (
  <article className="bg-slate-950/80 border border-slate-800 hover:border-slate-700 rounded-xl p-3.5 space-y-2.5 transition shadow-sm">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-1.5">
        <span className="text-xs font-semibold text-slate-300">
          {comment.author || t('sidepanel.anonymous')}
        </span>
        <span className="text-[10px] text-slate-500 uppercase tracking-wider">
          {PLATFORM_LABELS[comment.platform as Platform] || comment.platform}
        </span>
      </div>
      <span className="text-xs font-bold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
        {formatScorePercent(comment.hateSpeechScore)}
      </span>
    </div>

    <p className="text-xs text-slate-200 leading-relaxed break-words bg-slate-900/50 p-2.5 rounded-lg border border-slate-800/80">
      &ldquo;{comment.text}&rdquo;
    </p>

    {comment.issues.length > 0 && (
      <div className="flex flex-wrap gap-1">
        {comment.issues.map((issue) => (
          <span
            key={issue.id}
            className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700"
          >
            {issue.label}
          </span>
        ))}
      </div>
    )}

    <div className="pt-1 flex items-center justify-between gap-2 border-t border-slate-800/60">
      <div className="text-[11px] text-slate-500">
        {jumpStatus && <span className="text-amber-400">{jumpStatus}</span>}
        {reportStatus && <span className="text-emerald-400">{reportStatus}</span>}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onJump(comment)}
          className="px-2.5 py-1 text-xs font-medium rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
        >
          {t('sidepanel.jump')}
        </button>
        <button
          type="button"
          onClick={() => onDismiss(comment)}
          className="px-2.5 py-1 text-xs font-medium rounded-md bg-slate-800 hover:bg-slate-700 text-slate-400 transition"
        >
          {t('sidepanel.dismiss')}
        </button>
        <button
          type="button"
          onClick={() => onReport(comment)}
          className="px-2.5 py-1 text-xs font-medium rounded-md bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 transition"
        >
          {t('sidepanel.report')}
        </button>
      </div>
    </div>
  </article>
);
