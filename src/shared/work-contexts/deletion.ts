/**
 * Endgültiges Löschen eines Arbeitsstands (M15, Ticket 72; D38, D39, D45, ADR 0028), getrennt vom
 * reversiblen Archivieren (57). Vor der Bestätigung zeigt die Oberfläche den Umfang; erst die
 * Bestätigung genau dieses Umfangs entfernt lokal Inhalt samt Historie, Rechten, offenen Fassungen
 * und abhängigen Ableitungen. Der Umfang ist inhaltsfrei: nur Zahlen, kein Name, kein Text.
 *
 * Danach bleibt höchstens eine inhaltsfreie Kennung: Sessions, die den Stand verwendet oder als
 * Schreibziel hatten, zeigen „Quelle gelöscht“ ohne früheren Namen. Den Namen nennt nur die kurze
 * lokale Erfolgsmeldung des bestätigenden Fensters; gespeichert wird er nirgends. Keine Löschung
 * aufgrund des Alters.
 */
import * as v from 'valibot'

const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))

/** Was die Löschung entfernt; dieselben Zahlen bestätigt der Nutzer. */
export const deletionScopeSchema = v.object({
  /** Die heutige Revision; eine neue seit der Anzeige verlangt erneute Bestätigung. */
  revision: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  revisions: count,
  milestones: count,
  /** Offene Vorschläge der Agenten (61). */
  suggestions: count,
  /** Offene Konflikte (50). */
  conflicts: count,
  /** Gesicherte Entwürfe. */
  drafts: count,
  /** Verknüpfungen mit Feature, Ticket, Branch oder Datei (57); die Ziele selbst bleiben. */
  links: count,
  /** Gültige Freigaben. */
  grants: count,
  /** Sessions mit Bezug als Schreibziel, Grundkontext oder Wissensquelle. */
  sessions: count,
  /** Ableitungen dieses Stands. */
  derivations: count,
  /** Automatisch erzeugte Ableitungen anderer Stände, die aus diesem schöpften. */
  dependents: count,
  /**
   * Exportierte Dateien (67), die an ihrem erfassten Ziel noch liegen. Die Löschung lässt sie stehen;
   * ihr Entfernen ist ein eigener bestätigter Schritt. Nur zur Anzeige, nicht Teil der Bestätigung.
   */
  files: v.optional(v.array(v.pipe(v.string(), v.nonEmpty(), v.maxLength(4096))))
})
export type DeletionScope = v.InferOutput<typeof deletionScopeSchema>

/** Ob der bestätigte Umfang noch gilt; sonst neu zeigen. */
export const sameScope = (shown: DeletionScope, now: DeletionScope): boolean =>
  (Object.keys(now) as (keyof DeletionScope)[]).every((key) => key === 'files' || shown[key] === now[key])

/** Wohin der Stand exportiert wurde: Arbeitskopie und ihr zuletzt bekannter Pfad (67). */
export const exportTargetSchema = v.object({
  checkoutId: v.pipe(v.string(), v.uuid()),
  path: v.pipe(v.string(), v.nonEmpty())
})
export type ExportTarget = v.InferOutput<typeof exportTargetSchema>

/**
 * Wie eine Session mit einem gelöschten Stand verbunden war: `target` als Schreibziel, `base` als
 * früheres Ziel oder Startort, `source` als Wissensquelle, `continuation` als Übergabe an einen neuen
 * Chat (70). Mit Fassung und Ergebnis der letzten belegten Verwendung, sonst ohne.
 */
const DELETED_REF_KINDS = ['target', 'base', 'source', 'continuation'] as const

export const deletedRefSchema = v.object({
  session: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)),
  contextId: v.pipe(v.string(), v.uuid()),
  kind: v.picklist(DELETED_REF_KINDS),
  revision: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1))),
  outcome: v.optional(v.picklist(['sent', 'unclear']))
})
export type DeletedRef = v.InferOutput<typeof deletedRefSchema>

/**
 * Der Bestand als Ganzes (S-60, S-61; ADR 0028): Platzbedarf in Bytes auf dem Datenträger und was Minimap
 * beim Öffnen nach einer Rücksicherung erneut gelöscht und widerrufen hat. Nur Zahlen, nie Namen.
 */
export const storeInfoSchema = v.object({
  bytes: count,
  restored: v.object({ contexts: count, grants: count })
})
export type StoreInfo = v.InferOutput<typeof storeInfoSchema>
