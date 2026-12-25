// Credits as a currency have been retired in favor of monthly AI generation
// counters enforced by lib/plan-limits.ts. This file remains only as a thin
// compatibility bridge for legacy imports.

export {
  reserveAiGeneration,
  refundAiGeneration,
  getUsageSummary,
} from './plan-limits';

export const GENERATION_COST = 1;

export function getGenerationCost(_length: 'short' | 'medium' | 'long'): number {
  return 1;
}
