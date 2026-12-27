/**
 * Einträge eines Arbeitsstands (M15, Ticket 50): Der Inhalt besteht aus Einträgen mit stabiler,
 * vom Schreiber vergebener ID. Jede Änderung nennt ihre Ausgangsrevision und ihre Einträge;
 * zusammengeführt wird je Eintrag (D23, ADR 0028). Abschnitte und Aufgaben (54) bauen auf dem
 * Abschnittsschlüssel auf, Rechte je Abschnitt (51) ebenso.
 */
import * as v from 'valibot'

export const ENTRY_LIMITS = {
  /** Zusammen über alle Einträge und Änderungen einer Anfrage. */
  text: 1_000_000,
  entries: 2_000,
  label: 200
} as const

/** Woher eine Revision stammt: Nutzer, Agent oder technische Erfassung (61). */
const REVISION_ORIGINS = ['user', 'agent', 'system'] as const

const id = v.pipe(v.string(), v.uuid())
const revision = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const stamp = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const noNul = (value: string) => !value.includes('\0')
const entryText = v.pipe(v.string(), v.maxLength(ENTRY_LIMITS.text), v.check(noNul))
const label = v.pipe(v.string(), v.nonEmpty(), v.maxLength(ENTRY_LIMITS.label), v.check(noNul))

/** Schlüssel eines Abschnitts, etwa `notes`, `decisions` oder `tasks`; Vorlagen (54) legen weitere an. */
const sectionKey = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9-]{0,63}$/))

export const entrySchema = v.object({ id, section: sectionKey, text: entryText })
export type WorkContextEntry = v.InferOutput<typeof entrySchema>

/**
 * Eine Änderung an einem Eintrag. Je Vorgang höchstens eine je Eintrag. `base` ist die Revision,
 * deren Fassung des Eintrags der Schreiber vor sich hatte; ohne sie gilt die des Vorgangs. So
 * bleibt ein Entwurf über fremde Änderungen hinweg je Eintrag richtig verankert.
 */
export const entryChangeSchema = v.variant('kind', [
  v.object({ kind: v.literal('add'), entry: entrySchema }),
  v.object({ kind: v.literal('edit'), id, text: entryText, base: v.optional(revision) }),
  v.object({ kind: v.literal('remove'), id, base: v.optional(revision) })
])
export type EntryChange = v.InferOutput<typeof entryChangeSchema>

/** Die eigene Basis einer Änderung; ein neuer Eintrag hat keine. */
export const changeBase = (change: EntryChange) => (change.kind === 'add' ? undefined : change.base)
/** Die höchste Revision, auf die sich ein Vorgang oder Entwurf beruft. */
export const highestBase = (base: number, titleBase: number | undefined, changes: readonly EntryChange[]) =>
  Math.max(base, titleBase ?? 1, ...changes.map((change) => changeBase(change) ?? 1))

/** Urheber und Quellsession einer Revision. Ohne `author` schrieb der Nutzer selbst. */
const provenanceFields = {
  origin: v.picklist(REVISION_ORIGINS),
  author: v.optional(label),
  sourceSession: v.optional(label)
}
export const provenanceSchema = v.object(provenanceFields)
export type Provenance = v.InferOutput<typeof provenanceSchema>

/** Eine Revision in der Historie: wann, von wem, aus welcher Session und mit welchem Vorgang. */
export const historyItemSchema = v.object({
  revision,
  generation: revision,
  ...provenanceFields,
  /** Fehlt bei Revisionen aus der Zeit vor Ticket 50. */
  operationId: v.optional(id),
  created: stamp
})
export type HistoryItem = v.InferOutput<typeof historyItemSchema>

/**
 * Die abweichende Fassung eines Konflikts: geänderter Text, Löschen oder neuer Titel. Die andere
 * Fassung ist die behaltene im aktuellen Inhalt; ihre Revision steht in `kept`.
 */
export const proposalSchema = v.variant('kind', [
  v.object({ kind: v.literal('edit'), text: entryText }),
  v.object({ kind: v.literal('remove') }),
  v.object({ kind: v.literal('rename'), title: v.pipe(v.string(), v.maxLength(ENTRY_LIMITS.label)) })
])
export type Proposal = v.InferOutput<typeof proposalSchema>

/**
 * Ein offener Konflikt. Beide Fassungen bleiben erhalten, bis der Nutzer entscheidet (55).
 * Ändert sich die behaltene Fassung danach (`kept` ist nicht mehr ihre Revision), ist neu zu vergleichen.
 */
export const conflictSchema = v.object({
  id,
  /** `null`: der Titel. */
  entryId: v.nullable(id),
  base: revision,
  /** Die Revision des Vorgangs, der die abweichende Fassung brachte; von ihr stammen Herkunft und Zeitpunkt. */
  revision,
  kept: revision,
  /**
   * Die Revision der Fassung, die heute im Inhalt steht (55). Weicht sie von `kept` ab, änderte eine
   * dritte Änderung die behaltene Fassung; eine offene Entscheidung ist dann neu zu vergleichen.
   */
  current: v.optional(revision),
  proposal: proposalSchema,
  ...provenanceFields,
  created: stamp
})

/** Ein ungesicherter Nutzerentwurf, getrennt vom bestätigten Inhalt. */
export const draftSchema = v.object({
  id,
  base: revision,
  /** Die Vorgangs-ID, mit der der Entwurf bestätigt wird; ein Wiederholen nach Fehler nimmt dieselbe. */
  operationId: id,
  title: v.optional(v.pipe(v.string(), v.maxLength(ENTRY_LIMITS.label))),
  /** Die Revision, deren Titel der Schreiber vor sich hatte. */
  titleBase: v.optional(revision),
  changes: v.pipe(v.array(entryChangeSchema), v.maxLength(ENTRY_LIMITS.entries)),
  saved: stamp
})
export type WorkContextDraftState = v.InferOutput<typeof draftSchema>

/** Die Länge aller Texte; zusammen höchstens `ENTRY_LIMITS.text`. */
export function textLength(items: readonly (WorkContextEntry | EntryChange)[]): number {
  let total = 0
  for (const item of items) {
    if ('text' in item) total += item.text.length
    else if ('entry' in item) total += item.entry.text.length
  }
  return total
}

/** Mindestens eine und höchstens `ENTRY_LIMITS.entries` Änderungen, zusammen höchstens `ENTRY_LIMITS.text` Zeichen. */
export const entryChangesSchema = v.pipe(
  v.array(entryChangeSchema),
  v.minLength(1),
  v.maxLength(ENTRY_LIMITS.entries),
  v.check((items: EntryChange[]) => textLength(items) <= ENTRY_LIMITS.text)
)
