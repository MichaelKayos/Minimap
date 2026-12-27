/**
 * Die Formen des Import-Plans (Spec anforderungen-importieren, Entscheidungen
 * 2 bis 7 und 10): was je Datei geschieht, welche Epics, Features und Tickets
 * entstehen und was im Basisordner schon steht. Gerechnet wird in `plan.ts`.
 */
import type { Refused } from '../../file-problem'
import type { TriageStatus, WorkflowEpic } from '../model'
import type { WITHOUT_FEATURE_BUCKET } from './bucket'
import type { PlannedLinkTarget } from './link-targets'
import type { ImportMapping, ImportTicketType } from './mapping'
import type { ImportOriginField, ImportSourceFile } from './source'

/**
 * Was mit einer Datei geschieht, in dieser Reihenfolge geprüft:
 * `already-imported` (Pfad steht schon in `imported_from`, oder die `source_id`
 * steht schon an einem Ticket bzw. Feature derselben Stufe),
 * `invalid-frontmatter` (Frontmatter nicht lesbar: nicht importiert), `skipped` (ohne Typ
 * oder Typ „Nicht importieren“), `duplicate-name` (ein zweiter Eintrag trägt
 * denselben Namen), `parent-not-found` (Elternfeld ohne eindeutiges Ziel),
 * sonst die Stufe; ein Ticket ohne Feature ist `without-feature`. Die Ausgänge
 * `duplicate-name` und `parent-not-found` werden trotzdem importiert (ein
 * Ticket dann ins Feature „Ohne Feature“), sie zählen nur in ihrer eigenen Zeile.
 */
export const importOutcomes = [
  'epic',
  'feature',
  'ticket',
  'without-feature',
  'parent-not-found',
  'duplicate-name',
  'skipped',
  'invalid-frontmatter',
  'already-imported'
] as const
export type ImportOutcome = (typeof importOutcomes)[number]

export interface PlannedEpic {
  id: string
  title: string
  description: string
  /** `false`: Ein vorhandenes Epic mit gleicher ID oder gleichem Titel wird wiederverwendet. */
  isNew: boolean
  /** Die Quelldateien dieses Epics, leer bei einem vorhandenen ohne Quelle im Import. */
  sourcePaths: string[]
}

export interface PlannedSource {
  /** Relativ zur Quelle; geht als `imported_from` in die Datei. */
  sourcePath: string
  /** Aus dem ersten Feld in `fields.sourceId` mit Wert; geht als `source_id` in die Datei. */
  sourceId?: string | undefined
  /** Der Text der Quelle ohne Frontmatter. */
  body: string
  /** Die übrige Frontmatter für `## Herkunft`, ohne Titel und Beschreibung. */
  origin: ImportOriginField[]
}

export interface PlannedTicket extends PlannedSource {
  /** `01`, `02` … je Feature; in einem vorhandenen Ordner nach den dort vergebenen. */
  number: string
  title: string
  description: string
  ticketType: ImportTicketType
  status: TriageStatus
  /**
   * Der Status vor dem Einstellen: Ein offenes Ticket eines eingestellten
   * Features wird `wontfix` und merkt ihn sich in `sunset_from`, wie beim
   * Einstellen auf dem Board (`sunsetTicket`), damit „Wiederbeleben“ ihn zurückholt.
   */
  sunsetFrom?: TriageStatus | undefined
  /** Nummer des obersten Ticket-Vorfahren im selben Feature (vierte Stufe): „Teil von #NN“. */
  partOf?: string | undefined
}

