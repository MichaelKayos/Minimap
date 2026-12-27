/**
 * Die Warteknoten aller Läufe einer Umgebung: Ein Ereignis, das Öffnen und die Uhr bieten jedem wartenden Lauf an
 * weiterzugehen. Was dabei noch zu lesen bleibt, merkt sich diese Stelle bis zum nächsten Durchgang.
 */
import type { AbsolutePath, EventId } from '../../../shared/brands'
import type { WindowConnection } from '../../ports/connection'
import type { createDispatch } from '../monitor/dispatch'
import type { createWorkflowRuns } from '../runs'
import { resumeDecisions, type DecisionSource } from './decision-wait'
import type { createFactsWait } from './facts-wait'
import type { TriggerSources } from './sources'
import { resumeWaits } from './wait'
import { resumeWindow } from './window-wait'

interface Parts {
  environment: AbsolutePath
  source: TriggerSources
  runs: ReturnType<typeof createWorkflowRuns>
  accept: ReturnType<typeof createDispatch>['accept']
  decisions: DecisionSource
  resumeFacts: ReturnType<typeof createFactsWait>['resume']
  owns?: ((page?: WindowConnection) => boolean) | undefined
}

export function createWaits(parts: Parts) {
  const { environment, source, runs, accept } = parts
  let remaining = new Map<string, EventId>()
  return async function waits(page: WindowConnection | undefined, mode: Parameters<typeof resumeWaits>[5]) {
    const all = runs.list()
    if ('reason' in all) return
    const next = mode.kind === 'event' ? remaining : new Map<string, EventId>()
    const owns = () => !parts.owns || parts.owns(page)
    const checks = { ...source, environment, all: all.runs, previous: remaining, next, owns }
    for (const run of all.runs) {
      if (!owns()) return
      await resumeWaits(checks, run, runs, accept, page, mode)
      // Benannte Entscheidungen und geprüfte Bedingungen fragt die Uhr, kein Ereignis.
      if (mode.kind !== 'tick' || !owns()) continue
      await resumeDecisions(parts.decisions, environment, run, runs, accept, page, owns)
      resumeWindow(run, runs, accept, page)
      await parts.resumeFacts(environment, run, runs, accept, page, owns)
    }
    if (mode.kind !== 'event') remaining = next
  }
}
