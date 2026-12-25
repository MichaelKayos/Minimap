/**
 * Womit die App nach einem Neustart zur Seite eines Whiteboards findet (app-whiteboards/06): ein Tab, wie ihn auch
 * `layouts.json` nennt, oder die Inhalte einer Anordnung, die sich die App sonst nicht merkt (Diff, Kopie eines
 * Worktrees, Lauf eines Workflows). Jeder Pfad ist relativ zur Umgebung, auch der eines Worktrees: Die Datei steht im
 * Projekt und nennt nie einen Ordner des Rechners.
 */
import * as v from 'valibot'
import { sessionIdSchema } from '../brands'
import { worktreeDiffTarget } from '../contract/git'
import { gitDiffTarget } from '../contract/git-bar'
import { MAX_STORED_PANES } from '../contract/stored-layout'
import { storedTab, type StoredWindowTab } from '../contract/stored-tabs'
import { MAX_PATH } from '../contract/values'
import { isRelativeInside } from '../path-containment'
import { isRecord } from '../util/as-object'

const text = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_PATH))

const content = v.variant('kind', [
  v.object({ kind: v.literal('file'), path: text }),
  v.object({ kind: v.literal('session'), id: sessionIdSchema }),
  v.object({ kind: v.literal('workflowRun'), runId: text, title: v.pipe(v.string(), v.maxLength(1_000)) }),
  v.object({ kind: v.literal('ticketCopy'), path: text, worktree: text }),
  v.object({
    kind: v.literal('worktreeFile'),
    path: text,
    worktree: text,
    review: v.exactOptional(v.picklist(['committed', 'open']))
  }),
  v.object({ kind: v.literal('gitDiff'), target: gitDiffTarget }),
  v.object({ kind: v.literal('worktreeDiff'), target: worktreeDiffTarget }),
  v.object({ kind: v.literal('gitRemoteBranches') })
])

export type WhiteboardContent = v.InferOutput<typeof content>

export type WhiteboardView = StoredWindowTab | { kind: 'contents'; contents: WhiteboardContent[] }

const PATH_KEYS = new Set(['path', 'worktree', 'from'])

/** Ob kein Pfad darin absolut ist oder aus der Umgebung führt. */
function pathsInside(value: unknown): boolean {
  if (Array.isArray(value)) return value.every(pathsInside)
  if (!isRecord(value)) return true
  return Object.entries(value).every(([key, part]) =>
    PATH_KEYS.has(key) && typeof part === 'string' ? isRelativeInside(part) : pathsInside(part)
  )
}

/** Gilt für die Datei und den Vertrag. */
export const whiteboardView = v.pipe(
  v.union([
    storedTab,
    v.object({
      kind: v.literal('contents'),
      contents: v.pipe(v.array(content), v.minLength(1), v.maxLength(MAX_STORED_PANES))
    })
  ]),
  v.check((view) => pathsInside(view))
)