export interface PlannedFeature extends Partial<PlannedSource> {
  /** Ordnername unter dem Basisordner, neu und eindeutig; mit `existing` der vorhandene. */
  folder: string
  title: string
  description: string
  /** ID des Epics, ohne: unter „Weitere Features“. */
  epic?: string | undefined
  /** Der Status fällt auf `wontfix`. */
  sunset: boolean
  /** Der Ordner eines früheren Imports (Teil-Import): Nur die Tickets sind neu, `spec.md` steht schon. */
  existing?: true | undefined
  /**
   * Das Feature „Ohne Feature“ für Tickets ohne auffindbares Feature: `spec.md`
   * trägt `imported_bucket: "without-feature"`, damit ein späterer Import es in
   * jeder Sprache der App wiederfindet (`importExisting`), nicht am Titel.
   */
  bucket?: typeof WITHOUT_FEATURE_BUCKET | undefined
  tickets: PlannedTicket[]
}

export interface ImportPlan {
  epics: PlannedEpic[]
  /**
   * Neue Epics, für die in der Workflow-Konfiguration kein Platz mehr ist
   * (`MAX_EPICS`): Sie entstehen nicht, ihre Features stehen ohne Epic, das
   * Ergebnis nennt sie mit Grund `too-many-epics`.
   */
  overflowEpics: PlannedEpic[]
  /** In der Reihenfolge der Quellpfade; vorhandene Ordner danach, das Feature „Ohne Feature“ zuletzt. */
  features: PlannedFeature[]
  counts: Record<ImportOutcome, number>
  /** Je Datei, nach Pfad: Hier stehen die Listen zu jedem Zähler. */
  outcomes: { path: string; outcome: ImportOutcome }[]
  /** Je Namensschlüssel (`nameKey`) das Ziel eines Wikilinks im Text (Ticket 63). */
  links: ReadonlyMap<string, PlannedLinkTarget>
}

/** Wo eine schon importierte Quelldatei liegt: im Ordner `folder`, als Ticket mit `number`, sonst als `spec.md`. */
export interface ImportedPlace {
  folder: string
  number?: string | undefined
  /** Der Dateiname des Tickets in `issues/`, wenn bekannt: Verweise zeigen darauf. */
  file?: string | undefined
}

/** Was im Basisordner und in der Workflow-Konfiguration schon steht. */
export interface ImportExisting {
  featureFolders: readonly string[]
  epics: readonly Pick<WorkflowEpic, 'id' | 'title'>[]
  /** Die Werte von `imported_from` in vorhandenen Dateien. */
  importedFrom: readonly string[]
  /**
   * Wo frühere Importe liegen, je Quellpfad. Tickets unter einem schon
   * importierten Feature kommen in dessen Ordner, „Teil von“ zeigt auf ein schon
   * importiertes Ticket desselben Ordners.
   */
  places?: Readonly<Record<string, ImportedPlace>> | undefined
  /**
   * Wo frühere Importe liegen, je `source_id`, getrennt nach Stufe: So erkennt
   * ein Import eine Datei auch unter anderem Pfad wieder (erst ein Unterordner,
   * dann der ganze Vault).
   */
  sourceIds?: Readonly<Record<'feature' | 'ticket', Readonly<Record<string, ImportedPlace>>>> | undefined
  /** Je vorhandenem Feature-Ordner die höchste Ticketnummer: Neue Tickets dort zählen danach weiter. */
  lastNumbers?: Readonly<Record<string, number>> | undefined
  /** Der Ordner „Ohne Feature“ eines früheren Imports; ein weiterer Import legt keinen zweiten an. */
  withoutFeatureFolder?: string | undefined
}

/** Was der Plan neben den Quelldateien braucht. */
export interface ImportPlanArgs {
  mapping: ImportMapping
  existing: ImportExisting
  /** Texte aus dem Katalog: der Titel des Features für Tickets ohne Feature. */
  labels: { withoutFeature: string }
}

export interface ImportPlanInput extends ImportPlanArgs {
  files: readonly ImportSourceFile[]
}

/** `no-files`: Die Quelle hat keine Datei. `invalid-mapping`: Die Zuordnung besteht das Schema nicht. */
type ImportPlanReason = 'no-files' | 'invalid-mapping'
export type PlannedImport = ImportPlan | Refused<ImportPlanReason>
