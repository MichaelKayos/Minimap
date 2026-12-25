/**
 * Die Schritte von „Anforderungen importieren“ (workflow-board/60, Spec
 * `.scratch/workflow-board/specs/anforderungen-importieren.md`): Quelle öffnen,
 * neu zählen, planen und schreiben. Die Route `workflow-import.*` hält nur die
 * Wahl je Fenster, das Token und „ein Lauf je Umgebung“ und reicht weiter.
 * Gerechnet wird im Import-Planer (Worker), geschrieben nur über den Datei-Port
 * der Umgebung in deren Basisordner, nie in die Quelle.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { Language } from '../../shared/i18n'
import type { PathPlatform } from '../../shared/path-containment'
import type { ImportFields, ImportMapping } from '../../shared/workflow/import/mapping'
import type { ImportPlanArgs } from '../../shared/workflow/import/plan-model'
import { defaultImportMapping, surveyFits, type ImportSurvey } from '../../shared/workflow/import/survey-model'
import type { ImportPlanner, PlannerSource } from '../ports/import-planner'
import type { MarkdownSource, MarkdownSourceRead, MarkdownSourceReason } from '../ports/markdown-source'
import type { BoardWrite } from './board'
import { workflowConfigOf } from './follow'
import { saveImportEpics } from './import-epics'
import { readImportExisting } from './import-existing'
import { IMPORT_SOURCE_LIMITS } from './import-limits'
import { importOverlap } from './import-overlap'
import { importTexts } from './import-texts'
import { writeImport } from './requirements-import'

/** Was die Schritte brauchen: Datei-Port und Board-Stand der Umgebung, die Quelle und den Planer. */
type ImportStepParts = Parameters<typeof workflowConfigOf>[0] &
  Parameters<typeof saveImportEpics>[0] & {
    markdownSource: MarkdownSource
    importPlanner: ImportPlanner
    files: BoardWrite['files']
    board: { state: BoardWrite['state'] }
  }

/** Eine geöffnete Quelle: der volle Pfad bleibt im Hauptprozess, die Dateien im Worker. */
interface OpenedImportSource {
  source: string
  read: MarkdownSourceRead
  planned: PlannerSource
  survey: ImportSurvey
  mapping: ImportMapping
}

/** Liegt der Basisordner in der Quelle oder sie in ihm, schriebe der Import in die Quelle; nicht auflösbar: `failed`. */
async function overlapRefusal(
  parts: ImportStepParts,
  environment: AbsolutePath,
  source: string,
  platform: PathPlatform
) {
  const overlap = await importOverlap(parts, environment, source, platform)
  if (overlap === 'unresolved') return { reason: 'failed' as const }
  return overlap ? { reason: overlap } : undefined
}

/** Die Übersicht als Antwort: passt sie in keine Zuordnung, `too-many-values`. */
type Counted = { survey: ImportSurvey; mapping: ImportMapping } | Refused<'failed' | 'too-many-values'>

function fitting(survey: ImportSurvey | Refused<'failed'>): Counted {
  if ('reason' in survey) return survey
  return surveyFits(survey) ? { survey, mapping: defaultImportMapping(survey) } : { reason: 'too-many-values' as const }
}

/** Warum keine Quelle geöffnet wurde (siehe `IMPORT_CHOOSE_REASONS`). */
type OpenReason = MarkdownSourceReason | 'overlaps' | 'no-files' | 'too-many-values'

/** Prüft, liest und öffnet die gewählte Quelle; scheitert ein Schritt, ist nichts mehr geöffnet. */
export async function openImportSource(
  parts: ImportStepParts,
  environment: AbsolutePath,
  source: string,
  platform: PathPlatform
): Promise<OpenedImportSource | Refused<OpenReason>> {
  const overlap = await overlapRefusal(parts, environment, source, platform)
  if (overlap) return overlap
  const read = await parts.markdownSource.readMarkdown(source, IMPORT_SOURCE_LIMITS)
  if ('reason' in read) return read
  if (!read.files.length) return { reason: 'no-files' as const }
  const planned = await parts.importPlanner.open(read.files)
  if ('reason' in planned) return planned
  const counted = fitting(await planned.survey())
  if ('reason' in counted) {
    planned.release()
    return counted
  }
  return { source, read, planned, ...counted }
}

/** Zählt die geöffnete Quelle mit anderen Feldern neu. */
export async function recountImportSource(planned: PlannerSource, fields: ImportFields): Promise<Counted> {
  return fitting(await planned.survey(fields))
}

/** Der Stand der Umgebung zum Schreiben. */
async function boardWrite(parts: ImportStepParts, environment: AbsolutePath, language: Language): Promise<BoardWrite> {
  return {
    state: parts.board.state,
    files: parts.files,
    environmentPath: environment,
    config: await workflowConfigOf(parts, environment),
    language
  }
}

/** Was der Plan braucht: der vollständig gelesene Bestand im Basisordner, oder warum er sich nicht lesen ließ. */
async function planArgs(write: BoardWrite, mapping: ImportMapping, language: Language) {
  const existing = await readImportExisting(write)
  if ('reason' in existing) return existing
  // Nur Daten: Die Argumente gehen zum Worker des Planers (`postMessage`), die Texte der Dateien mit Funktionen nicht.
  return {
    mapping,
    existing,
    labels: { withoutFeature: importTexts(language).withoutFeature }
  } satisfies ImportPlanArgs
}

/** Die Vorschau zur Zuordnung. */
export async function previewImport(
  parts: ImportStepParts,
  environment: AbsolutePath,
  planned: PlannerSource,
  mapping: ImportMapping,
  language: Language
) {
  const args = await planArgs(await boardWrite(parts, environment, language), mapping, language)
  return 'reason' in args ? args : planned.preview(args)
}

/** Die geöffnete Quelle, in die ein Lauf schreibt. */
interface ImportRunSource {
  environment: AbsolutePath
  source: string
  planned: PlannerSource
}

/**
 * Prüft die Überschneidung noch einmal (der Basisordner kann sich geändert
 * haben), plant neu und schreibt. `written` mit dem Stand, damit die Route den
 * Wächter auf einen eben angelegten Basisordner setzt.
 */
export async function runImport(
  parts: ImportStepParts,
  selection: ImportRunSource,
  mapping: ImportMapping,
  options: { platform: PathPlatform; language: Language; progress: (done: number, total: number) => void }
) {
  const { environment, source, planned } = selection
  const overlap = await overlapRefusal(parts, environment, source, options.platform)
  if (overlap) return overlap
  const write = await boardWrite(parts, environment, options.language)
  const args = await planArgs(write, mapping, options.language)
  if ('reason' in args) return args
  const plan = await planned.plan(args)
  if ('reason' in plan) return plan
  const result = await writeImport(write, plan, importTexts(options.language).file, {
    saveEpics: (epics) => saveImportEpics(parts, environment, epics),
    progress: options.progress
  })
  return { result, root: write.config.root }
}
