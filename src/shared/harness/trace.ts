import type { Turn } from './turns'
export const runViews = ['trace', 'diff', 'costs', 'compare', 'trends', 'map', 'report'] as const
export type RunView = (typeof runViews)[number]
import { maskText } from '../util/mask-secrets'
type TraceStep = Turn['steps'][number] & { index: number; label: string }
export function waterfall(turn: Turn): TraceStep[] {
  const rows: TraceStep[] = turn.steps.map((step, index) => ({ ...step, index, label: '' }))
  for (const call of turn.meter?.calls ?? []) {
    rows.push({
      ...call,
      index: -1,
      label: maskText(call.model),
      kind: 'call',
      state: 'completed',
      name: '',
      output: ''
    })
  }
  return rows.sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity))
}
