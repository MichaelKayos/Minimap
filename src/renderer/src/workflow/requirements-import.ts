/**
 * Der Dialog „Anforderungen importieren“ (workflow-board/62, Spec anforderungen-importieren): sein View-Model
 * (`ImportDialogView`) und die Entscheidungen, die er zeigt: Zeilen der Typen und Status, Änderungen an der
 * Zuordnung, die gemerkte Zuordnung je Ordner, Problemzeilen der Vorschau, wann „Vorschau“ und „Importieren“ gehen,
 * und das Ergebnis. Übersicht, Vorschau und Plan rechnet der Hauptprozess (`workflow-import.*`).
 */
import type {
  IMPORT_CHOOSE_REASONS,
  IMPORT_PLAN_REASONS,
  IMPORT_RUN_REASONS,
  IMPORT_SKIP_REASONS,
  IMPORT_SURVEY_REASONS
} from '../../../shared/contract/workflow-import'
import type { FileReason } from '../../../shared/file-problem'
import {
  importLevels,
  statusTarget,
  typeTarget,
  type ImportFields,
  type ImportMapping,
  type ImportTicketType
} from '../../../shared/workflow/import/mapping'
import type { ImportPreview } from '../../../shared/workflow/import/preview'
import { mappedStatusCounts, type ImportSurvey } from '../../../shared/workflow/import/survey-model'
import type { TriageStatus } from '../../../shared/workflow/model'

export type ImportLevel = (typeof importLevels)[number]

/** Die Felder, die der Dialog zeigt; `sourceId` geht unverändert mit. */
export const fieldKeys = ['type', 'parent', 'status', 'title', 'description', 'order'] as const
export type FieldKey = (typeof fieldKeys)[number]

type ReasonOf<List extends readonly string[]> = List[number]

/**
 * Gründe aus `workflow-import.*`, die der Dialog als Wort zeigt; „abgebrochen“ zeigt er nicht. `failed` steht nur für
 * die Quelle (`choose`); scheitert Übersicht oder Vorschau, heißt es `count-failed`, beim Schreiben `write-failed`,
 * auch wenn der Aufruf selbst scheitert.
 */
export type ImportReason =
  | Exclude<
      ReasonOf<
        | typeof IMPORT_CHOOSE_REASONS
        | typeof IMPORT_SURVEY_REASONS
        | typeof IMPORT_PLAN_REASONS
        | typeof IMPORT_RUN_REASONS
      >,
      'cancelled'
    >
  | 'count-failed'
  | 'write-failed'

/** Die gewählte Quelle: nur ihr Name, nie ein Pfad; dazu die Dateien, die nicht gelesen wurden. */
export interface ImportSourceView {
  name: string
  files: number
  skipped: readonly { path: string; reason: ReasonOf<typeof IMPORT_SKIP_REASONS> }[]
}

/** Das Ergebnis: angelegte Dateien je Stufe und die gescheiterten mit Grund. */
export interface ImportResultView {
  created: number
  epics: number
  features: number
  tickets: number
  failed: readonly ImportFailure[]
}

/** Eine gescheiterte Datei mit Grund des Datei-Ports, oder ein Epic ohne Platz in der Konfiguration (`entry`: sein Titel). */
type ImportFailure = { entry: string; reason: FileReason } | { entry: string; reason: 'too-many-epics' }

/** Der Schritt des Dialogs. */
type ImportPhase =
  | { kind: 'choose' }
  | { kind: 'reading' }
  | { kind: 'mapping' }
  | { kind: 'writing'; done: number; total: number }
  | { kind: 'done'; result: ImportResultView }

/** Problemzeilen der Vorschau, in dieser Reihenfolge. */
const problemKinds = ['parent-not-found', 'duplicate-name', 'without-feature', 'invalid-frontmatter'] as const
export type ProblemKind = (typeof problemKinds)[number]

/** Alles, was der Dialog zeigt; die Wahl geht als Ereignis zurück. */
export interface ImportDialogView {
  phase: ImportPhase
  source: ImportSourceView | null
  survey: ImportSurvey | null
  mapping: ImportMapping | null
  fieldsOpen: boolean
  /** `null`: noch keine oder eine verworfene Vorschau; „Importieren“ ist dann aus. */
  preview: ImportPreview | null
  openProblems: readonly ProblemKind[]
  /** Eine Übersicht oder Vorschau ist unterwegs. */
  pending: boolean
  refusal: ImportReason | null
}

export function emptyImportView(): ImportDialogView {
  return {
    phase: { kind: 'choose' },
    source: null,
    survey: null,
    mapping: null,
    fieldsOpen: false,
    preview: null,
    openProblems: [],
    pending: false,
    refusal: null
  }
}

interface ImportTypeRow {
  /** Schlüssel der Zeile; `''` sind die Dateien ohne Typ. */
  key: string
  /** `null`: ohne Typ, immer „Nicht importieren“. */
  value: string | null
  count: number
  level: ImportLevel
  /** Die Art, die „Ticket“ nimmt; ohne Wahl `task`. */
  ticketType: ImportTicketType
}

