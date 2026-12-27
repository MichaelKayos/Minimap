/**
 * Der Nutzerentwurf zu einem Arbeitsstand (M15, Ticket 50), rein und ohne Store: Änderungen je
 * Eintrag sammeln und nach einer bestätigten Änderung auf die neue Revision heben. Der Entwurf
 * liegt getrennt vom bestätigten Inhalt; eine fremde Änderung berührt ihn nicht. Jede Änderung
 * trägt die Revision, deren Fassung des Eintrags der Nutzer vor sich hatte (`base`): So bleibt
 * ein Entwurf über fremde Änderungen hinweg je Eintrag richtig verankert.
 */
import { changeBase, type EntryChange } from '../../../shared/work-contexts/entries'

export interface LocalDraft {
  id: string
  base: number
  /** Die ID, mit der dieser Stand des Entwurfs bestätigt wird. Neu nach jeder bestätigten Änderung. */
  operationId: string
  title?: string
  titleBase?: number
  changes: EntryChange[]
}

const idOf = (change: EntryChange) => (change.kind === 'add' ? change.entry.id : change.id)

/** Fasst zwei Änderungen am selben Eintrag zu einer zusammen; `undefined`: nichts bleibt. */
function combine(before: EntryChange, next: EntryChange): EntryChange | undefined {
  if (before.kind === 'add') {
    if (next.kind === 'remove') return undefined
    return next.kind === 'edit' ? { kind: 'add', entry: { ...before.entry, text: next.text } } : next
  }
  // Die erste Änderung bestimmt, welche Fassung der Nutzer vor sich hatte.
  const base = changeBase(before)
  return next.kind === 'add' || base === undefined ? next : { ...next, base }
}

/**
 * Je Eintrag höchstens eine Änderung: Anlegen und Bearbeiten wird ein Anlegen, Anlegen und Löschen
 * nichts. `base` ist die Revision, die der Nutzer beim Ändern sah.
 */
export function withChange(draft: LocalDraft, change: EntryChange, base: number): LocalDraft {
  const id = idOf(change)
  const stamped = change.kind === 'add' ? change : { ...change, base }
  const before = draft.changes.find((item) => idOf(item) === id)
  const merged = before ? combine(before, stamped) : stamped
  const others = draft.changes.filter((item) => idOf(item) !== id)
  return { ...draft, changes: merged ? [...others, merged] : others }
}

/** Ein neuer Titel; die Basis bleibt die, auf der der Titel zuerst geändert wurde. */
export function withTitle(draft: LocalDraft, title: string, base: number): LocalDraft {
  return { ...draft, title, titleBase: draft.titleBase ?? base }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Ein seit dem Senden weiter geänderter Eintrag beruht jetzt auf der neuen Revision, außer das
 * Senden endete für ihn im Konflikt: Dann bleibt die alte Basis, und es bleibt beim Konflikt.
 */
function after(
  change: EntryChange,
  prior: EntryChange | undefined,
  revision: number,
  conflicted: boolean
): EntryChange[] {
  if (!prior) return [change]
  if (same(prior, change)) return []
  if (conflicted) return [change]
  if (change.kind === 'add')
    return [
      prior.kind === 'add' ? { kind: 'edit', id: change.entry.id, text: change.entry.text, base: revision } : change
    ]
  return [{ ...change, base: revision }]
}

/** Was die bestätigte Änderung ergab: ihre Revision und wo sie im Konflikt endete (`null`: der Titel). */
interface Outcome {
  revision: number
  conflicts: ReadonlySet<string | null>
}

/**
 * Nach bestätigter Änderung `sent` auf Revision `revision`: Was seither unverändert blieb, ist
 * erledigt; ein inzwischen weiter geänderter neuer Eintrag wird eine Bearbeitung des angelegten.
 */
export function rebase(draft: LocalDraft, sent: LocalDraft, outcome: Outcome, operationId: string): LocalDraft {
  const { revision, conflicts } = outcome
  const changes = draft.changes.flatMap((change): EntryChange[] =>
    after(
      change,
      sent.changes.find((item) => idOf(item) === idOf(change)),
      revision,
      conflicts.has(idOf(change))
    )
  )
  // Angelegt und gesendet, danach im Entwurf wieder entfernt: Jetzt ist er zu löschen.
  for (const prior of sent.changes)
    if (prior.kind === 'add' && !draft.changes.some((change) => idOf(change) === prior.entry.id))
      changes.push({ kind: 'remove', id: prior.entry.id, base: revision })
  const { title: _title, titleBase: _titleBase, ...rest } = draft
  const titleBase = conflicts.has(null) ? (draft.titleBase ?? sent.titleBase) : revision
  const title =
    draft.title !== undefined && draft.title !== sent.title
      ? { title: draft.title, ...(titleBase !== undefined && { titleBase }) }
      : {}
  return { ...rest, ...title, base: revision, operationId, changes }
}

/** Ob es nichts mehr zu bestätigen gibt. */
export const isEmpty = (draft: LocalDraft) => draft.changes.length === 0 && draft.title === undefined
