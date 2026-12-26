/**
 * Was der Autopilot je Ordner speichert (always-on-agents/04, Spec Q4, Q10,
 * Q14): lokal in `userData/autopilot.json`, nie in `workflow.json`, ein
 * Schlüssel je Umgebung (`folderKey`, `folderEntries`) mit `config` (was der
 * Dialog einstellt) und `memory` (Reihe der Fehlstarts, Anhalten, gescheiterte
 * Starts je Ticket). Gelesen bei jeder Frage, die Datei ist klein; ungültige
 * Teile fallen auf Vorgaben zurück (`readAutopilotConfig`, `readAutopilotMemory`).
 */
import { readAutopilotConfig, type AutopilotConfig } from '../../../shared/autopilot/config'
import { readHandedPulls, type HandedPull } from '../../../shared/autopilot/handed-pull'
import { readAutopilotMemory, type AutopilotMemory } from '../../../shared/autopilot/watch'
import type { PathPlatform } from '../../../shared/path-containment'
import { asObject } from '../../../shared/util/as-object'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type { Logger } from '../../ports/logger'
import { folderEntries } from './folder-entries'

export function createAutopilotStore(appData: AppData, log: Pick<Logger, 'error'>, platform: PathPlatform) {
  const entries = folderEntries(appData, APP_FILES.autopilot, { platform, log, name: 'autopilot' })
  const entryOf = (environmentPath: string): Record<string, unknown> => asObject(entries.read(environmentPath))
  /** Ersetzt einen Teil des Eintrags, die übrigen bleiben. */
  const write = (environmentPath: string, part: 'config' | 'memory' | 'handed', value: unknown) =>
    entries.update(environmentPath, (entry) => ({ ...asObject(entry), [part]: value }))

  return {
    config: (environmentPath: string): AutopilotConfig => readAutopilotConfig(entryOf(environmentPath)['config']),
    memory: (environmentPath: string): AutopilotMemory => readAutopilotMemory(entryOf(environmentPath)['memory']),
    saveConfig: (environmentPath: string, config: AutopilotConfig) => write(environmentPath, 'config', config),
    saveMemory: (environmentPath: string, memory: AutopilotMemory) => write(environmentPath, 'memory', memory),
    handed: (environmentPath: string) => readHandedPulls(entryOf(environmentPath)['handed']),
    saveHanded: (environmentPath: string, pulls: HandedPull[]) => write(environmentPath, 'handed', pulls)
  }
}
