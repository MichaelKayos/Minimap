/** Der Filter „Nur offene“ im Workflow-Board. Er gilt für alle Boards und Fenster und bleibt über einen Neustart. */
import { join } from 'node:path'
import { app, BrowserWindow } from 'electron'
import { workflow } from '../../shared/contract/workflow'
import { publish } from '../ipc/publish'
import { asObject, readJsonFile, writeJsonFile } from '../json-file'
import { logError } from '../logger'

const KEY = 'workflowOpenOnly'
const settingsFilePath = (): string => join(app.getPath('userData'), 'settings.json')

let on: boolean | undefined

export function openOnlyOn(): boolean {
  if (on === undefined) {
    try {
      on = asObject(readJsonFile(settingsFilePath()))[KEY] === true
    } catch (error) {
      logError('workflow.open-only.read', error)
      on = false
    }
  }
  return on
}

/** Merkt sich die Wahl und sagt es allen Fenstern. */
export function setOpenOnly(value: boolean): void {
  if (openOnlyOn() === value) return
  on = value
  try {
    // Andere Einstellungen in der Datei bleiben.
    writeJsonFile(settingsFilePath(), { ...asObject(readJsonFile(settingsFilePath())), [KEY]: value })
  } catch (error) {
    // Bis zum Beenden gilt die Wahl trotzdem.
    logError('workflow.open-only.write', error)
  }
  for (const window of BrowserWindow.getAllWindows()) publish(window.webContents, workflow.openOnlyChanged, value)
}
