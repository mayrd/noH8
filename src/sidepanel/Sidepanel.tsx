import React, { useEffect, useState } from 'react';
import {
  useFlagStore,
  filterFlaggedComments,
  initFlagStore,
  dismissFlaggedComment,
  dismissFlaggedComments,
  type FlaggedComment,
} from './flagStore';
import type { Platform } from '../settings/types';
import { MSG } from '../shared/messages';
import { reportComment, type ClipboardSeam } from '../content/ui/reportHelper';
import { exportFlagsToJson, flagsExportFileName } from './flagExport';
import { t } from '../shared/i18n';
import {
  getInferenceHealth,
  subscribeInferenceHealth,
  type InferenceHealth,
} from '../shared/inferenceHealth';
import { SidepanelFilters, type SidepanelScope } from './SidepanelFilters';
import { FlaggedCommentCard } from './FlaggedCommentCard';

/** Opens the settings page (which doubles as the welcome screen) in a new tab. */
function openSettingsPage(): void {
  if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
    chrome.tabs.create({ url: chrome.runtime.getURL('settings.html') });
  }
}

export const Sidepanel: React.FC = () => {
  const {
    comments,
    activeUrl,
    activeTabId,
    filterIssue,
    sortBy,
    setActiveUrl,
    setActiveTabId,
    setFilterIssue,
    setSortBy,
    clearActiveComments,
    clearAllComments,
  } = useFlagStore();

  const [scope, setScope] = useState<SidepanelScope>('page');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterPlatform, setFilterPlatform] = useState<Platform | 'all'>('all');
  const [jumpStatus, setJumpStatus] = useState<Record<string, string>>({});
  // (L2) Per-comment report copy status, transient like `jumpStatus`.
  const [reportStatus, setReportStatus] = useState<Record<string, string>>({});
  // (M16) Whether the last offscreen inference fell back to the heuristic —
  // surfaced as a badge so the accuracy drop is visible instead of silent.
  const [fallbackActive, setFallbackActive] = useState<boolean>(false);

  useEffect(() => {
    void getInferenceHealth().then((health: InferenceHealth | null) => {
      setFallbackActive(health?.fallbackActive ?? false);
    });
    const unsubscribe = subscribeInferenceHealth((health) => {
      setFallbackActive(health?.fallbackActive ?? false);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    void initFlagStore();

    // Query the active tab to scope comments to current URL
    if (typeof chrome !== 'undefined' && chrome.tabs?.query) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          if (tabs[0].url) setActiveUrl(tabs[0].url);
          if (tabs[0].id) setActiveTabId(tabs[0].id);
        }
      });
    }
  }, [setActiveUrl, setActiveTabId]);

  const displayedComments = filterFlaggedComments(comments, {
    url: scope === 'page' && activeUrl ? activeUrl : undefined,
    platform: filterPlatform,
    issue: filterIssue,
    query: searchQuery,
    sortBy,
  });

  const isFiltered =
    searchQuery.trim().length > 0 || filterPlatform !== 'all' || filterIssue !== 'all';

  const handleJump = async (comment: FlaggedComment): Promise<void> => {
    if (typeof chrome === 'undefined' || !chrome.tabs?.sendMessage) {
      return;
    }

    const tabId = activeTabId;
    if (!tabId) return;

    try {
      const response = (await chrome.tabs.sendMessage(tabId, {
        type: MSG.HIGHLIGHT_COMMENT,
        commentId: comment.commentId,
      })) as { ok?: boolean; error?: string };

      if (!response?.ok) {
        setJumpStatus((prev) => ({ ...prev, [comment.id]: t('sidepanel.notVisible') }));
        setTimeout(() => {
          setJumpStatus((prev) => {
            const next = { ...prev };
            delete next[comment.id];
            return next;
          });
        }, 3000);
      }
    } catch {
      setJumpStatus((prev) => ({ ...prev, [comment.id]: t('sidepanel.tabNotReady') }));
    }
  };

  const handleReport = (comment: FlaggedComment): void => {
    const clipboard =
      typeof navigator !== 'undefined' ? (navigator.clipboard as ClipboardSeam | undefined) : undefined;
    void reportComment(
      {
        id: comment.commentId,
        platform: comment.platform as Platform,
        author: comment.author,
        text: comment.text,
      },
      { isHateSpeech: comment.isHateSpeech, hateSpeechScore: comment.hateSpeechScore },
      {
        clipboard,
        openTab: (url) => {
          if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
            chrome.tabs.create({ url });
          } else if (typeof window !== 'undefined') {
            window.open(url, '_blank', 'noopener,noreferrer');
          }
        },
      }
    ).then((outcome) => {
      setReportStatus((prev) => ({
        ...prev,
        [comment.id]: t(outcome.copied ? 'sidepanel.reportCopied' : 'sidepanel.reportCopyFailed'),
      }));
      setTimeout(() => {
        setReportStatus((prev) => {
          const next = { ...prev };
          delete next[comment.id];
          return next;
        });
      }, 3000);
    });
  };

  const handleDismiss = async (comment: FlaggedComment): Promise<void> => {
    await dismissFlaggedComment(comment.id);
  };

  const handleDismissShown = async (): Promise<void> => {
    await dismissFlaggedComments(displayedComments.map((c) => c.id));
  };

  const handleExport = (): void => {
    const target = isFiltered ? displayedComments : comments;
    const json = exportFlagsToJson(target);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = flagsExportFileName();
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-screen bg-slate-900 text-slate-100 font-sans">
      {/* Header */}
      <header className="p-4 border-b border-slate-800 bg-slate-950 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xl">🌈</span>
          <div>
            <h1 className="font-bold text-base leading-none text-white">NoH8</h1>
            <span className="text-xs text-slate-400">{t('sidepanel.dashboard')}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {fallbackActive && (
            <span
              data-testid="fallback-badge"
              role="status"
              className="px-2 py-0.5 text-xs font-semibold rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30"
            >
              {t('sidepanel.fallbackBadge')}
            </span>
          )}
          <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
            {t('sidepanel.flaggedCount', { count: displayedComments.length })}
          </span>
        </div>
      </header>

      {/* Filter and Scope Controls */}
      <SidepanelFilters
        scope={scope}
        totalCount={comments.length}
        searchQuery={searchQuery}
        filterPlatform={filterPlatform}
        filterIssue={filterIssue}
        sortBy={sortBy}
        onScopeChange={setScope}
        onSearchQueryChange={setSearchQuery}
        onFilterPlatformChange={setFilterPlatform}
        onFilterIssueChange={setFilterIssue}
        onSortByChange={setSortBy}
      />

      {/* Flagged comments list */}
      <main className="flex-1 overflow-y-auto p-3 space-y-3">
        {displayedComments.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
            <span className="text-3xl mb-2">🛡️</span>
            <p className="font-semibold text-slate-200 text-sm">{t('sidepanel.noFlagged')}</p>
            <p className="text-xs mt-1 text-slate-500">
              {scope === 'page'
                ? t('sidepanel.emptyPage')
                : t('sidepanel.emptyAll')}
            </p>
            <button
              type="button"
              onClick={openSettingsPage}
              className="mt-4 px-4 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 transition"
            >
              {t('sidepanel.setUp')}
            </button>
          </div>
        ) : (
          displayedComments.map((comment) => (
            <FlaggedCommentCard
              key={comment.id}
              comment={comment}
              jumpStatus={jumpStatus[comment.id]}
              reportStatus={reportStatus[comment.id]}
              onJump={(item) => void handleJump(item)}
              onDismiss={(item) => void handleDismiss(item)}
              onReport={handleReport}
            />
          ))
        )}
      </main>

      {/* Footer Actions */}
      <footer className="p-3 border-t border-slate-800 bg-slate-950 flex justify-between items-center text-xs gap-2">
        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => void (scope === 'page' ? clearActiveComments() : clearAllComments())}
            className="text-slate-400 hover:text-rose-400 transition"
          >
            {scope === 'page' ? t('sidepanel.clearPage') : t('sidepanel.clearAll')}
          </button>
          {displayedComments.length > 1 && (
            <button
              type="button"
              data-testid="dismiss-shown-btn"
              onClick={() => void handleDismissShown()}
              className="text-slate-400 hover:text-amber-300 transition"
            >
              {t('sidepanel.dismissShown', { count: displayedComments.length })}
            </button>
          )}
          {comments.length > 0 && (
            <button
              type="button"
              onClick={handleExport}
              className="text-slate-400 hover:text-indigo-300 transition"
            >
              {t('sidepanel.exportJson')}
            </button>
          )}
        </div>
        <span className="text-slate-500 text-[11px]">{t('sidepanel.onDevice')}</span>
      </footer>
    </div>
  );
};

export default Sidepanel;
