/**
 * Ein Workflow-Zweig wartet auf eine benannte Entscheidung der Interaktionsseiten (agent-driven-interactions/22, Q47).
 * Der Schritt ist eine Menschaufgabe mit `wait: { kind: 'decision' }`: Beim Ausführen hält er die Interaktions-ID im
 * Journal fest (die Frage-ID), und nur dieser Zweig wartet; andere Zweige plant die Engine weiter ein. Der Abgleich
 * im Takt des Monitors fragt den Port und antwortet höchstens einmal je wartendem Aufruf, mit der erwarteten
 * Journalfolge: Eine zweite Zustellung, ein zweites Fenster oder ein Neustart finden den Aufruf nicht mehr wartend.
 *
 * Ablehnung, Ablauf, Schließen und eine andere Option lehnen den Schritt ab (`reject`); eigener Text, eine fehlende
 * Interaktion und eine ausstehende Antwort lassen ihn warten. Eine Hand-Antwort und einen Abgleich „erledigt“ von
 * Hand nimmt `monitor.control` nicht an (`manualRelease`). Vor dem Abschluss liest der Ausführer die Freigabe erneut;
 * ohne Port gibt nichts frei. Endete die App zwischen Antwort und Fortsetzung, ist die Fortsetzung ungewiss
 * (`unknown`); der Abgleich hier liest dann die Entscheidung erneut, statt den Schritt zu wiederholen.
 */
import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import { unspent } from '../../../shared/interactions/decision-release'
import { templateReferences } from '../../../shared/workflows/bindings'
import type { RunControl } from '../../../shared/contract/workflow-runs'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import type { WorkflowNode } from '../../../shared/workflows/model'
import { waitSchema, type DecisionWait } from '../../../shared/workflows/triggers'
import type { WindowConnection } from '../../ports/connection'
import type { WorkflowDecisions } from '../../ports/workflow-decisions'
import type { WorkflowExecutor } from '../executor'
import type { createDispatch } from '../monitor/dispatch'
import type { createWorkflowRuns } from '../runs'

const ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$/
const marker = v.pipe(
  v.string(),
  v.parseJson(),
  v.strictObject({
    decision: v.literal(true),
    interactionId: v.pipe(v.string(), v.regex(ID_PATTERN)),
    // Die Freigabe, die schon galt, als der Schritt zu warten begann: Sie gibt ihn nicht frei (Schleife, neuer Lauf).
    spent: v.optional(v.pipe(v.string(), v.regex(ID_PATTERN)))
  })
)
type Marker = v.InferOutput<typeof marker>
const RELEASED = 'released'
const REFUSED = 'refused'

export type DecisionSource = () => WorkflowDecisions | undefined

function decisionWaitOf(node: WorkflowNode | undefined): DecisionWait | undefined {
  if (node?.kind !== 'human') return undefined
  const parsed = v.safeParse(waitSchema, node.settings?.['wait'])
  return parsed.success && parsed.output.kind === 'decision' ? parsed.output : undefined
}

export function waitsForDecision(node: WorkflowNode) {
  return decisionWaitOf(node) !== undefined
}

const releaseOf = (wait: DecisionWait) => ({
  field: wait.field ?? 'optionId',
  values: wait.approve,
  ...(wait.version !== undefined && { version: wait.version })
})

/** Die feste ID oder genau ein Verweis `{{knoten.feld}}` auf einen Wert des Laufs. */
function interactionIdOf(wait: DecisionWait, run: WorkflowRun): string | undefined {
  const names = templateReferences(wait.interactionId)
  if (names?.length !== 1) return names?.length === 0 ? asId(wait.interactionId) : undefined
  return asId(run.checkpoints.at(-1)?.state.values[names[0] ?? ''])
}

const asId = (value: unknown) => (typeof value === 'string' && ID_PATTERN.test(value) ? value : undefined)

/** Das Urteil für diesen Aufruf: Eine beim Fragen schon geltende Freigabe zählt nicht. */
async function verdictFor(port: WorkflowDecisions, environment: AbsolutePath, asked: Marker, wait: DecisionWait) {
  const verdict = await port.verdict(environment, asked.interactionId, releaseOf(wait))
  return unspent(verdict, asked.spent ? [asked.spent] : [])
}

function markerOf(questionId: string | undefined): Marker | undefined {
  const parsed = v.safeParse(marker, questionId)
  return parsed.success ? parsed.output : undefined
}

/** Die Frage des Schritts: welche Interaktion, und bei fester ID die Freigabe, die beim Fragen schon galt. */
async function askFor(port: WorkflowDecisions, environment: AbsolutePath, wait: DecisionWait, interactionId: string) {
  // Nur bei fester ID: Eine Freigabe von vorher gehört einem früheren Lauf. Eine ID aus dem Lauf gehört ihm selbst.
  const fixed = templateReferences(wait.interactionId)?.length === 0
  const before = fixed ? await port.verdict(environment, interactionId, releaseOf(wait)) : undefined
  const spent = before?.kind === 'released' ? { spent: before.eventId } : {}
  return JSON.stringify({ decision: true, interactionId, ...spent })
}

