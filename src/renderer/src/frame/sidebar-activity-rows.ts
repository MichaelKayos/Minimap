/**
 * Die Liste der Seitenleiste unter Workflows (app-rahmen/71, Plan
 * `.scratch/app-rahmen/specs/seitenleiste.md`, Entscheidung 3; Clickdummy Variante D,
 * `workflowsList`) und die Schlüssel der Zeilen, auch für die Liste der Inbox
 * (`agent-inbox/sidebar-rows.ts`). Reine Logik ohne Vue; die Zeilen zeigt
 * `SidebarPlaceList.vue`. Workflows zeigen ihre laufenden Läufe ohne Amber.
 */
import type { SideListRow } from './sidebar-lists'

/** Schlüssel der Zeilen: ein Eintrag, der dich braucht, oder eine Unterhaltung. */
export const ACTION = 'action:'
export const THREAD = 'thread:'
const WORKFLOW = 'workflow:'
const RUN = 'run:'

/** Was der Schlüssel einer Zeile öffnet. */
type SideListTarget =
  | { kind: 'action'; id: string }
  | { kind: 'thread'; id: string }
  | { kind: 'workflow'; file: string }
  | { kind: 'run'; id: string }

/** Der Schlüssel zurück zu dem, was er öffnet; ein unbekannter öffnet nichts. */
export function sideListTarget(key: string): SideListTarget | undefined {
  if (key.startsWith(ACTION)) return { kind: 'action', id: key.slice(ACTION.length) }
  if (key.startsWith(THREAD)) return { kind: 'thread', id: key.slice(THREAD.length) }
  if (key.startsWith(WORKFLOW)) return { kind: 'workflow', file: key.slice(WORKFLOW.length) }
  if (key.startsWith(RUN)) return { kind: 'run', id: key.slice(RUN.length) }
  return undefined
}

/**
 * Was eine Zeile der Liste unter Workflows auf der Seite Workflows wählt: den Workflow
 * oder den Lauf; ein anderer Schlüssel nichts. Gemeinsam für Klick und neuen Tab
 * (app-rahmen/92).
 */
export function workflowListTarget(key: string): { definition: string } | { run: string } | undefined {
  const target = sideListTarget(key)
  if (target?.kind === 'workflow') return { definition: target.file }
  if (target?.kind === 'run') return { run: target.id }
  return undefined
}

/** Ein Workflow der Bibliothek, so weit die Liste ihn braucht. */
interface WorkflowEntry {
  file: string
  id: string
  name: string
  archived: boolean
}

/** Ein laufender Lauf (`workflow-runs.ts`, `active`). */
interface ActiveRun {
  runId: string
  definition: { id: string; name: string }
  checkpoints: readonly { state: { status: string } }[]
  /** Minimap hält ihn für eine Fastlane an (workflows/90). */
  halted?: boolean | undefined
}

interface WorkflowListWords {
  /** Das Zustandswort eines Laufs, etwa „Läuft“. */
  state(status: string | undefined): string
  halted: string
}

function runRow(run: ActiveRun, depth: number, openRun: string | undefined, words: WorkflowListWords): SideListRow {
  const status = run.checkpoints.at(-1)?.state.status
  return {
    key: RUN + run.runId,
    title: run.definition.name,
    meta: run.halted ? words.halted : words.state(status),
    ...(status === 'running' && { tone: 'running' as const }),
    depth,
    current: openRun === run.runId
  }
}

/**
 * Je Workflow eine Zeile mit Symbol und Name, darunter eingerückt seine laufenden Läufe mit
 * ihrem Zustandswort, „Läuft“ in Blau. Archivierte Workflows fehlen wie in der Bibliothek,
 * außer ein Lauf von ihnen läuft noch. Läufe, deren Workflow fehlt, stehen am Ende. Offen
 * ist der gewählte Workflow oder der Lauf auf der Seite Workflows.
 */
export function workflowRows(
  workflows: readonly WorkflowEntry[],
  runs: readonly ActiveRun[],
  open: { definition?: string | undefined; run?: string | undefined } | undefined,
  words: WorkflowListWords
): SideListRow[] {
  // Entwurf und Fassungen eines Workflows teilen die id; seine Läufe stehen nur unter der ersten Zeile.
  const known = new Set<string>()
  const rows = workflows.flatMap((workflow) => {
    const own = known.has(workflow.id) ? [] : runs.filter((run) => run.definition.id === workflow.id)
    known.add(workflow.id)
    if (workflow.archived && !own.length) return []
    const head: SideListRow = {
      key: WORKFLOW + workflow.file,
      icon: 'workflow',
      title: workflow.name,
      current: !!open?.definition && open.definition === workflow.file
    }
    return [head, ...own.map((run) => runRow(run, 2, open?.run, words))]
  })
  const orphans = runs.filter((run) => !known.has(run.definition.id)).map((run) => runRow(run, 0, open?.run, words))
  return [...rows, ...orphans]
}
