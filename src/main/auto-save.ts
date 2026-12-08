/** Der Schalter „Automatisch speichern“. Er gilt für die ganze App und bleibt über einen Neustart. */
import { preview } from '../shared/contract/preview'
import { asObject } from '../shared/as-object'
import { appData } from './app-data'
import { broadcast } from './ipc/publish'
import { logError } from './logger'
import { APP_FILES } from './ports/app-data'

let on: boolean | undefined

export function autoSaveOn(): boolean {
  if (on === undefined) {
    try {
      on = asObject(appData().read(APP_FILES.settings))['autoSave'] === true
    } catch (error) {
      logError('auto-save.read', error)
      on = false
    }
  }
  return on
}

/** Merkt sich die Wahl und sagt es allen Fenstern. */
export function setAutoSave(value: boolean): void {
  const before = autoSaveOn()
  on = value
  if (before !== value) {
    try {
      // Andere Einstellungen in der Datei bleiben.
      appData().setKey(APP_FILES.settings, 'autoSave', value)
    } catch (error) {
      // Bis zum Beenden gilt die Wahl trotzdem.
      logError('auto-save.write', error)
    }
  }
  broadcast(preview.autoSaveChanged, value)
}
