/**
 * Die Ansicht eines Fensters für die Agenten-API (agenten-zugriff/05, Anwendungsfall 1 in
 * `.scratch/agenten-zugriff/specs/agenten-api.md`): was die Oberfläche je Fenster meldet und was
 * `view.show` (Ticket 08) daraus zeigt. Nur Kennungen und kurze Texte, nie Dateiinhalte,
 * Terminalausgaben oder Chatverläufe. Rein, ohne Node und Electron.
 */
import * as v from 'valibot'
import { sessionIdSchema } from '../brands'
import { sessionStatuses } from '../session'

/** Höchstlänge eines Titels (Session, Terminal, Lauf, Feature); die Oberfläche kürzt vorher darauf. */
export const MAX_VIEW_TITLE = 200
/** Höchstlänge eines Pfads der Ansicht. */
const MAX_VIEW_PATH = 1024
/** Höchstzahl weiterer Felder einer geteilten Ansicht. */
export const MAX_VIEW_PANES = 8

const title = v.pipe(v.string(), v.maxLength(MAX_VIEW_TITLE))
const path = v.pipe(v.string(), v.nonEmpty(), v.maxLength(MAX_VIEW_PATH))
const count = v.pipe(v.number(), v.integer(), v.minValue(0))
const line = v.pipe(v.number(), v.integer(), v.minValue(1))

/** Der Status einer Session als Wort der API; `unknown`, solange die Oberfläche ihn nicht kennt. */
const sessionStatusWords = [...sessionStatuses, 'unknown'] as const
export type SessionStatusWord = (typeof sessionStatusWords)[number]

/** Wogegen ein Diff vergleicht: Index, Arbeitsordner, ein Commit, ein Stash oder der Branch eines Worktrees. */
const DIFF_BASES = ['head', 'index', 'worktree', 'commit', 'stash', 'branch'] as const
export type DiffBase = (typeof DIFF_BASES)[number]

const countsSchema = v.strictObject({
  'needs-you': v.optional(count),
  free: v.optional(count),
  running: v.optional(count),
  ended: v.optional(count),
  unknown: v.optional(count)
})

const viewSubjectSchema = v.variant('kind', [
  v.strictObject({ kind: v.literal('grid'), counts: countsSchema }),
  v.strictObject({
    kind: v.literal('file'),
    /** Relativ zum Ordner der Umgebung, sonst der Pfad, wie die Oberfläche ihn kennt. */
    entry: path,
    line: v.optional(line),
    selection: v.optional(v.strictObject({ from: line, to: line }))
  }),
  v.strictObject({ kind: v.literal('diff'), entry: path, base: v.picklist(DIFF_BASES) }),
  v.strictObject({
    kind: v.literal('session'),
    sessionId: sessionIdSchema,
    title,
    status: v.picklist(sessionStatusWords)
  }),
  v.strictObject({ kind: v.literal('shell'), terminalId: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)), title }),
  /** Ein Workflow-Lauf im Feld; der Spec kennt ihn noch nicht, der Composer schon. */
  v.strictObject({ kind: v.literal('run'), title }),
  v.strictObject({ kind: v.literal('board'), feature: title, ticket: v.optional(path), filter: v.optional(title) }),
  v.strictObject({ kind: v.literal('features'), epic: v.optional(title) }),
  v.strictObject({ kind: v.picklist(['review', 'worktree']), path: v.nullable(path) }),
  /** Einfache Seiten: Einstellungen, Archiv, Kosten, Workflows … */
  v.strictObject({ kind: v.literal('page'), page: title })
])
export type ViewSubject = v.InferOutput<typeof viewSubjectSchema>

const VISIBILITIES = ['shown', 'unfocused', 'minimized', 'tray'] as const
export type Visibility = (typeof VISIBILITIES)[number]
const visibilitySchema = v.picklist(VISIBILITIES)

export const windowReferenceSchema = v.strictObject({
  kind: v.literal('window'),
  windowId: v.pipe(v.string(), v.nonEmpty(), v.maxLength(64))
})
export type WindowReference = v.InferOutput<typeof windowReferenceSchema>

/**
 * Was die Oberfläche je Fenster meldet (`view.changed`): die Ansicht, weitere sichtbare Felder
 * und der Schalter „Seite mitsenden“ des Fensters (Q2).
 */
export const viewReportSchema = v.strictObject({
  subject: viewSubjectSchema,
  panes: v.optional(v.pipe(v.array(viewSubjectSchema), v.maxLength(MAX_VIEW_PANES))),
  included: v.boolean()
})
export type ViewReport = v.InferOutput<typeof viewReportSchema>

/** Kürzt einen Titel auf `MAX_VIEW_TITLE`, damit das Schema die Meldung nicht abweist. */
export function viewTitle(text: string): string {
  return text.length > MAX_VIEW_TITLE ? text.slice(0, MAX_VIEW_TITLE - 1) + '…' : text
}

/** Kürzt einen Pfad auf `MAX_VIEW_PATH`; ein leerer gilt nicht. */
export function viewPath(text: string): string | undefined {
  if (!text) return undefined
  return text.length > MAX_VIEW_PATH ? text.slice(0, MAX_VIEW_PATH) : text
}

/** Höchstlänge des Textes einer Ansicht, wie ein Zitat im Composer (`viewText`). */
export const MAX_VIEW_TEXT = 4096

/**
 * Was `view.show` antwortet (agenten-zugriff/08): die Ansicht eines Fensters, strukturiert und als Text. Nur Verweise,
 * kein Feld für Dateiinhalte, Terminalausgaben oder Verläufe.
 */
export const viewSnapshotSchema = v.strictObject({
  window: windowReferenceSchema,
  environment: path,
  visibility: visibilitySchema,
  /** ISO-Zeit der letzten Meldung der Oberfläche. */
  observedAt: v.pipe(v.string(), v.isoTimestamp()),
  subject: viewSubjectSchema,
  panes: v.optional(v.pipe(v.array(viewSubjectSchema), v.maxLength(MAX_VIEW_PANES))),
  /** Dieselbe Fassung wie das Zitat im Composer. */
  text: v.pipe(v.string(), v.maxLength(MAX_VIEW_TEXT))
})
export type ViewSnapshot = v.InferOutput<typeof viewSnapshotSchema>

/** Ein Fenster in `view.windows`: Verweis, Sichtbarkeit und Zeit der letzten Meldung, nie was es zeigt. */
export const viewWindowSchema = v.strictObject({
  window: windowReferenceSchema,
  visibility: visibilitySchema,
  observedAt: v.pipe(v.string(), v.isoTimestamp())
})
