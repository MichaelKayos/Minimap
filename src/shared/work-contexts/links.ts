/**
 * Verknüpfungen eines Arbeitsstands (M15, Ticket 57; D02, D31, Forschung 48). Ein Stand ohne
 * Verknüpfung ist ein freies Vorhaben und voll nutzbar; dazu kommen beliebig viele Feature-,
 * Ticket-, Branch- und Dateibezüge. Eine Verknüpfung ist ein Verweis, keine Bindung: Ein
 * Branchwechsel oder ein entfernter Worktree lässt Stand und Verknüpfung bestehen.
 *
 * Dateibezüge (Ticket, Feature, Datei) tragen die Arbeitskopie, in der sie entstanden, den Pfad
 * relativ zu ihr und die bekannte Inhaltsfassung. Vor einer Nutzung zeigt der Zustand, ob die
 * Datei in der Arbeitskopie des Fensters noch dieselbe ist; umgeleitet wird nie still. Die
 * Zuordnung von Worktrees (Ticket 75) kommt als weitere Art dazu.
 */
import * as v from 'valibot'

export const LINK_KINDS = ['feature', 'ticket', 'branch', 'file'] as const
export type LinkKind = (typeof LINK_KINDS)[number]

/** Höchstens so viele Verknüpfungen je Stand; ein Verweis höchstens so lang. */
export const LINK_LIMITS = { links: 100, ref: 500 } as const

/** Ein Pfad relativ zur Arbeitskopie mit `/`, ohne `..`, Laufwerk oder führenden Schrägstrich. */
function relativePath(ref: string): boolean {
  if (ref.startsWith('/') || ref.includes('\\') || ref.includes(':')) return false
  return ref.split('/').every((part) => part !== '' && part !== '.' && part !== '..')
}

/** Ein Branchname, wie Git ihn zulässt (vereinfacht): ohne Leerraum, `..`, `~^:?*[\` und Randpunkte. */
function branchName(ref: string): boolean {
  if (/[\s~^:?*[\\]|\.\.|@\{|\/\/|^[/.-]|[/.]$|\.lock$/.test(ref)) return false
  return ref.length > 0
}

/** Ob `ref` zur Art passt: Branches als Name, alles andere als relativer Pfad. */
export const validRef = (kind: LinkKind, ref: string): boolean =>
  !ref.includes('\0') && (kind === 'branch' ? branchName(ref) : relativePath(ref))

const id = v.pipe(v.string(), v.uuid())
const stamp = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const ref = v.pipe(v.string(), v.nonEmpty(), v.maxLength(LINK_LIMITS.ref))

/** Art und Verweis, noch ohne Prüfung, ob der Verweis zur Art passt. */
export const linkFields = { kind: v.picklist(LINK_KINDS), ref }
export const newLinkSchema = v.pipe(
  v.object(linkFields),
  v.check((input) => validRef(input.kind, input.ref))
)
export type NewLink = v.InferOutput<typeof newLinkSchema>

/**
 * Eine gespeicherte Verknüpfung. `checkout`: die Arbeitskopie, in der sie entstand oder zuletzt
 * bestätigt wurde; `version`: die damals gelesene Fassung der Datei (bei Features `folder`).
 */
export const linkSchema = v.object({
  id,
  kind: v.picklist(LINK_KINDS),
  ref,
  checkout: v.optional(id),
  version: v.optional(v.pipe(v.string(), v.maxLength(200))),
  created: stamp
})
export type WorkContextLink = v.InferOutput<typeof linkSchema>

/**
 * Wie die Verknüpfung in der Arbeitskopie des Fensters aussieht: `current` unverändert, `changed`
 * die Datei weicht von der verknüpften Fassung ab, `missing` sie oder der Branch fehlt hier,
 * `unknown` nicht prüfbar.
 */
const LINK_STATUSES = ['current', 'changed', 'missing', 'unknown'] as const
export type LinkStatus = (typeof LINK_STATUSES)[number]

/** Eine Verknüpfung mit ihrem Zustand; `here`: sie entstand in der Arbeitskopie des Fensters. */
export const linkViewSchema = v.object({
  ...linkSchema.entries,
  status: v.picklist(LINK_STATUSES),
  here: v.boolean()
})
export type LinkView = v.InferOutput<typeof linkViewSchema>

/** Der Zustand aus gespeicherter und heutiger Fassung; ohne heutige fehlt die Datei. */
export function linkStatus(stored: string | undefined, now: string | undefined): LinkStatus {
  if (now === undefined) return 'missing'
  if (stored === undefined) return 'unknown'
  return stored === now ? 'current' : 'changed'
}
