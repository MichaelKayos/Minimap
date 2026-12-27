/**
 * Ob ein Vorkommnis jetzt einen Lauf startet (workflows/74), geprüft vor dem Start, damit keine abgewiesenen Läufe liegen
 * bleiben. Die Antwort:
 * - `start`.
 * - `wait`: Der Autopilot hat schon so viele arbeitende Läufe, wie zugleich erlaubt sind, am selben Pull Request schreibt noch
 *   einer, eine Fastlane ist dran (workflows/88), oder wem der Pull Request gehört, lässt sich gerade nicht lesen. Das
 *   Vorkommnis bleibt und startet später, höchstens einmal.
 * - `drop`: Der Pull Request ist jemand anderem zugewiesen, kommt aus einem Fork oder ist nicht mehr offen. Ein gemergter
 *   ist nie offen: Fehlt er im Stand, wartet das Vorkommnis, bis er gelesen ist (`awaitedPulls`, workflows/77).
 *   Ebenso fällt es weg, wenn der Pull Request das Label nicht mehr trägt, auf das der Autopilot hört: Wer es wegnimmt,
 *   zieht ihn zurück.
 * - `loop`: Der Autopilot lief in kurzer Zeit zu oft. Ob ein Label von einem Menschen oder von seiner eigenen Session
 *   kam, sagt GitHub nicht, denn beide sind derselbe Login; darum begrenzt die Zahl einen Kreis.
 */
import type { AbsolutePath } from '../../../shared/brands'
import { taskEffect } from '../../../shared/workflows/effects'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import { stillLabelled } from '../../../shared/workflows/trigger-events'
import { STARTS_PER_DAY } from '../../../shared/workflows/autopilots/limits'
import type { FactsReading, PullRequestFacts } from '../../ports/pull-request-facts'
import type { Deferred } from './deferred'
import type { Turn } from './lane'
import type { Activation } from './storage'

type Admission = 'start' | 'wait' | 'drop' | 'loop'

const DAY = 24 * 60 * 60_000
/** So oft startet ein Autopilot je Pull Request in 24 Stunden; wie oft insgesamt, steht in der Aktivierung. */
const STARTS_PER_PULL = 3

const ENDED: readonly string[] = ['completed', 'stopped', 'cancelled']
const OPEN: readonly string[] = ['running', 'waiting', 'unknown']

/**
 * Auch ein Lauf, der jemanden braucht, ist nicht zu Ende: Seine Session und ihr Worktree sind nicht fertig. Scheitert
 * ein Zweig oder lehnt jemand ihn ab, während ein anderer noch offen ist, geht er ebenso weiter.
 */
export function ongoing(run: WorkflowRun): boolean {
  const state = run.checkpoints.at(-1)?.state
  if (!state || ENDED.includes(state.status)) return false
  if (state.status !== 'failed' && state.status !== 'rejected') return true
  return state.pending.some(({ status }) => OPEN.includes(status))
}

/** Ob ein Schritt mehr darf als lesen; ein aufgerufener Workflow könnte es. */
function writes(definition: WorkflowDefinition): boolean {
  return definition.nodes.some((node) => {
    const effect = taskEffect(definition, node)
    if ('reason' in effect || effect.right === 'human' || effect.right === 'wait') return false
    return effect.right === 'workflow' || effect.level !== 'read-only'
  })
}

/** Nach dem Merge arbeitet ein Lauf in einem eigenen neuen Worktree (workflows/77) und stört dort niemanden. */
const sharesWorktree = (pull: Deferred['pull']) => !!pull && !pull.mergedInto

interface Asked {
  readonly row: Activation
  readonly item: Deferred
  readonly runs: readonly WorkflowRun[]
  readonly facts: PullRequestFacts | undefined
  readonly environment: AbsolutePath
  readonly now: number
  /** Läufe, die nur auf einen Menschen warten (`idle.ts`). */
  readonly idle: ReadonlySet<string>
  /** Die Fassung, die starten würde. */
  readonly definition: WorkflowDefinition
  /** Ob es neben der Fastlane des Rechners darf; ohne Angabe gibt es keine. */
  readonly turn?: Turn | undefined
}

/** Der Stand auf GitHub, solange er für jetzt gilt. */
export function currentReading(
  facts: PullRequestFacts | undefined,
  environment: AbsolutePath,
  now: number
): Exclude<FactsReading, { reason: unknown }> | undefined {
  const reading = facts?.latest(environment)
  return reading && !('reason' in reading) && now <= reading.until ? reading : undefined
}

/** Wem der Pull Request gehört, nach dem letzten Lesen; ohne Zuweisung und Login startet nichts. */
export function assignmentOf(
  pull: NonNullable<Deferred['pull']>,
  facts: PullRequestFacts | undefined,
  environment: AbsolutePath,
  now: number
): Admission {
  const reading = currentReading(facts, environment, now)
  if (!reading) return 'wait'
  const found = reading.pulls.find(({ number }) => String(number) === pull.number)
  if (!found) return pull.mergedInto ? 'wait' : 'drop'
  if (found.fork) return 'drop'
  const { login } = reading
  if (!login || !found.assignees) return 'wait'
  if (found.assignees.some((name) => name.toLowerCase() !== login.toLowerCase())) return 'drop'
  return found.open || pull.mergedInto ? 'start' : 'drop'
}

/** `closed` am Vorkommnis: Der Pull Request ist gemergt und seine Zuweisung geprüft; beides ändert sich nicht mehr. */
function assigned({ row, item, facts, environment, now }: Asked): Admission {
  const { pull, closed } = item
  if (!pull || closed) return 'start'
  const own = assignmentOf(pull, facts, environment, now)
  if (own !== 'start') return own
  const found = currentReading(facts, environment, now)?.pulls.find(({ number }) => String(number) === pull.number)
  return !found || stillLabelled(row.trigger, found.labels) ? 'start' : 'drop'
}

function looping({ row, item, runs, now }: Asked): boolean {
  if (!item.pull) return false
  // Neu einschalten heißt: Ein Mensch hat hingesehen. Danach zählt es von vorn.
  const { since = 0 } = row
  const recent = runs.filter(
    ({ occurrence, pull, definition, checkpoints }) =>
      occurrence && pull && definition.id === row.id && (checkpoints[0]?.at ?? 0) >= Math.max(since, now - DAY)
  )
  const same = recent.filter((run) => run.pull?.number === item.pull?.number)
  return same.length >= STARTS_PER_PULL || recent.length >= (row.startsPerDay ?? STARTS_PER_DAY)
}

export function admission(asked: Asked): Admission {
  const { row, item, runs, idle, definition, turn } = asked
  const assignment = assigned(asked)
  if (assignment !== 'start') return assignment
  if (turn === 'done') return 'drop'
  if (turn === 'later') return 'wait'
  const active = runs.filter(ongoing)
  const own = active.filter((run) => run.occurrence && run.definition.id === row.id && !idle.has(run.runId))
  if (own.length >= (row.parallel ?? 1)) return 'wait'
  if (sharesWorktree(item.pull) && writes(definition)) {
    const same = active.filter(({ pull }) => pull?.number === item.pull?.number && sharesWorktree(pull))
    if (same.some((run) => writes(run.definition))) return 'wait'
  }
  return looping(asked) ? 'loop' : 'start'
}
