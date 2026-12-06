/**
 * Wie der Nutzer Boards sieht: „Nur offene“ und Board oder Liste. Gilt für alle
 * Boards und Fenster und bleibt über einen Neustart, in `settings.json`.
 */
import { join } from 'node:path'
import { app, BrowserWindow } from 'electron'
import { workflow } from '../../shared/contract/workflow'
import type { BoardPreferences } from '../../shared/workflow/model'
import { publish } from '../ipc/publish'
import { asObject, readJsonFile, writeJsonFile } from '../json-file'
import { logError } from '../logger'

const KEYS = { openOnly: 'workflowOpenOnly', layout: 'workflowLayout' } as const
const settingsFilePath = (): string => join(app.getPath('userData'), 'settings.json')

let current: BoardPreferences | undefined

export function boardPreferences(): BoardPreferences {
  if (!current) {
    let stored: Record<string, unknown> = {}
    try {
      stored = asObject(readJsonFile(settingsFilePath()))
    } catch (error) {
      logError('workflow.preferences.read', error)
    }
    current = { openOnly: stored[KEYS.openOnly] === true, layout: stored[KEYS.layout] === 'list' ? 'list' : 'board' }
  }
  return current
}

/** Merkt sich die Wahl und sagt es allen Fenstern. */
export function setBoardPreferences(change: { [K in keyof BoardPreferences]?: BoardPreferences[K] | undefined }): void {
  const before = boardPreferences()
  const next = { openOnly: change.openOnly ?? before.openOnly, layout: change.layout ?? before.layout }
  if (next.openOnly === before.openOnly && next.layout === before.layout) return
  current = next
  try {
    // Andere Einstellungen in der Datei bleiben.
    writeJsonFile(settingsFilePath(), { ...asObject(readJsonFile(settingsFilePath())), [KEYS.openOnly]: next.openOnly, [KEYS.layout]: next.layout })
  } catch (error) {
    // Bis zum Beenden gilt die Wahl trotzdem.
    logError('workflow.preferences.write', error)
  }
  for (const window of BrowserWindow.getAllWindows()) publish(window.webContents, workflow.preferencesChanged, next)
}
