/**
 * Die Priorität schreiben (workflow-board/61): eine Bewegung im Feature Backlog
 * ordnet genau eine Liste der Workflow-Konfiguration neu, über die Schlange aller
 * Schreibvorgänge der Konfiguration (`workflow-config-writes.ts`).
 *
 * Die Ansicht rechnet jede Bewegung aus der gezeigten Folge, also mit den
 * Bewegungen davor, die noch unterwegs sind. Wird eine abgelehnt, fallen die
 * Bewegungen derselben Liste weg, bis keine mehr wartet: die schon hinter ihr
 * eingereihten und die, die währenddessen dazukommen. Sie bauten auf ihr auf und
 * brächten sie sonst doch noch in die Datei. Danach zeigt die Karte die
 * gespeicherte Folge, und nur die abgelehnte nennt ihren Grund.
 */
import type { Feature, WorkflowConfig } from '../../../shared/workflow/model'
import {
  withEpicOrder,
  withFeatureOrder,
  type PriorityList,
  type PriorityRefusal
} from '../../../shared/workflow/priority-moves'
import type { ConfigBuild } from './workflow-config-writes'

type ConfigOutcome = { kind: 'saved' | 'invalid' | 'changed' | 'failed' }

/** Warum eine Bewegung nicht galt: ein Grund für den Hinweis, oder `dropped` (still, s. o.). */
type MoveRefusal = PriorityRefusal | 'dropped'

/** `ok`: geschrieben; sonst der Grund aus einer geschlossenen Menge, die Ansicht nennt ihn als Wort. */
type PriorityMove = { ok: true } | { ok: false; reason: MoveRefusal }

type MoveOutcome = ConfigOutcome | { kind: 'refused'; reason: MoveRefusal }

interface Deps {
  features: () => readonly Feature[]
  update: (build: ConfigBuild<MoveRefusal>, settled: (outcome: MoveOutcome | undefined) => void) => Promise<MoveOutcome>
}

/** Je Liste: wie viele Bewegungen warten, und ob eine davon abgelehnt wurde. */
interface ListQueue {
  waiting: number
  refused: boolean
}

const keyOf = (list: PriorityList): string => (list.kind === 'epics' ? 'epics' : `features:${list.epic}`)
const wasRefused = (outcome: MoveOutcome | undefined): boolean =>
  outcome?.kind !== 'saved' && !(outcome?.kind === 'refused' && outcome.reason === 'dropped')

export function priorityActions({ features, update }: Deps) {
  const lists = new Map<string, ListQueue>()

  function build(list: PriorityList, next: readonly string[], current: WorkflowConfig | undefined) {
    if (!current) return { reason: 'not-ready' as const }
    const changed =
      list.kind === 'epics'
        ? { config: withEpicOrder(current, next) }
        : withFeatureOrder(current, features(), list.epic, next)
    return 'reason' in changed ? changed : changed.config
  }

  /** Schreibt die neue Folge einer Liste, nach allen Schreibvorgängen davor. */
  async function move(list: PriorityList, next: readonly string[]): Promise<PriorityMove> {
    const key = keyOf(list)
    const queue = lists.get(key) ?? { waiting: 0, refused: false }
    lists.set(key, queue)
    queue.waiting++
    const outcome = await update(
      (current) => (queue.refused ? { reason: 'dropped' } : build(list, next, current)),
      (result) => {
        queue.waiting--
        if (wasRefused(result)) queue.refused = true
        if (!queue.waiting) lists.delete(key)
      }
    ).catch(() => ({ kind: 'failed' as const }))
    if (outcome.kind === 'saved') return { ok: true }
    return { ok: false, reason: outcome.kind === 'refused' ? outcome.reason : outcome.kind }
  }

  return { move }
}
