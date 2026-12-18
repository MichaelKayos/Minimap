/**
 * Ob eine Umgebung den MCP-Server `minimap-interactions` bekommt (Q75):
 * lokal in `userData/interaction-settings.json`, ein Schlüssel je Umgebung,
 * aus ohne Eintrag. Die Konfiguration von Claude bleibt unberührt. Ein
 * ungültiger Eintrag gilt als aus.
 */
import * as v from 'valibot'
import type { PathPlatform } from '../../shared/path-containment'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { Logger } from '../ports/logger'
import { folderEntries } from '../folder-entries'

const entrySchema = v.object({ enabled: v.literal(true) })

export function createInteractionSettings(appData: AppData, log: Pick<Logger, 'error'>, platform: PathPlatform) {
  const entries = folderEntries(appData, APP_FILES.interactionSettings, { platform, log, name: 'interaction-settings' })
  return {
    enabled: (environmentPath: string): boolean => v.is(entrySchema, entries.read(environmentPath)),
    setEnabled(environmentPath: string, enabled: boolean): void {
      entries.update(environmentPath, () => (enabled ? { enabled: true } : undefined))
    }
  }
}
