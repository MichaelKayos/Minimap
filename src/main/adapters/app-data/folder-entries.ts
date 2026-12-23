/**
 * Ein Eintrag je Ordner in einer Datei der App-Daten (`autopilot.json`, `interaction-settings.json`,
 * `autopilot-runs.json`): der Schlüssel `folderKey`, Lesen ohne Ausnahme
 * (ohne Datei oder unlesbar `undefined`) und Ändern nur des eigenen Eintrags;
 * scheitert eins, steht es im Protokoll unter `<name>.read` bzw. `<name>.write`.
 */
import { folderKey, type PathPlatform } from '../../../shared/path-containment'
import { asObject } from '../../../shared/util/as-object'
import type { AppData, AppFile } from '../../ports/app-data'
import type { Logger } from '../../ports/logger'

export function folderEntries(
  appData: AppData,
  file: AppFile,
  { platform, log, name }: { platform: PathPlatform; log: Pick<Logger, 'error'>; name: string }
) {
  const keyOf = (environmentPath: string): string => folderKey(environmentPath, platform)
  return {
    /** Der gespeicherte Eintrag des Ordners, ungelesen. */
    read(environmentPath: string): unknown {
      try {
        return asObject(appData.read(file))[keyOf(environmentPath)]
      } catch (error) {
        log.error(`${name}.read`, error)
        return undefined
      }
    },
    /** Ersetzt den Eintrag des Ordners durch `change(bisher)`; die anderen Ordner bleiben. */
    update(environmentPath: string, change: (current: unknown) => unknown) {
      const key = keyOf(environmentPath)
      try {
        let written = false
        appData.update(
          file,
          (current) => {
            written = true
            const all = asObject(current)
            return { ...all, [key]: change(all[key]) }
          },
          { onCorrupt: 'preserve' }
        )
        return written ? undefined : ({ reason: 'storage' } as const)
      } catch (error) {
        log.error(`${name}.write`, error)
        return { reason: 'storage' } as const
      }
    }
  }
}
