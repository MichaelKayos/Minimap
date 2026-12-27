/**
 * Versionen vergleichen und wiederherstellen, Meilensteine benennen (M15, Ticket 56; D13, D25,
 * ADR 0028). Rein: Der Bestand liest die Fassungen, hier steht, was sich zwischen zwei Fassungen
 * unterscheidet und welche gewöhnlichen Änderungen eine Wiederherstellung schickt. Frühere Fassungen
 * bleiben unverändert; eine Wiederherstellung ist eine neue Revision über den normalen Änderungsweg
 * mit Konfliktprüfung. Rechte gelten immer heutige: Der Bestand filtert beide Fassungen vorher.
 *
 * Ausgewählt wird nach Eintrag und nach dem Abschnittsschlüssel der Einträge (`entries.section`),
 * nicht nach Namen oder Reihenfolge der Abschnitte: Die ändern sich, der Schlüssel nicht.
 */
import * as v from 'valibot'
import { ENTRY_LIMITS, type EntryChange } from './entries'
import { workContextRevisionSchema, type WorkContextRevision } from './model'

const id = v.pipe(v.string(), v.uuid())
const revision = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const stamp = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const sectionKey = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9-]{0,63}$/))

export const MILESTONE_LIMITS = { name: 200 } as const
export const milestoneNameSchema = v.pipe(
  v.string(),
  v.trim(),
  v.nonEmpty(),
  v.maxLength(MILESTONE_LIMITS.name),
  v.check((value) => !value.includes('\0'))
)

/** Eine benannte, feste Fassung: je Revision höchstens ein Name; neu benennen ersetzt ihn. */
export const milestoneSchema = v.object({ revision, name: milestoneNameSchema, created: stamp })
export type Milestone = v.InferOutput<typeof milestoneSchema>

/** Zwei Fassungen samt Urheber und Zeitpunkt, beide nach den heutigen Rechten gefiltert. */
export const comparisonSchema = v.object({ from: workContextRevisionSchema, to: workContextRevisionSchema })
export type Comparison = v.InferOutput<typeof comparisonSchema>

/**
 * Was wiederhergestellt wird: Einträge der genannten Abschnitte und die genannten Einträge.
 * Fehlt beides, der ganze Inhalt samt Name.
 */
export const restoreSelectionSchema = v.object({
  sections: v.optional(v.pipe(v.array(sectionKey), v.maxLength(ENTRY_LIMITS.entries))),
  entries: v.optional(v.pipe(v.array(id), v.maxLength(ENTRY_LIMITS.entries)))
})
export type RestoreSelection = v.InferOutput<typeof restoreSelectionSchema>

export const isWhole = (selection: RestoreSelection): boolean => !selection.sections && !selection.entries

/** Ein abweichender Eintrag mit seinem Text in beiden Fassungen; `null`: dort nicht vorhanden. */
export interface EntryDifference {
  id: string
  section: string
  from: string | null
  to: string | null
  kind: 'added' | 'removed' | 'changed'
}

export interface RevisionDifference {
  /** Der Name, falls er sich unterscheidet. */
  title?: { from: string; to: string }
  /** Nur abweichende Einträge: in der Folge der zweiten Fassung, entfernte danach. */
  entries: EntryDifference[]
}

type Content = Pick<WorkContextRevision, 'title' | 'entries'>

/** Was sich von `from` nach `to` unterscheidet, je Eintrag über seine stabile ID. */
export function compareRevisions(from: Content, to: Content): RevisionDifference {
  const before = new Map(from.entries.map((entry) => [entry.id, entry]))
  const after = new Set(to.entries.map(({ id: entryId }) => entryId))
  const entries: EntryDifference[] = []
  for (const entry of to.entries) {
    const old = before.get(entry.id)
    if (!old) entries.push({ id: entry.id, section: entry.section, from: null, to: entry.text, kind: 'added' })
    else if (old.text !== entry.text)
      entries.push({ id: entry.id, section: entry.section, from: old.text, to: entry.text, kind: 'changed' })
  }
  for (const entry of from.entries)
    if (!after.has(entry.id))
      entries.push({ id: entry.id, section: entry.section, from: entry.text, to: null, kind: 'removed' })
  const title = from.title === to.title ? {} : { title: { from: from.title, to: to.title } }
  return { ...title, entries }
}

/** Ein Eintrag des Stands mit seinem Text in der wiederherzustellenden Fassung und in der Basis; `null`: fehlt dort. */
export interface RestoreCandidate {
  id: string
  section: string
  target: string | null
  base: string | null
}

/** Ob ein Eintrag zur Auswahl gehört. */
export function selects(selection: RestoreSelection, entry: { id: string; section: string }): boolean {
  if (isWhole(selection)) return true
  return !!selection.sections?.includes(entry.section) || !!selection.entries?.includes(entry.id)
}

/**
 * Die Änderungen, die die Basis bei den gewählten Einträgen auf die Fassung `from` bringen, je
 * Eintrag mit der Basis, die der Nutzer vor sich hatte. Was seither ein anderer änderte, wird so
 * zum Konflikt statt still überschrieben. `revive`: Einträge, die in der Basis gelöscht sind und
 * zurückkommen; für sie darf die Bearbeitung eine gelöschte Fassung ersetzen.
 */
export function restoreChanges(
  candidates: readonly RestoreCandidate[],
  base: number
): { changes: EntryChange[]; revive: string[] } {
  const changes: EntryChange[] = []
  const revive: string[] = []
  for (const candidate of candidates) {
    const { id: entryId, target } = candidate
    if (target === candidate.base) continue
    if (target === null) changes.push({ kind: 'remove', id: entryId, base })
    else {
      changes.push({ kind: 'edit', id: entryId, text: target, base })
      if (candidate.base === null) revive.push(entryId)
    }
  }
  return { changes, revive }
}
