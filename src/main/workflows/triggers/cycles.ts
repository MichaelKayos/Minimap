import type { WorkflowDefinition, WorkflowNode } from '../../../shared/workflows/model'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import { triggerOf, type Trigger } from '../../../shared/workflows/triggers'
import { carriesPull } from '../../../shared/workflows/trigger-events'
import { serviceAction } from '../../../shared/workflows/service'
import { gitAction } from '../../../shared/workflows/git'
import { asObject } from '../../../shared/util/as-object'

const normalized = (path: string) => path.normalize('NFC').toLowerCase()

/** Git-Aufgaben, die HEAD bewegen; ihr neuer Hash steht im Laufjournal (`<Knoten>.head`, `workflows/git`). */
const MOVES_HEAD = ['commit', 'merge', 'rebase']

/**
 * Ob der Auslöser auf einen neuen HEAD hört, den die Laufzeit gegen das Laufjournal prüft (`commitLineage`): Kurzform
 * `git` oder `git.head-moved`. Die übrigen `git.*` prüft weiter die Aktivierung.
 */
function onHead(trigger: Trigger) {
  return trigger.kind === 'git' || (trigger.kind === 'event' && trigger.event === 'git.head-moved')
}

/** Ein Ereignis auf Tickets oder Dateien nennt keinen Pfad im Auslöser: Jede Schreibaufgabe kann es auslösen. */
function onFiles(trigger: Trigger) {
  return trigger.kind === 'event' && (trigger.event.startsWith('ticket.') || trigger.event.startsWith('files.'))
}

// Skripte und delegierte Arbeit können auch die beobachtete Datei selbst
// verändern. Ihre Zielangabe begrenzt die tatsächlichen Schreibziele nicht.
function writes(node: WorkflowNode, trigger: Trigger) {
  if (['prompt', 'agent', 'call'].includes(node.kind)) return true
  if (node.kind !== 'service') return false
  const git = gitAction(node)
  // Den eigenen Commit erkennt der Auslöser zur Laufzeit am Laufjournal (`ownCommit`).
  if (git) return !['compare', 'resolve'].includes(git.operation) && !onHead(trigger)
  const action = serviceAction(node)
  if (!action) return asObject(node.settings?.['action'])['kind'] !== 'http'
  if (action.kind === 'file' || action.kind === 'ticket') {
    if (onFiles(trigger)) return true
    return 'path' in trigger && normalized(action.target) === normalized(trigger.path)
  }
  if (action.kind === 'message') return 'path' in trigger && normalized(trigger.path).startsWith('.minimap/chats/')
  return true
}

function causes(source: WorkflowDefinition, target: WorkflowDefinition) {
  const trigger = triggerOf(target)
  if (!trigger || trigger.kind === 'manual' || trigger.kind === 'schedule') return false
  if (trigger.kind === 'completion') return source.id === trigger.workflowId
  // Ereignisse der Läufe tragen ihren Lauf; die Herkunftskette prüft `ancestry` zur Laufzeit.
  if (trigger.kind === 'event' && trigger.event.startsWith('workflow.')) return false
  // Was ein Agent an einem Pull Request auslöst, sieht aus wie vom Menschen: Zur Laufzeit begrenzt es `admission.ts`.
  if (trigger.kind === 'event' && carriesPull(trigger.event)) return false
  return source.nodes.some((node) => writes(node, trigger))
}

/** Nur ein Rückweg zur geprüften Definition ist für diese Aktivierung ein Kreis. */
export function circular(doc: WorkflowDefinition, others: WorkflowDefinition[]) {
  const reached = new Set([doc])
  for (const source of reached) {
    if (causes(source, doc)) return true
    for (const other of others) if (!reached.has(other) && causes(source, other)) reached.add(other)
  }
  return false
}

/**
 * Die Herkunftskette eines Laufs als Workflow-IDs: Aufrufer, Ursprung eines Neustarts oder einer Abzweigung und die
 * Kette, die sein Auslöser mitgab. `undefined`, wenn sie `target` enthält (ein Kreis), abbricht oder zu lang wird.
 */
export function ancestry(run: WorkflowRun, all: WorkflowRun[], target: string) {
  const lineage = new Set<string>()
  let current: WorkflowRun | undefined = run
  const visited = new Set<string>()
  while (current) {
    if (visited.has(current.runId) || visited.size >= 32) return undefined
    visited.add(current.runId)
    lineage.add(current.definition.id)
    for (const id of current.occurrence?.lineage ?? []) lineage.add(id)
    if (!current.source) break
    const parent: string = current.source.runId
    current = all.find((r) => r.runId === parent)
    if (!current) return undefined
  }
  return lineage.has(target) || lineage.size > 32 ? undefined : [...lineage]
}

/** Ob eine Git-Aufgabe des Laufs HEAD auf `hash` setzte. */
function committed(run: WorkflowRun, hash: string) {
  const keys = run.definition.nodes
    .filter((node) => MOVES_HEAD.includes(gitAction(node)?.operation ?? ''))
    .map((node) => node.id + '.head')
  return keys.length > 0 && run.checkpoints.some((point) => keys.some((key) => point.state.values[key] === hash))
}

/**
 * Wem der Commit `hash` gehört (architecture/129): Die Ereignisse `git.*` tragen kein Feld `run`, ihr Wächter kennt den
 * Schreiber nicht. Darum gleicht der Auslöser mit dem Laufjournal ab: Hat ein Lauf diesen Commit geschrieben, erbt das
 * Ereignis dessen Herkunftskette; enthält sie den Workflow `target`, ist es sein eigener (`undefined`, kein Start).
 * Ein Commit eines anderen, auch eines Menschen nach dem Lauf, hat einen anderen Hash und startet.
 */
export function commitLineage(hash: string, all: WorkflowRun[], target: string): string[] | undefined {
  const writer = all.find((run) => !run.testNodeId && committed(run, hash))
  return writer ? ancestry(writer, all, target) : []
}
