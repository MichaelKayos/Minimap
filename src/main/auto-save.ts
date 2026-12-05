/** Der Schalter „Automatisch speichern“. Er gilt für die ganze App und bleibt über einen Neustart. */
import { join } from 'node:path'
import { app, BrowserWindow } from 'electron'
import { preview } from '../shared/contract/preview'
import { publish } from './ipc/publish'
import { asObject, readJsonFile, writeJsonFile } from './json-file'
import { logError } from './logger'

const settingsFilePath = (): string => join(app.getPath('userData'), 'settings.json')

let on: boolean | undefined

export function autoSaveOn(): boolean {
  if (on === undefined) {
    try {
      on = asObject(readJsonFile(settingsFilePath()))['autoSave'] === true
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
      writeJsonFile(settingsFilePath(), {
        ...asObject(readJsonFile(settingsFilePath())),
        autoSave: value
      })
    } catch (error) {
      // Bis zum Beenden gilt die Wahl trotzdem.
      logError('auto-save.write', error)
    }
  }
  for (const window of BrowserWindow.getAllWindows()) {
    publish(window.webContents, preview.autoSaveChanged, value)
  }
}