/** Die Fortsetzung: nur mit Freigabe, die beim erneuten Lesen noch gilt. */
async function resumed(
  port: WorkflowDecisions,
  environment: AbsolutePath,
  wait: DecisionWait,
  asked: Marker | undefined
) {
  if (!asked) return false
  // Erneut lesen: Zwischen Abgleich und Ausführung kann eine Korrektur oder ein Ablauf liegen.
  return (await verdictFor(port, environment, asked, wait)).kind === 'released'
}

export function decisionExecutor(decisions: DecisionSource): WorkflowExecutor {
  return {
    available: waitsForDecision,
    async execute({ node, run, command, questionId, environment }) {
      const wait = decisionWaitOf(node)
      const port = decisions()
      if (!wait || !port) return { value: { kind: 'reject' } }
      if (command.kind === 'resume') {
        const released = command.answer === RELEASED && (await resumed(port, environment, wait, markerOf(questionId)))
        return { value: { kind: released ? 'complete' : 'reject' } }
      }
      const interactionId = interactionIdOf(wait, run)
      if (!interactionId) return { value: { kind: 'fail' } }
      return { value: { kind: 'ask', questionId: await askFor(port, environment, wait, interactionId) } }
    }
  }
}

/**
 * Eine Hand-Antwort auf einen Entscheidungsschritt oder ein Abgleich „erledigt“ seiner Fortsetzung gäbe den Zweig
 * ohne Entscheidung frei; ein Abgleich „fehlgeschlagen“ bleibt erlaubt.
 */
export function manualRelease(input: RunControl, runs: Pick<ReturnType<typeof createWorkflowRuns>, 'get'>) {
  if (input.kind === 'answer') return markerOf(input.questionId) !== undefined
  if (input.kind !== 'reconcile' || input.outcome !== 'completed') return false
  const read = runs.get(input.runId)
  if ('reason' in read) return false
  const pending = read.run.checkpoints.at(-1)?.state.pending.find((p) => p.invocationId === input.invocationId)
  return decisionWaitOf(read.run.definition.nodes.find((n) => n.id === pending?.nodeId)) !== undefined
}

type Pending = WorkflowRun['checkpoints'][number]['state']['pending'][number]

/**
 * Was ein Aufruf des Laufs als Entscheidungsschritt fragt: wartend seine eigene Frage, ungewiss (nach einem Absturz
 * zwischen Antwort und Fortsetzung) die Frage aus dem Prüfpunkt, der die Fortsetzung erteilte.
 */
function gateOf(run: WorkflowRun, pending: Pending) {
  const wait = decisionWaitOf(run.definition.nodes.find((n) => n.id === pending.nodeId))
  const issuing = run.checkpoints.find((point) => point.issued.includes(pending.invocationId))
  const uncertain = pending.status === 'unknown' ? issuing?.questionId : undefined
  const asked = markerOf(pending.status === 'waiting' ? pending.questionId : uncertain)
  return wait && asked ? { wait, asked } : undefined
}

/** Wartend die Antwort, ungewiss der Abgleich; beides nur mit dem Urteil der Entscheidung. */
function stepFor(pending: Pending, released: boolean) {
  const { runId, revision, invocationId, questionId } = pending
  const address = { runId, revision, invocationId }
  return questionId
    ? ({ ...address, kind: 'answer', questionId, answer: released ? RELEASED : REFUSED } as const)
    : ({ ...address, kind: 'reconcile', outcome: released ? 'completed' : 'failed' } as const)
}

/** Antwortet einem wartenden Entscheidungsschritt, sobald die Entscheidung freigibt oder ablehnt; einer je Takt. */
export async function resumeDecisions(
  decisions: DecisionSource,
  environment: AbsolutePath,
  run: WorkflowRun,
  runs: ReturnType<typeof createWorkflowRuns>,
  accept: ReturnType<typeof createDispatch>['accept'],
  page: WindowConnection | undefined,
  owns: () => boolean
) {
  const port = decisions()
  const last = run.checkpoints.at(-1)
  if (!port || !last || ['paused', 'stopped', 'cancelled', 'completed'].includes(last.state.status)) return
  for (const pending of last.state.pending) {
    const gate = gateOf(run, pending)
    if (!gate) continue
    const verdict = await verdictFor(port, environment, gate.asked, gate.wait)
    if (!owns()) return
    if (verdict.kind === 'open') continue
    accept(runs.apply(stepFor(pending, verdict.kind === 'released'), last.sequence), page)
    // Der nächste Takt liest den neuen Prüfpunkt, bevor ein weiterer Zweig antwortet.
    return
  }
}
