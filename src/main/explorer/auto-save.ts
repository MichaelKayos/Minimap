/** Der Schalter „Automatisch speichern“. Er gilt für die ganze App und bleibt über einen Neustart. */
import { preview } from '../../shared/contract/preview'
import { asObject } from '../../shared/util/as-object'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { Broadcast } from '../page/publish'
import type { Logger } from '../ports/logger'

/** Der Schalter, einmal im Zusammenbau angelegt. Er liest die Datei erst, wenn jemand fragt. */
export function createAutoSave({
  appData,
  broadcast,
  log
}: {
  appData: AppData
  broadcast: Broadcast
  log: Pick<Logger, 'error'>
}) {
  let on: boolean | undefined

  function autoSaveOn(): boolean {
    if (on === undefined) {
      try {
        on = asObject(appData.read(APP_FILES.settings))['autoSave'] === true
      } catch (error) {
        log.error('auto-save.read', error)
        on = false
      }
    }
    return on
  }

  /** Merkt sich die Wahl und sagt es allen Fenstern. */
  function setAutoSave(value: boolean): void {
    const before = autoSaveOn()
    on = value
    if (before !== value) {
      try {
        // Andere Einstellungen in der Datei bleiben.
        appData.setKey(APP_FILES.settings, 'autoSave', value)
      } catch (error) {
        // Bis zum Beenden gilt die Wahl trotzdem.
        log.error('auto-save.write', error)
      }
    }
    broadcast(preview.autoSaveChanged, value)
  }

  return { autoSaveOn, setAutoSave }
}

/** Der Schalter, wie `createAutoSave` ihn anlegt. */
export type AutoSave = ReturnType<typeof createAutoSave>
