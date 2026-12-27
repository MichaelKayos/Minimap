/**
 * Eine gelesene Quelle eines Imports (Spec anforderungen-importieren): Die
 * Dateien werden einmal gelesen (YAML geparst), Übersicht, Vorschau und Plan
 * rechnen danach auf denselben Einträgen, so oft der Nutzer die Zuordnung
 * ändert. Wer die Quelle hält, hält dieses Objekt; im Hauptprozess läuft es in
 * einem Worker (`adapters/import-planner`), damit die Ereignisschleife frei bleibt.
 */
import type { ImportFields } from './mapping'
import { planEntries } from './plan'
import type { ImportPlanArgs, PlannedImport } from './plan-model'
import { importPreview, type ImportPreview } from './preview'
import { readImportEntries, type ImportSourceFile } from './source'
import { surveyEntries } from './survey'
import type { ImportSurvey } from './survey-model'

export interface ImportSession {
  survey(fields?: ImportFields): ImportSurvey
  preview(args: ImportPlanArgs): ImportPreview | Exclude<PlannedImport, { epics: unknown }>
  plan(args: ImportPlanArgs): PlannedImport
}

export function importSession(files: readonly ImportSourceFile[]): ImportSession {
  const entries = readImportEntries(files)
  return {
    survey: (fields) => surveyEntries(entries, fields),
    preview(args) {
      const plan = planEntries(entries, args)
      return 'reason' in plan ? plan : importPreview(plan)
    },
    plan: (args) => planEntries(entries, args)
  }
}
