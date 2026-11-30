import type { CommentAnalysis, CommentData } from '../../shared/types';
import { requestAnalyze } from '../../offscreen/client';
import { analyzeCommentText } from './sentimentAnalyzer';
import { applyKeywordRules, getKeywordRules } from '../../shared/keywordRules';

/**
 * Content-script analysis entry point.
 *
 * Prefers the on-device Transformers.js pipeline running in the offscreen
 * document. If the model pipeline is unavailable (e.g. still downloading,
 * browser without offscreen support, or any runtime error) it transparently
 * falls back to the deterministic heuristic analyser so every comment is still
 * scored and the page is never blocked. Custom on-device keyword rules are
 * applied uniformly on top of either path.
 */
export async function inferComment(
  comment: Pick<CommentData, 'id' | 'text' | 'parentText'>
): Promise<CommentAnalysis> {
  let base: CommentAnalysis;
  try {
    const result = await requestAnalyze(comment.text, comment.id, comment.parentText);
    base = { ...result, commentId: comment.id };
  } catch {
    base = analyzeCommentText(comment);
  }

  try {
    const rules = await getKeywordRules();
    return applyKeywordRules(comment.text, base, rules);
  } catch {
    return base;
  }
}