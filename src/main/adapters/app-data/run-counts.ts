/**
 * Das Zählprotokoll der Läufe je Ordner (laufgrenzen/04) in
 * `userData/autopilot-run-counts.json`: ein Schlüssel je Umgebung wie im
 * Verlauf, darunter die Summen je Woche (`src/shared/autopilot/run-counts.ts`).
 * Eigene Datei, weil die Summen den Verlauf überdauern. Nur `runs-store.ts`
 * schreibt sie, denn dort läuft jede Änderung des Verlaufs durch.
 */
import { countedChanges, readRunCounts } from '../../../shared/autopilot/run-counts'
import type { AutopilotRun } from '../../../shared/autopilot/runs'
import type { PathPlatform } from '../../../shared/path-containment'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type { Logger } from '../../ports/logger'
import { folderEntries } from './folder-entries'

export function runCounts(appData: AppData, log: Pick<Logger, 'error'>, platform: PathPlatform) {
  const entries = folderEntries(appData, APP_FILES.autopilotRunCounts, { platform, log, name: 'autopilot.run-counts' })
  return {
    /**
     * Legt das Protokoll des Ordners an, falls es fehlt, mit den schon beendeten
     * Läufen des Verlaufs. Aufgerufen unter der Sperre des Verlaufs: So zählt
     * kein zweiter Prozess dieselben Läufe noch einmal.
     */
    begin(environmentPath: string, runs: readonly AutopilotRun[]): void {
      if (entries.read(environmentPath) !== undefined) return
      entries.update(environmentPath, (stored) => stored ?? countedChanges({}, [], runs))
    },
    /** Zählt, was sich im gespeicherten Verlauf von `before` zu `after` änderte. */
    add(environmentPath: string, before: readonly AutopilotRun[], after: readonly AutopilotRun[]): void {
      const change = (stored: unknown) => {
        const counts = readRunCounts(stored)
        return { counts, next: countedChanges(counts, before, after) }
      }
      const { counts, next } = change(entries.read(environmentPath))
      if (next !== counts) entries.update(environmentPath, (stored) => change(stored).next)
    }
  }
}