/** Je gefundenem Typ die Zeile, die Dateien ohne Typ zuletzt (Spec Entscheidung 3). */
export function importTypeRows(survey: ImportSurvey, mapping: ImportMapping): ImportTypeRow[] {
  const rows = survey.types.map(({ value, count }): ImportTypeRow => {
    const target = typeTarget(mapping, value)
    return { key: value, value, count, level: target.level, ticketType: target.ticketType ?? 'task' }
  })
  if (!survey.withoutType) return rows
  return [...rows, { key: '', value: null, count: survey.withoutType, level: 'skip', ticketType: 'task' }]
}

/** Je Status der Tickets und Features nach der Typ-Zuordnung die Zeile mit dem Status in Minimap (Spec Entscheidung 4). */
export function importStatusRows(
  survey: ImportSurvey,
  mapping: ImportMapping
): { value: string; count: number; status: TriageStatus }[] {
  return mappedStatusCounts(survey, mapping).map(({ value, count }) => ({
    value,
    count,
    status: statusTarget(mapping, value)
  }))
}

export function withTypeLevel(mapping: ImportMapping, type: string, level: ImportLevel): ImportMapping {
  const ticketType = typeTarget(mapping, type).ticketType ?? 'task'
  return { ...mapping, types: { ...mapping.types, [type]: level === 'ticket' ? { level, ticketType } : { level } } }
}

export function withTicketType(mapping: ImportMapping, type: string, ticketType: ImportTicketType): ImportMapping {
  return { ...mapping, types: { ...mapping.types, [type]: { level: 'ticket', ticketType } } }
}

export function withStatus(mapping: ImportMapping, value: string, status: TriageStatus): ImportMapping {
  return { ...mapping, statuses: { ...mapping.statuses, [value]: status } }
}

/** Ein neuer Feldname ohne Leerraum außen; `undefined`, wenn er leer ist oder gleich bleibt. */
export function withField(fields: ImportFields, key: FieldKey, value: string): ImportFields | undefined {
  const name = value.trim()
  return name && name !== fields[key] ? { ...fields, [key]: name } : undefined
}

/** Zugeklappt stehen die gewählten Felder hinter der Überschrift, in ihrer Reihenfolge. */
export const fieldsSummary = (fields: ImportFields): string => fieldKeys.map((key) => fields[key]).join(' · ')

/** Ob zwei Feldwahlen gleich sind, auch in `sourceId`. */
export const sameFields = (a: ImportFields, b: ImportFields): boolean =>
  fieldKeys.every((key) => a[key] === b[key]) && a.sourceId.join('\n') === b.sourceId.join('\n')

/**
 * Die Vorbelegung `base` mit der gemerkten Wahl darüber, nur für Typen und Status, die in der neuen Übersicht
 * vorkommen; die Felder bleiben die der Übersicht.
 */
export function rememberedMapping(
  base: ImportMapping,
  survey: ImportSurvey,
  remembered: ImportMapping | undefined
): ImportMapping {
  if (!remembered) return base
  const types = { ...base.types }
  for (const { value } of survey.types) {
    if (Object.hasOwn(remembered.types, value)) types[value] = remembered.types[value]!
  }
  const statuses = { ...base.statuses }
  for (const value of new Set(survey.types.flatMap((type) => type.statuses.map((status) => status.value)))) {
    if (Object.hasOwn(remembered.statuses, value)) statuses[value] = remembered.statuses[value]!
  }
  return { fields: base.fields, types, statuses }
}

/** So viele Dateien zeigt eine Problemzeile, der Rest steht als Zahl. */
const SHOWN_FILES = 10

/** Die Problemzeilen mit Anzahl; die Liste ist gekürzt, der Rest kommt aus der Zählung. */
export function previewProblems(
  preview: ImportPreview
): { kind: ProblemKind; count: number; files: string[]; rest: number }[] {
  return problemKinds
    .filter((kind) => preview.counts[kind] > 0)
    .map((kind) => {
      const files = preview.lists[kind].slice(0, SHOWN_FILES)
      return { kind, count: preview.counts[kind], files, rest: Math.max(0, preview.counts[kind] - files.length) }
    })
}

/** Dateien, die „Importieren“ schreibt: `spec.md` je neuem Feature und die Tickets. */
export const importWrites = (preview: ImportPreview): number => preview.features + preview.tickets

/** „Vorschau“ geht, sobald gelesen ist, nichts aussteht und keine frische Vorschau steht. */
export const canPreview = (view: ImportDialogView): boolean =>
  view.phase.kind === 'mapping' && !!view.survey?.files && !view.pending && !view.preview

/** „Importieren“ geht erst mit frischer Vorschau, die ein Epic oder eine Datei anlegt. */
export const canImport = (view: ImportDialogView): boolean =>
  view.phase.kind === 'mapping' &&
  !view.pending &&
  !!view.preview &&
  view.preview.epics.fresh + importWrites(view.preview) > 0

/** Das Ergebnis aus der Antwort von `workflow-import.run`: `spec.md` sind Features, die übrigen Dateien Tickets. */
export function importResultOf(run: {
  epics: readonly string[]
  created: readonly string[]
  failed: readonly ImportFailure[]
}): ImportResultView {
  const features = run.created.filter((path) => path.endsWith('/spec.md')).length
  return {
    created: run.created.length,
    epics: run.epics.length,
    features,
    tickets: run.created.length - features,
    failed: run.failed
  }
}
