/**
 * Arbeitsstände (M15, Ticket 49): Daten, Grenzen und Gründe des privaten Bestands.
 * Ein Arbeitsstand gehört zu einem lokalen Projekt, nicht zu einer Session, einem
 * Ordnerpfad oder einer Git-Historie (ADR 0027). Jede Änderung ergibt eine neue
 * Revision; die erste entsteht mit dem Anlegen (ADR 0028). Seit Ticket 50 besteht der Inhalt aus
 * Einträgen (`entries.ts`); Revisionen tragen Urheber, Quellsession und Vorgang.
 */
import * as v from 'valibot'
import type { Denied } from './access'
import { conflictSchema, entrySchema, ENTRY_LIMITS, historyItemSchema } from './entries'
import { lifecycleStateSchema, SOURCE_MODES } from './lifecycle'

/** Höchstlängen, gleich an der Portgrenze und im Vertrag. */
export const WORK_CONTEXT_LIMITS = { title: 200 } as const

/**
 * Warum der Bestand eine Anfrage ablehnt. `invalid`: Eingabe außerhalb der Grenzen;
 * `not-found`: kein Stand mit dieser ID in diesem Projekt; `stale`: die Ausgangsrevision
 * ist nicht mehr die aktuelle; `busy`: ein anderer Schreiber hält die Sperre; `corrupt`:
 * Datei oder Zeilen passen nicht zum Schema; `unsupported-version`: eine neuere Fassung
 * der App schrieb den Bestand, er bleibt unberührt; `storage`: sonst nicht nutzbar;
 * `operation-reused`: dieselbe Vorgangs-ID kam schon mit anderem Inhalt (Ticket 50).
 */
export const WORK_CONTEXT_REASONS = [
  'invalid',
  'not-found',
  'stale',
  'busy',
  'corrupt',
  'unsupported-version',
  'storage',
  'operation-reused'
] as const
export type WorkContextReason = (typeof WORK_CONTEXT_REASONS)[number]

/**
 * Warum sich eine Arbeitskopie nicht automatisch einem Projekt zuordnen lässt
 * (Forschung 48): `moved` derselbe Ordner oder dasselbe Repository an anderem Ort,
 * `path-reused` am bekannten Pfad liegt ein anderer Ordner oder ein anderes Repository,
 * `unreadable` der Git-Ordner lässt sich nicht eindeutig lesen. Dann braucht es eine
 * manuelle Wiederverknüpfung; nichts wird verbunden.
 */
export const UNCLEAR_CAUSES = ['moved', 'path-reused', 'unreadable'] as const
export type UnclearCause = (typeof UNCLEAR_CAUSES)[number]

const id = v.pipe(v.string(), v.uuid())
const stamp = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const revisionNumber = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const text = (max: number) =>
  v.pipe(
    v.string(),
    v.maxLength(max),
    v.check((value) => !value.includes('\0'))
  )
export const workContextTitle = v.pipe(text(WORK_CONTEXT_LIMITS.title), v.trim(), v.nonEmpty())

const workContextFields = {
  id,
  projectId: id,
  purpose: v.optional(v.literal('package')),
  title: text(WORK_CONTEXT_LIMITS.title),
  /** Die aktuelle Revision; Änderungen nennen sie als Ausgangsrevision. */
  revision: revisionNumber,
  created: stamp,
  updated: stamp,
  /**
   * Lebenszyklus (Ticket 57); der Bestand setzt ihn immer, fehlt er, gilt `active`. `previous`: der
   * Zustand vor dem Archivieren, `links`: die Zahl der Verknüpfungen, `sourceDefault`: die
   * Vorbelegung neuer Quellen aus dem Zustand (D33), nie eine gespeicherte Wahl.
   */
  state: v.optional(lifecycleStateSchema),
  previous: v.optional(v.picklist(['active', 'paused', 'completed'])),
  links: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
  sourceDefault: v.optional(v.picklist(SOURCE_MODES)),
  /**
   * Die gespeicherte Zeile ist beschädigt (S-03): Die Liste nennt den Stand mit dem, was lesbar blieb,
   * und zeigt ihn als „Beschädigt“; Öffnen antwortet `corrupt`. Die übrigen Stände bleiben sichtbar.
   */
  damaged: v.optional(v.literal(true))
}
export const workContextSummarySchema = v.object(workContextFields)
export type WorkContextSummary = v.InferOutput<typeof workContextSummarySchema>

const entries = v.pipe(v.array(entrySchema), v.maxLength(ENTRY_LIMITS.entries))
/** Der bestätigte Inhalt mit den offenen Konflikten; ungesicherte Entwürfe stehen getrennt. */
export const workContextSchema = v.object({
  ...workContextFields,
  entries,
  conflicts: v.array(conflictSchema)
})
export type WorkContext = v.InferOutput<typeof workContextSchema>

/** Der Inhalt zu einer Revision mit ihrer Herkunft; `generation` ist die der schreibenden Transaktion. */
export const workContextRevisionSchema = v.object({
  id,
  ...historyItemSchema.entries,
  title: workContextFields.title,
  entries
})
export type WorkContextRevision = v.InferOutput<typeof workContextRevisionSchema>

export const idSchema = id
export const revisionSchema = revisionNumber

/**
 * Warum eine Anfrage aus einem Fenster scheitert: die Gründe des Bestands, dazu `no-environment`
 * (das Fenster zeigt keinen Ordner) und `unavailable` (den Ordner gibt es nicht mehr).
 */
export const WORK_CONTEXT_ACCESS_REASONS = [...WORK_CONTEXT_REASONS, 'no-environment', 'unavailable'] as const
type WorkContextAccessReason = (typeof WORK_CONTEXT_ACCESS_REASONS)[number]

/**
 * Ein Ergebnis für ein Fenster; `relink`, wenn die Arbeitskopie erst manuell zuzuordnen ist;
 * `denied`, wenn die zentrale Zugriffsprüfung ablehnt (Ticket 51).
 */
export type WorkContextAccess<T> =
  | { value: T }
  | { reason: WorkContextAccessReason }
  | { reason: 'relink'; cause: UnclearCause }
  | Denied
