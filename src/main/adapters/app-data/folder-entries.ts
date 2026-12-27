/**
 * Ein Eintrag je Ordner in einer Datei der App-Daten (`autopilot.json`, `interaction-settings.json`,
 * `autopilot-runs.json`, `autopilot-run-counts.json`): der Schlüssel `folderKey`, Lesen ohne Ausnahme
 * (ohne Datei oder unlesbar `undefined`) und Ändern nur des eigenen Eintrags;
 * scheitert eins, steht es im Protokoll unter `<name>.read` bzw. `<name>.write`.
 */
import { folderKey, type PathPlatform } from '../../../shared/path-containment'
import { asObject } from '../../../shared/util/as-object'
import type { AppData, AppFile } from '../../ports/app-data'
import type { Logger } from '../../ports/logger'
import { contentOf, writeFailure } from '../../ports/stored-content'

export function folderEntries(
  appData: AppData,
  file: AppFile,
  { platform, log, name }: { platform: PathPlatform; log: Pick<Logger, 'error'>; name: string }
) {
  const keyOf = (environmentPath: string): string => folderKey(environmentPath, platform)
  return {
    /** Der gespeicherte Eintrag des Ordners, ungelesen. */
    read(environmentPath: string): unknown {
      const read = appData.read(file)
      if (!read.ok && read.reason === 'io') log.error(`${name}.read`, read.reason)
      return contentOf(read)?.[keyOf(environmentPath)]
    },
    /** Ersetzt den Eintrag des Ordners durch `change(bisher)`; die anderen Ordner bleiben. */
    update(environmentPath: string, change: (current: unknown) => unknown) {
      const key = keyOf(environmentPath)
      const failure = writeFailure(
        appData.update(
          file,
          (current) => {
            const all = asObject(current)
            return { ...all, [key]: change(all[key]) }
          },
          { onCorrupt: 'preserve' }
        )
      )
      if (!failure) return undefined
      if (failure === 'io') log.error(`${name}.write`, failure)
      return { reason: 'storage' } as const
    }
  }
}
