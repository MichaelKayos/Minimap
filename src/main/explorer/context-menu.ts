/** Das Rechtsklick-Menü einer Datei oder eines Ordners im Explorer. */
import { join, relative } from 'node:path'
import { BrowserWindow, clipboard, Menu, shell, type WebContents } from 'electron'
import { explorer } from '../../shared/contract/explorer'
import { publish } from '../ipc/publish'
import { showMessage } from '../message-box'
import { platform } from '../platform'
import { resolveEntry, type EntryPaths } from './entries'
import { openEntry } from './open-entry'

export async function showEntryMenu(
  environmentPath: string,
  entry: string,
  canInsert: boolean,
  contents: WebContents
): Promise<void> {
  const found = await resolveEntry(environmentPath, entry)
  const window = contents.isDestroyed() ? null : BrowserWindow.fromWebContents(contents)
  if (!found || !window) return

  const showError = (message: string): void => {
    // Das Fenster kann inzwischen zu sein, etwa nach „Ordner wechseln“.
    const parent = window.isDestroyed() ? null : window
    void showMessage(parent, { type: 'error', message, detail: entry })
  }
  // Beim Klick neu geprüft: Das Menü kann lange offen sein.
  const withEntry = async (action: (paths: EntryPaths) => void | Promise<void>): Promise<void> => {
    const paths = await resolveEntry(environmentPath, entry)
    if (!paths) return showError('Diesen Eintrag gibt es nicht mehr.')
    await action(paths)
  }

  Menu.buildFromTemplate([
    {
      // Was sich einfügen lässt und wohin, weiß die Oberfläche: Sie kennt das
      // Terminal und prüft beim Eintreffen der Wahl noch einmal.
      label: 'In Session einfügen',
      enabled: canInsert,
      click: () =>
        void withEntry(() => {
          if (!contents.isDestroyed()) publish(contents, explorer.insertChosen, entry)
        })
    },
    {
      label: 'Im Standardprogramm öffnen',
      // Das Ziel eines Verweises nach außen öffnet die App nicht.
      enabled: !!found.target,
      click: () =>
        void withEntry(async () => {
          const failure = await openEntry(environmentPath, entry)
          if (failure) showError(`Ließ sich nicht öffnen: ${failure}`)
        })
    },
    {
      label: platform.showInFolderLabel,
      click: () => void withEntry(({ path }) => shell.showItemInFolder(path))
    },
    {
      label: 'Pfad kopieren',
      // So wie im Baum, nicht aufgelöst, mit den Trennzeichen des Systems.
      click: () => void clipboard.writeText(relative(environmentPath, join(environmentPath, entry)))
    }
  ]).popup({ window })
}
