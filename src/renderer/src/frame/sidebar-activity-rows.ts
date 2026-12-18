/**
 * Die Listen der Seitenleiste unter Inbox und Workflows (app-rahmen/71, Plan
 * `.scratch/app-rahmen/specs/seitenleiste.md`, Entscheidung 3; Clickdummy Variante D,
 * `inboxList` und `workflowsList`). Reine Logik ohne Vue; die Zeilen zeigt
 * `SidebarPlaceList.vue`. „Braucht dich“ sind genau die Einträge, die das Ribbon zählt
 * (`inbox-attention.ts`, `items`); Workflows zeigen ihre laufenden Läufe ohne Amber.
 */
import type { InboxAttentionItem } from '../../../shared/agent-inbox/questions'
import { matchesFilter, type InboxRow } from '../agent-inbox/threads'
import type { SideListGroup, SideListRow } from './sidebar-lists'

/** Schlüssel der Zeilen: ein Eintrag, der dich braucht, oder eine Unterhaltung. */
const ACTION = 'action:'
const THREAD = 'thread:'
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

/** Was die Liste der Inbox liest; `open` nur, solange die Seite Inbox steht. */
export interface InboxListSource {
  attention: readonly InboxAttentionItem[]
  rows: readonly InboxRow[]
  open: { selected?: string | null | undefined; action?: string | null | undefined } | undefined
}

interface InboxListWords {
  needs: string
  others: string
  /** Der Name eines Absenders, „Du“ für dich. */
  sender(participant: string): string
  /** Die Zeit rechts, kurz. */
  time(timestamp: string): string
}

/**
 * Die Inbox in zwei Abschnitten: zuerst „Braucht dich“ in der Folge der Seite (dringend
 * zuerst), dann die übrigen offenen Unterhaltungen, neueste zuerst. Je Zeile Absender und
 * Betreff, rechts die Zeit. Ist ein Eintrag beantwortet, fehlt er in `attention`, und seine
 * Unterhaltung steht unter den übrigen. Archivierte fehlen; leere Abschnitte auch.
 */
export function inboxGroups(source: InboxListSource, words: InboxListWords): SideListGroup[] {
  const threads = new Map(source.rows.map((row) => [row.thread.id, row]))
  const waiting = new Set(source.attention.map(({ threadId }) => threadId))
  const actionOpen = source.attention.some(({ id }) => id === source.open?.action)
  const needs = source.attention.flatMap((item): SideListRow[] => {
    const row = threads.get(item.threadId)
    const message = row?.thread.messages.find(({ id }) => id === item.messageId)
    if (!row || !message) return []
    return [
      {
        key: ACTION + item.id,
        title: `${words.sender(message.from)}: ${item.title}`,
        meta: words.time(message.createdAt),
        current: source.open?.action === item.id
      }
    ]
  })
  const others = source.rows
    .filter((row) => matchesFilter(row, 'all') && !waiting.has(row.thread.id))
    .map(({ thread, latest }): SideListRow => {
      const from = latest?.from ?? thread.createdBy
      return {
        key: THREAD + thread.id,
        title: `${words.sender(from)}: ${thread.title}`,
        meta: words.time(latest?.createdAt ?? thread.createdAt),
        current: !actionOpen && source.open?.selected === thread.id
      }
    })
  const groups: SideListGroup[] = []
  if (needs.length) groups.push({ key: 'needs', heading: words.needs, tone: 'needs-you', rows: needs })
  if (others.length) groups.push({ key: 'others', heading: words.others, rows: others })
  return groups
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
}

interface WorkflowListWords {
  /** Das Zustandswort eines Laufs, etwa „Läuft“. */
  state(status: string | undefined): string
}

function runRow(run: ActiveRun, depth: number, openRun: string | undefined, words: WorkflowListWords): SideListRow {
  const status = run.checkpoints.at(-1)?.state.status
  return {
    key: RUN + run.runId,
    title: run.definition.name,
    meta: words.state(status),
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
  const known = new Set(workflows.map(({ id }) => id))
  const rows = workflows.flatMap((workflow) => {
    const own = runs.filter((run) => run.definition.id === workflow.id)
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
