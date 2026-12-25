/**
 * Ein Promptschritt endet durch geprüfte Fakten (workflows/73, ADR 0050). Nach dem Senden steht im Journal die Frage
 * `FactsMarker` mit Beginn und Frist; der Takt des Monitors prüft sie und antwortet selbst, höchstens einmal je
 * wartendem Aufruf. Nach einem Neustart findet er dieselbe Frage wieder und prüft weiter: Der Auftrag geht nicht noch
 * einmal raus, und die Frist zählt ab dem ursprünglichen Beginn.
 *
 * Die Regel:
 * - Arbeitet die Session, wartet der Schritt bis zur Frist, auch wenn die Bedingungen schon gelten: Ein weiterer
 *   Commit kann sie noch ändern.
 * - Wartet sie auf einen Menschen, gilt sie als arbeitend. In einem unbeaufsichtigten Lauf braucht er dich, wenn sie
 *   `QUIET` lang wartet, nicht erst zur Frist (workflows/74).
 * - Ruht oder endet sie und bleibt es `QUIET` so (GitHub meldet die CI erst kurz nach dem Push), liest Minimap einmal
 *   frisch. Gilt alles, ist der Schritt fertig. Fehlt nur das Ende der CI auf dem aktuellen Commit, wartet er
 *   weiter bis zur Frist; ein Lesen, das dabei scheitert, ändert daran nichts. Sonst, auch ohne lesbares GitHub,
 *   braucht er dich.
 * - Lässt sich nicht sagen, ob die Session arbeitet, endet der Schritt nur mit erfüllten Bedingungen oder der Frist.
 * - Mit der Frist liest Minimap noch einmal: Gilt alles, ist er fertig, sonst braucht er dich.
 * - Hielt Minimap den Lauf an (workflows/84), verschiebt sich die Frist um die Dauer, und die Ruhe der Session zählt
 *   erst ab dem Fortsetzen. Beginn und Commit des Schritts bleiben: Ein frisches Label gilt weiter.
 *
 * „Braucht dich“ ist dieselbe Frage wie bei einer Bestätigung (`humanQuestion`): abschließen, ablehnen und wiederholen
 * oder beenden. Bis dahin nimmt der Monitor keine Antwort von außen an, und auch die eigene zählt nicht als Wort: Vor
 * dem Abschluss liest der Ausführer den Stand noch einmal. Endete die App zwischen Antwort und Abschluss, ist der
 * Schritt ungewiss (`unknown`), und ein Mensch gleicht ab wie sonst.
 */
import type { AbsolutePath, SessionId } from '../../../shared/brands'
import { factsOf, humanQuestion, readFactsMarker, type FactsMarker } from '../../../shared/workflows/facts'
import { haltedFor, haltEndedAt } from '../../../shared/workflows/halt'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import type { WindowConnection } from '../../ports/connection'
import type { FactsReading, PullRequestFacts } from '../../ports/pull-request-facts'
import type { WorkflowExecution, WorkflowExecutor, WorkflowOutcome } from '../executor'
import type { createDispatch } from '../monitor/dispatch'
import type { createWorkflowRuns } from '../runs'
import { factTargets, standingOf } from './facts'
import { openPoint } from './open-point'

/** So lange ruht die Session ohne Unterbrechung, bevor ihr Ergebnis zählt. */
export const QUIET = 2 * 60_000

const MET = 'met'
const OPEN = 'open'
type Verdict = typeof MET | typeof OPEN

/**
 * `asking`, wenn sie auf einen Menschen wartet; `unlisted`, wenn die Liste gelesen ist und sie nicht darin steht. Ohne
 * Wert lässt es sich nicht sagen: Die Liste ist noch nicht gelesen oder nicht lesbar.
 */
export type SessionActivity = 'working' | 'asking' | 'resting' | 'unlisted' | undefined

export interface FactSources {
  /** Der Stand der Pull Requests; ohne die Erweiterung, die ihn liest, keiner. */
  facts?: (() => PullRequestFacts | undefined) | undefined
  sessionActivity?: ((environment: AbsolutePath, session: SessionId) => Promise<SessionActivity>) | undefined
}

/** Was der Takt sich je Frage merkt; nach einem Neustart beginnt es neu. */
interface Memory {
  quietSince?: number | undefined
  askingSince?: number | undefined
  /** Das eigene Lesen: ab wann es zählt und ob es zu Ende ist. */
  read?: { from: number; done: boolean } | undefined
  /** Nach dem Ende der Session lief nur noch die CI. */
  awaitingChecks: boolean
  /** Der Halt, nach dem dies gemerkt ist; nach einem weiteren beginnt es neu. */
  halt?: number | undefined
}

function standing(run: WorkflowRun, marker: FactsMarker, reading: FactsReading | undefined) {
  if (!reading || 'reason' in reading || reading.at < marker.since) return 'unread' as const
  const facts = factsOf(run.definition.nodes.find(({ id }) => id === marker.nodeId)?.settings?.['completion'])
  const targets = facts && factTargets(facts, run.checkpoints.at(-1)?.state.values ?? {})
  return targets ? standingOf(targets, reading.pulls, marker) : ('open' as const)
}

type Pending = WorkflowRun['checkpoints'][number]['state']['pending'][number]

/** Die Frage eines wartenden Aufrufs, wenn sie zu ihm gehört. */
function markerOf(run: WorkflowRun, pending: Pending): FactsMarker | undefined {
  const marker = pending.status === 'waiting' ? readFactsMarker(pending.questionId) : undefined
  return marker?.runId === run.runId && marker.nodeId === pending.nodeId ? marker : undefined
}

