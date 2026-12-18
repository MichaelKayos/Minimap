/**
 * Der Verlauf der Läufe je Ordner (always-on-agents/07, Spec Q21, Q22): lokal
 * in `userData/autopilot-runs.json`, ein Schlüssel je Umgebung (`folderKey`,
 * `folderEntries`) mit der Liste der Läufe, die ältesten zuerst, höchstens
 * `MAX_RUNS`. Eigene Datei, damit `autopilot.json` klein bleibt. Gelesen mit
 * `readAutopilotRuns` (ungültige Einträge fallen weg, eine ungültige Datei gilt
 * als leer). Die Struktur steht in der Spec unter „Verlauf der Läufe (Schnittstelle)“.
 */
import { readAutopilotRuns, type AutopilotRun } from '../../shared/autopilot/runs'
import type { PathPlatform } from '../../shared/path-containment'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { Logger } from '../ports/logger'
import { folderEntries } from '../folder-entries'

export function createRunsStore(appData: AppData, log: Pick<Logger, 'error'>, platform: PathPlatform) {
  const entries = folderEntries(appData, APP_FILES.autopilotRuns, { platform, log, name: 'autopilot.runs' })

  /** Die Läufe des Ordners; leer ohne Datei oder wenn sie nicht lesbar ist. */
  const runs = (environmentPath: string): AutopilotRun[] => readAutopilotRuns(entries.read(environmentPath))

  /**
   * Ändert die Läufe des Ordners mit `change` (eine reine Funktion, die ohne
   * Änderung dieselbe Liste zurückgibt); ohne Änderung schreibt sie nichts.
   */
  function update(environmentPath: string, change: (runs: readonly AutopilotRun[]) => readonly AutopilotRun[]): void {
    const before = runs(environmentPath)
    if (change(before) === before) return
    entries.update(environmentPath, (stored) => readAutopilotRuns(change(readAutopilotRuns(stored))))
  }

  return { runs, update }
}

export type RunsStore = ReturnType<typeof createRunsStore>
