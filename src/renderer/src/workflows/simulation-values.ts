import { exampleValue, fieldSources } from './forms'
import type { Simulation } from './simulation'

/** Eine Korrektur betrifft nur den aktuellen Simulationsstand. Neustart und Modell behalten ihre Ausgangswerte. */
export function editSimulationValue(
  run: Simulation,
  key: string,
  raw: string,
  breakpoint: boolean
): Simulation | undefined {
  const { doc, state } = run
  if (run.incident || !(state.status === 'paused' || (breakpoint && state.status === 'running'))) return undefined
  if (!Object.hasOwn(state.values, key)) return undefined
  const field = fieldSources(doc, doc.id).find((f) => f.key === key)
  if (!field) return undefined
  const value = exampleValue(field.type, raw)
  if (value === undefined) return undefined
  return { ...run, state: { ...state, values: { ...state.values, [key]: value } } }
}
