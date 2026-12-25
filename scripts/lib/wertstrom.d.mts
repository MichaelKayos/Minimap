import type { PlanGap, PlanTrace } from '../../src/shared/workflow/plan-gaps.ts'

/** Eine Lücke mit ihrem Text für Menschen. */
export interface WordedGap {
  kind: PlanGap['kind']
  where: string
  text: string
}
export function withTexts(result: PlanTrace): PlanTrace<WordedGap>
export function report(result: PlanTrace<WordedGap>): string
