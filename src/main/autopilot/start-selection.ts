import { startSettingsOf, type AutopilotConfig } from '../../shared/autopilot/config'
import { autopilotQueue, type AutopilotQueue } from '../../shared/autopilot/queue'
import { needsTicketCopy, type FailedStart } from '../../shared/autopilot/watch'
import type { WorktreeView } from '../../shared/git/worktrees'
import type { Session } from '../../shared/session'
import type { WorkflowConfig, WorkflowSnapshot } from '../../shared/workflow/model'
import type { TicketStartSettings } from './start-ticket'

/** Was eine Lesung findet; ohne Lesung (`look` gibt `undefined`), solange der Wächter nicht alles kennt. */
export interface Look {
  /** Wann die Lesung begann: Was danach scheiterte, kann sie nicht sehen. */
  seenSince: number
  workflow: WorkflowConfig
  snapshot: WorkflowSnapshot
  worktrees: readonly WorktreeView[]
  sessions: readonly Session[]
}

/** Die gleiche Entscheidung bei der Auswahl und unmittelbar vor dem CLI-Aufruf. */
export function queueFor({ workflow, snapshot, worktrees, sessions }: Look, autopilot: AutopilotConfig) {
  return autopilotQueue({
    workflow,
    autopilot,
    features: snapshot.features,
    tickets: snapshot.tickets,
    doneInMain: snapshot.doneInMain,
    worktrees,
    sessions
  })
}

export function selectedSettings(
  path: string,
  queue: AutopilotQueue,
  config: AutopilotConfig,
  refresh: () => Promise<AutopilotQueue | undefined>
): TicketStartSettings | undefined {
  const selected = queue.pickable.find(({ ticket }) => ticket.path === path)
  if (!selected) return undefined
  const hash = selected.ticket.hash
  return {
    ...startSettingsOf(config),
    selection: {
      hash,
      async eligible() {
        const fresh = await refresh()
        return fresh?.pickable.some(({ ticket }) => ticket.path === path && ticket.hash === hash) ?? false
      }
    }
  }
}

/** Ein Kopierfehler am Ticket lässt die alte HEAD-Fassung zurück. Die Vorbereitung steht noch aus. */
export function retrySettings(config: AutopilotConfig, last?: FailedStart): TicketStartSettings {
  const settings = startSettingsOf(config)
  if (last && needsTicketCopy(last)) return { ...settings, verifyCopy: true, prepare: true }
  return last?.reason === 'prepare-failed' ? { ...settings, prepare: true } : settings
}
