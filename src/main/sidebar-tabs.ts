/**
 * Der zuletzt gewählte Reiter der Seitenleiste je Ordner der Umgebung
 * (session-baum-seitenleiste/42). Wie Breite und Einklappen gilt er für alle
 * Fenster und bleibt über einen Neustart, in `userData/settings.json` unter
 * `sidebarTabs`. Die Oberfläche hat keinen eigenen Speicher dafür: Der des
 * Webview hängt am Ursprung der Seite und unterscheidet sich je Engine.
 */
import * as v from 'valibot'
import { SIDEBAR_TABS, type SidebarTab } from '../shared/contract/app'
import { asObject } from '../shared/as-object'
import { appData } from './app-data'
import { logError } from './logger'
import { APP_FILES } from './ports/app-data'

const KEY = 'sidebarTabs'
const tabSchema = v.picklist(SIDEBAR_TABS)

let current: Record<string, SidebarTab> | undefined

/** Die gemerkten Reiter; ungültige Einträge fallen weg. */
function fromFile(): Record<string, SidebarTab> {
  const stored = Object.entries(asObject(asObject(appData().read(APP_FILES.settings))[KEY]))
  const valid = stored.filter((entry): entry is [string, SidebarTab] => v.is(tabSchema, entry[1]))
  return Object.fromEntries(valid)
}

/** Alle gemerkten Reiter, je Ordner. Ohne Wahl ist es leer. */
export function sidebarTabs(): Record<string, SidebarTab> {
  if (current === undefined) {
    try {
      current = fromFile()
    } catch (error) {
      logError('sidebar-tabs.read', error)
      current = {}
    }
  }
  return { ...current }
}

/** Merkt den Reiter dieses Ordners. Andere Ordner und Einstellungen bleiben. */
export function setSidebarTab(folder: string, tab: SidebarTab): void {
  const before = sidebarTabs()
  if (before[folder] === tab) return
  const next = { ...before, [folder]: tab }
  current = next
  try {
    appData().setKey(APP_FILES.settings, KEY, next)
  } catch (error) {
    // Bis zum Beenden gilt die Wahl trotzdem.
    logError('sidebar-tabs.write', error)
  }
}