/** Ob der Lauf Bedingungen prüft oder gerade abschließt: Dann liest die Erweiterung weiter. */
export function checksFacts(run: WorkflowRun): boolean {
  return !!run.checkpoints.at(-1)?.state.pending.some((pending) => {
    if (pending.status !== 'running') return !!markerOf(run, pending)
    const issuing = run.checkpoints.find(({ issued }) => issued.includes(pending.invocationId))
    return !!readFactsMarker(issuing?.questionId)
  })
}

export function createFactsWait(sources: FactSources, now: () => number) {
  const memories = new Map<string, Memory>()

  /** Das jüngste Lesen, das nicht vor `from` begann; fehlt es, liest Minimap einmal selbst. */
  function fresh(memory: Memory, environment: AbsolutePath, from: number): FactsReading | 'pending' | undefined {
    const port = sources.facts?.()
    if (!port) return undefined
    const latest = port.latest(environment)
    if (latest && latest.at >= from) return latest
    if (memory.read?.from === from) return memory.read.done ? undefined : 'pending'
    const read = { from, done: false }
    memory.read = read
    // Der Takt wartet nicht auf das Netz: Das Ergebnis sieht er beim nächsten Mal.
    port.read(environment).then(
      (possible) => {
        if (possible) read.done = true
        else memory.read = undefined
      },
      () => (read.done = true)
    )
    return 'pending'
  }

  function atDeadline(memory: Memory, environment: AbsolutePath, run: WorkflowRun, marker: FactsMarker, due: number) {
    const reading = fresh(memory, environment, due)
    if (reading === 'pending') return undefined
    return standing(run, marker, reading) === 'met' ? MET : OPEN
  }

  /** Nach dem Ende der Session; ohne bekannten Stand der Session entscheidet nur ein erfülltes Ergebnis. */
  function atRest(memory: Memory, result: ReturnType<typeof standing>, activity: SessionActivity) {
    if (result === 'met') return MET
    if (!activity || activity === 'unlisted') return undefined
    if (result === 'running') memory.awaitingChecks = true
    return result === 'running' || (result === 'unread' && memory.awaitingChecks) ? undefined : OPEN
  }

  async function verdictOf(
    memory: Memory,
    environment: AbsolutePath,
    run: WorkflowRun,
    marker: FactsMarker
  ): Promise<Verdict | undefined> {
    const at = now()
    const due = marker.due + haltedFor(run, marker.since, at)
    if (at >= due) return atDeadline(memory, environment, run, marker, due)
    const activity = await sources.sessionActivity?.(environment, marker.sessionId).catch(() => undefined)
    if (activity !== 'asking') memory.askingSince = undefined
    else memory.askingSince ??= at
    // Einem unbeaufsichtigten Lauf sieht niemand zu: Eine Frage der Session wird bald seine eigene (workflows/74).
    if (run.unattended && memory.askingSince !== undefined && at - memory.askingSince >= QUIET) return OPEN
    if (activity === 'working' || activity === 'asking') {
      Object.assign(memory, { quietSince: undefined, read: undefined, awaitingChecks: false })
      return undefined
    }
    memory.quietSince ??= at
    const from = memory.quietSince + QUIET
    const reading = at < from ? 'pending' : fresh(memory, environment, from)
    if (reading === 'pending') return undefined
    return atRest(memory, standing(run, marker, reading), activity)
  }

  /** Prüft die offenen Bedingungen eines Laufs und beantwortet höchstens eine Frage je Takt. */
  async function resume(
    environment: AbsolutePath,
    run: WorkflowRun,
    runs: ReturnType<typeof createWorkflowRuns>,
    accept: ReturnType<typeof createDispatch>['accept'],
    page: WindowConnection | undefined,
    owns: () => boolean
  ) {
    const last = openPoint(run)
    if (!last) return
    for (const pending of last.state.pending) {
      const marker = markerOf(run, pending)
      if (!marker || !pending.questionId) continue
      const key = run.runId + ':' + String(pending.invocationId)
      const halt = haltEndedAt(run)
      const known = memories.get(key)
      const memory: Memory = known && known.halt === halt ? known : { awaitingChecks: false, halt }
      memories.set(key, memory)
      const verdict = await verdictOf(memory, environment, run, marker)
      if (!owns()) return
      if (!verdict) continue
      const { runId, revision, invocationId, questionId } = pending
      const answered = runs.apply(
        { kind: 'answer', runId, revision, invocationId, questionId, answer: verdict },
        last.sequence
      )
      if (!('reason' in answered)) memories.delete(key)
      accept(answered, page)
      return
    }
  }

  /** Die Fortsetzung nach der eigenen Antwort: fertig nur mit einem Stand, der jetzt noch gilt. */
  function settle({ run, command, environment }: WorkflowExecution, marker: FactsMarker): WorkflowOutcome {
    const { invocationId } = command
    if (command.kind !== 'resume' || command.answer !== MET)
      return { kind: 'ask', questionId: humanQuestion({ ...marker, invocationId }) }
    if (standing(run, marker, sources.facts?.()?.latest(environment)) === 'met') return { kind: 'complete' }
    return { kind: 'ask', questionId: JSON.stringify({ ...marker, invocationId }) }
  }

  /** Nimmt einem Ausführer die Fortsetzung eines geprüften Schritts ab; alles andere bleibt bei ihm. */
  function guard(executor: WorkflowExecutor): WorkflowExecutor {
    return {
      available: executor.available,
      async execute(input) {
        const marker = input.command.kind === 'resume' ? readFactsMarker(input.questionId) : undefined
        return marker ? { value: settle(input, marker) } : executor.execute(input)
      }
    }
  }
  return { resume, guard }
}
