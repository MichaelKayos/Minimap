/**
 * Ob die Seitenleiste im breiten Fenster eingeklappt ist (app-rahmen/31). Wie
 * die Breite gilt es für alle Fenster und bleibt über einen Neustart, in
 * `userData/settings.json` unter `sidebarCollapsed`. Der Eintrag „Ansicht →
 * Seitenleiste“ im Menü zeigt denselben Stand.
 */
import { join } from 'node:path'
import { app, BrowserWindow, Menu } from 'electron'
import { app as appContract } from '../shared/contract/app'
import { publish } from './ipc/publish'
import { asObject, readJsonFile, writeJsonFile } from './json-file'
import { logError } from './logger'
import { SIDEBAR_MENU_ID } from './menu-template'

const KEY = 'sidebarCollapsed'
const settingsFilePath = (): string => join(app.getPath('userData'), 'settings.json')

let current: boolean | undefined

/** `true`, wenn die Seitenleiste eingeklappt ist; ohne Wahl ist sie offen. */
export function sidebarCollapsed(): boolean {
  if (current === undefined) {
    try {
      current = asObject(readJsonFile(settingsFilePath()))[KEY] === true
    } catch (error) {
      logError('sidebar-collapsed.read', error)
      current = false
    }
  }
  return current
}

/** Hakt den Eintrag im Menü passend zum Stand an: Häkchen heißt „Seitenleiste ist zu sehen“. */
export function syncSidebarMenuItem(): void {
  const item = Menu.getApplicationMenu()?.getMenuItemById(SIDEBAR_MENU_ID)
  if (item) item.checked = !sidebarCollapsed()
}

/** Merkt den Stand, sagt es allen Fenstern und dem Menü. */
export function setSidebarCollapsed(collapsed: boolean): void {
  const changed = collapsed !== sidebarCollapsed()
  current = collapsed
  if (changed) {
    try {
      // Andere Einstellungen in der Datei bleiben.
      const file = settingsFilePath()
      writeJsonFile(file, { ...asObject(readJsonFile(file)), [KEY]: collapsed })
    } catch (error) {
      // Bis zum Beenden gilt die Wahl trotzdem.
      logError('sidebar-collapsed.write', error)
    }
  }
  syncSidebarMenuItem()
  if (!changed) return
  for (const window of BrowserWindow.getAllWindows()) publish(window.webContents, appContract.sidebarCollapsedChanged, collapsed)
}
