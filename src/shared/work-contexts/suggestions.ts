/**
 * Vorschläge und direkte Beiträge der Agenten (M15, Ticket 61; D03, D04, D09, D20, D21, D23,
 * ADR 0029). Ein Agent reicht Änderungen ein; je Änderung entscheidet die zentrale Prüfung
 * (`access.ts`) mit den heutigen Rechten des Abschnitts:
 *
 * - `apply` (Bearbeiten ohne Bestätigungspflicht): direkt in den Inhalt, als Revision mit Herkunft
 *   des Agenten. Nach den Vorlagen gilt das für erledigte Aufgaben, betroffene Dateien und Tests.
 * - `confirm` (Bearbeiten mit Bestätigungspflicht) und `propose` (Vorschlagen): ein offener Vorschlag.
 *   Er ändert keinen bestätigten Inhalt; erst die Annahme durch den Nutzer tut es.
 * - sonst lehnt die Prüfung den ganzen Beitrag ab.
 *
 * Jeder Vorschlag gilt für genau eine Änderung und wird für sich entschieden. Die Annahme prüft
 * Basis, Zustand und Rechte erneut; Ablehnen lässt den Inhalt, wie er ist.
 */
import * as v from 'valibot'
import { allowed, type checkAccess, type Denied } from './access'
import { ENTRY_LIMITS, entryChangeSchema, entryChangesSchema, type EntryChange } from './entries'

const id = v.pipe(v.string(), v.uuid())
const revision = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const stamp = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const label = v.pipe(v.string(), v.nonEmpty(), v.maxLength(ENTRY_LIMITS.label))
const section = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9-]{0,63}$/))

/** Ein offener Vorschlag mit Herkunft; `change` trägt die Basis, die der Agent vor sich hatte. */
const suggestionSchema = v.object({
  id,
  entryId: id,
  section,
  change: entryChangeSchema,
  base: revision,
  /** Der Agent und seine Session; Instanz und Konto bleiben im Bestand. */
  author: label,
  sourceSession: label,
  created: stamp
})
export type Suggestion = v.InferOutput<typeof suggestionSchema>

/**
 * Woher die heutige Fassung eines Eintrags stammt, wenn nicht vom Nutzer: `system` hat Minimap
 * technisch erfasst, `agent` ist eine Angabe des Agenten und nie eine geprüfte Messung.
 */
const entryOriginSchema = v.object({
  entry: id,
  origin: v.picklist(['agent', 'system']),
  author: v.optional(label),
  revision
})
type EntryOrigin = v.InferOutput<typeof entryOriginSchema>

/** Offene Vorschläge und die Herkunft der heutigen Fassungen eines Stands, nur für den Nutzer. */
export const contributionsSchema = v.object({
  suggestions: v.array(suggestionSchema),
  origins: v.array(entryOriginSchema)
})
export type Contributions = v.InferOutput<typeof contributionsSchema>

/**
 * Was ein Agent einreicht. `propose`: alles als Vorschlag, auch wo er direkt ändern dürfte
 * (Bearbeiten schließt Vorschlagen ein). Je Eintrag höchstens eine Änderung.
 */
export const contributionInputSchema = v.object({
  operationId: id,
  base: revision,
  changes: entryChangesSchema,
  propose: v.optional(v.boolean())
})
export type ContributionInput = v.InferOutput<typeof contributionInputSchema>

/** Was ein Beitrag ergab: die heutige Revision, wie viele Änderungen direkt galten, die neuen Vorschläge. */
export const contributionOutcomeSchema = v.object({
  revision,
  applied: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  suggestions: v.array(suggestionSchema)
})
export type ContributionOutcome = v.InferOutput<typeof contributionOutcomeSchema>

/**
 * Wie der Nutzer annimmt: unverändert, oder mit eigenem Text (Kombinieren) auf der Revision `base`,
 * die er vor sich hatte. Kombinieren schreibt als Nutzer, unverändert mit der Herkunft des Agenten.
 */
export const acceptInputSchema = v.object({
  operationId: id,
  combined: v.optional(
    v.object({
      text: v.pipe(
        v.string(),
        v.maxLength(ENTRY_LIMITS.text),
        v.check((t) => !t.includes('\0'))
      ),
      base: revision
    })
  )
})
export type AcceptInput = v.InferOutput<typeof acceptInputSchema>

type Decision = ReturnType<typeof checkAccess>

/**
 * Der Weg einer Änderung aus den beiden Entscheidungen der Prüfung: `apply` direkt, `propose` als
 * Vorschlag, sonst die Ablehnung. Eine Bestätigungspflicht macht aus Bearbeiten einen Vorschlag.
 */
export function contributionRoute(write: Decision, suggest: Decision, propose = false): 'apply' | 'propose' | Denied {
  if (!propose && 'effect' in write && write.effect === 'apply') return 'apply'
  // Für den Zweck `suggest` erlaubt die Prüfung nur `propose`.
  return allowed(suggest) ? 'propose' : suggest
}

/** Die ID des Eintrags, den eine Änderung betrifft. */
export const entryOf = (change: EntryChange): string => (change.kind === 'add' ? change.entry.id : change.id)

/** Die Herkunft der heutigen Fassung eines Eintrags; ohne Eintrag schrieb der Nutzer. */
export const originOf = (origins: readonly EntryOrigin[], entry: string): EntryOrigin | undefined =>
  origins.find((item) => item.entry === entry)

/**
 * Testergebnisse, die nur ein Agent angibt: Sie zählen als Angabe, nicht als gemessenes Ergebnis.
 * `entries` sind die bestätigten Einträge eines Stands.
 */
export function claimedTests(
  entries: readonly { id: string; section: string; text: string }[],
  origins: readonly EntryOrigin[]
) {
  return entries.filter(
    (entry) => entry.section === 'tests' && entry.text.trim() && originOf(origins, entry.id)?.origin === 'agent'
  ).length
}
