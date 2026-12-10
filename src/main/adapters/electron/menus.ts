/**
 * Port `MenuHost` mit `Menu` von Electron (technik/169): das Menü der App aus
 * `menuTemplate` und Kontextmenüs aus Einträgen. Die Seite eines Klicks sucht
 * `pageOfWindow`, das Fenster einer Seite `browserWindowOf` (`windows.ts`).
 */
import { Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import type { MenuHost, PopupEntry } from '../../ports/menu-host'
import type { PlatformId } from '../../ports/host-platform'
import { menuTemplate } from './menu-template'
import { showAppMenu } from './title-bar'
import { browserWindowOf, pageOfWindow } from './windows'

/** Die Einträge eines Kontextmenüs für Electron; ein Klick meldet die Kennung. */
export function popupTemplate<Id extends string>(
  entries: readonly PopupEntry<Id>[],
  chosen: (id: Id) => void
): MenuItemConstructorOptions[] {
  return entries.flatMap(({ id, label, enabled, separated }) => [
    ...(separated ? [{ type: 'separator' } satisfies MenuItemConstructorOptions] : []),
    { id, label, enabled, click: () => chosen(id) }
  ])
}

/**
 * Schließt das Menü ohne Wahl, gibt das `undefined`. Electron meldet das Schließen
 * je nach System auch vor dem Klick; darum erst eine Runde später, und ein Klick
 * in derselben Runde gewinnt (ein `Promise` nimmt nur den ersten Wert).
 */
export function closedWithout(resolve: (id: undefined) => void): () => void {
  return () => void setTimeout(() => resolve(undefined), 0)
}

/** `host`: das System, nach dem sich das Menü der App richtet; unter macOS steht es in der Menüleiste, nicht am ☰. */
export function electronMenuHost(host: PlatformId): MenuHost {
  return {
    popup(page, entries) {
      const window = browserWindowOf(page)
      if (!window) return Promise.resolve(undefined)
      return new Promise((resolve) =>
        Menu.buildFromTemplate(popupTemplate(entries, resolve)).popup({ window, callback: closedWithout(resolve) })
      )
    },

    setAppMenu(actions, state) {
      Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate(host, actions, state, pageOfWindow)))
    },

    setEnabled(id, enabled) {
      const item = Menu.getApplicationMenu()?.getMenuItemById(id)
      if (item) item.enabled = enabled
    },

    setChecked(id, checked) {
      const item = Menu.getApplicationMenu()?.getMenuItemById(id)
      if (item) item.checked = checked
    },

    popupAppMenu(page, point) {
      showAppMenu<BrowserWindow>(host, Menu.getApplicationMenu(), browserWindowOf(page) ?? null, point)
    }
  }
}
