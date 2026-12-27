/**
 * Port „Import-Planer“: rechnet Übersicht, Vorschau und Plan eines Imports
 * fremder Anforderungen (Spec `.scratch/workflow-board/specs/anforderungen-importieren.md`)
 * außerhalb der Ereignisschleife des Hauptprozesses. Für 5000 Dateien braucht
 * das Lesen der Frontmatter Sekunden; so lange stünden sonst alle Fenster.
 * `open` übergibt die gelesenen Dateien einmal, danach rechnet jede Anfrage auf
 * denselben Einträgen (`importSession`); `release` gibt sie frei.
 * Umgesetzt in `adapters/import-planner/` (ein `worker_threads`-Worker), Ersatz
 * in `tests/fakes/import-planner.ts`, beide gegen `tests/import-planner/conformance.ts`.
 */
import type { Refused } from '../../shared/file-problem'
import type { ImportFields } from '../../shared/workflow/import/mapping'
import type { ImportPlanArgs, PlannedImport } from '../../shared/workflow/import/plan-model'
import type { ImportSession } from '../../shared/workflow/import/session'
import type { ImportSourceFile } from '../../shared/workflow/import/source'
import type { ImportSurvey } from '../../shared/workflow/import/survey-model'

/** `failed`: Der Worker ließ sich nicht starten, brach ab oder kennt die Quelle nicht mehr. */
type ImportPlannerReason = 'failed'

type Planned<T> = Promise<T | Refused<ImportPlannerReason>>

/** Eine geöffnete Quelle. Nach `release` antwortet jede Anfrage mit `failed`. */
export interface PlannerSource {
  survey(fields?: ImportFields): Planned<ImportSurvey>
  preview(args: ImportPlanArgs): Planned<ReturnType<ImportSession['preview']>>
  plan(args: ImportPlanArgs): Planned<PlannedImport>
  release(): void
}

export interface ImportPlanner {
  open(files: readonly ImportSourceFile[]): Planned<PlannerSource>
}
