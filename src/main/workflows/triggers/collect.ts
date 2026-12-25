/**
 * Was von neuen Vorkommnissen einer Aktivierung zählt, bevor es in ihre Schlange kommt (`deferred.ts`): seine Werte für die
 * Eingaben, und an einem Pull Request, ob er diesem Konto gehört (workflows/74, 77).
 */
import type { AbsolutePath } from '../../../shared/brands'
import type { EngineValues } from '../../../shared/workflows/engine'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import type { PullOrigin } from '../../../shared/workflows/pull-origin'
import { inputs } from '../monitor/inputs'
import { assignmentOf } from './admission'
import { deferredOf, type Deferred } from './deferred'
import { valuesOf } from './event-inputs'
import type { Update } from './events'
import type { FactSources } from './facts-wait'
import { opensPull } from './own-pull'

interface Parts extends Pick<FactSources, 'facts'> {
  environment: AbsolutePath
  secret: (values: EngineValues) => boolean
  now(): number
}

export function createCollector({ facts, environment, secret, now }: Parts) {
  /** Das Vorkommnis an einem Pull Request, wenn es zählt; `closed`, sobald sein Merge gelesen ist. */
  function assigned(item: Deferred, pull: PullOrigin, definition: WorkflowDefinition, all: readonly WorkflowRun[]) {
    if (opensPull(definition, all, pull)) return undefined
    const assignment = assignmentOf(pull, facts?.(), environment, now())
    if (assignment === 'drop') return undefined
    return assignment === 'start' && pull.mergedInto ? { ...item, closed: true as const } : item
  }

  /**
   * Die Vorkommnisse mit ihren Werten; ohne passende Daten oder mit einem Geheimnis darin startet nichts, und am
   * eigenen Pull Request des Autopiloten auch nicht.
   */
  return function collected(
    events: Update['events'],
    definition: WorkflowDefinition,
    all: readonly WorkflowRun[]
  ): Deferred[] | { paused: 'event-inputs' | 'sensitive' } {
    const items: Deferred[] = []
    for (const event of events) {
      const values = valuesOf(definition, event.signal)
      const fields = values && inputs(definition, values)
      if (!fields) return { paused: 'event-inputs' }
      if (secret(fields)) return { paused: 'sensitive' }
      const item = deferredOf(event, values, now())
      const kept = item.pull ? assigned(item, item.pull, definition, all) : item
      if (kept) items.push(kept)
    }
    return items
  }
}
