/**
 * Die Breite der Seitenleiste, die der Nutzer gezogen hat. Gilt für alle Fenster
 * und bleibt über einen Neustart, in `userData/settings.json` unter `sidebarWidth`.
 */
import { join } from 'node:path'
import { app, BrowserWindow } from 'electron'
import { app as appContract } from '../shared/contract/app'
import { normalizeSidebarWidth } from '../shared/sidebar-width'
import { publish } from './ipc/publish'
import { asObject, readJsonFile, writeJsonFile } from './json-file'
import { logError } from './logger'

const KEY = 'sidebarWidth'
const settingsFilePath = (): string => join(app.getPath('userData'), 'settings.json')

let loaded = false
let current: number | undefined

/** Die gemerkte Breite; `undefined`, solange keine gewählt ist. */
export function sidebarWidth(): number | undefined {
  if (!loaded) {
    loaded = true
    try {
      current = normalizeSidebarWidth(asObject(readJsonFile(settingsFilePath()))[KEY])
    } catch (error) {
      logError('sidebar-width.read', error)
    }
  }
  return current
}

/** Merkt die Breite und sagt es allen Fenstern. */
export function setSidebarWidth(width: number): void {
  const next = normalizeSidebarWidth(width)
  if (next === undefined || next === sidebarWidth()) return
  current = next
  try {
    // Andere Einstellungen in der Datei bleiben.
    const file = settingsFilePath()
    writeJsonFile(file, { ...asObject(readJsonFile(file)), [KEY]: next })
  } catch (error) {
    // Bis zum Beenden gilt die Breite trotzdem.
    logError('sidebar-width.write', error)
  }
  for (const window of BrowserWindow.getAllWindows()) publish(window.webContents, appContract.sidebarWidthChanged, next)
}
