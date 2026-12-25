/**
 * Der Verlauf der Läufe je Ordner (always-on-agents/07, Spec Q21, Q22): lokal
 * in `userData/autopilot-runs.json`, ein Schlüssel je Umgebung (`folderKey`,
 * `folderEntries`) mit der Liste der Läufe, die ältesten zuerst, höchstens
 * `MAX_RUNS`. Eigene Datei, damit `autopilot.json` klein bleibt. Gelesen mit
 * `readAutopilotRuns` (ungültige Einträge fallen weg, eine ungültige Datei gilt
 * als leer). Jede Änderung geht auch ins Zählprotokoll (`run-counts.ts`). Die Struktur steht in der Spec unter „Verlauf der Läufe (Schnittstelle)“.
 */
import { readAutopilotRuns, type AutopilotRun } from '../../../shared/autopilot/runs'
import type { PathPlatform } from '../../../shared/path-containment'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type { Logger } from '../../ports/logger'
import { folderEntries } from './folder-entries'
import { runCounts } from './run-counts'

export function createRunsStore(appData: AppData, log: Pick<Logger, 'error'>, platform: PathPlatform) {
  const entries = folderEntries(appData, APP_FILES.autopilotRuns, { platform, log, name: 'autopilot.runs' })
  const counts = runCounts(appData, log, platform)

  /** Die Läufe des Ordners; leer ohne Datei oder wenn sie nicht lesbar ist. */
  const runs = (environmentPath: string): AutopilotRun[] => readAutopilotRuns(entries.read(environmentPath))

  /**
   * Ändert die Läufe des Ordners mit `change` (eine reine Funktion, die ohne
   * Änderung dieselbe Liste zurückgibt); ohne Änderung schreibt sie nichts.
   * Gezählt wird, was dieser Aufruf am gespeicherten Stand änderte, und erst,
   * wenn es gespeichert ist: Von zwei Prozessen zählt jeden Übergang nur einer.
   */
  function update(environmentPath: string, change: (runs: readonly AutopilotRun[]) => readonly AutopilotRun[]) {
    const before = runs(environmentPath)
    if (change(before) === before) return
    let step: Record<'from' | 'to', readonly AutopilotRun[]> = { from: [], to: [] }
    const failure = entries.update(environmentPath, (stored) => {
      const from = readAutopilotRuns(stored)
      counts.begin(environmentPath, from)
      step = { from, to: change(from) }
      return readAutopilotRuns(step.to)
    })
    if (!failure) counts.add(environmentPath, step.from, step.to)
    return failure
  }

  return { runs, update }
}
