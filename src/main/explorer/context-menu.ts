/** Das Rechtsklick-Menü einer Datei oder eines Ordners im Explorer. */
import { join, relative } from 'node:path'
import { BrowserWindow, clipboard, Menu, shell, type WebContents } from 'electron'
import { explorer } from '../../shared/contract/explorer'
import { publish } from '../ipc/publish'
import { showMessage } from '../message-box'
import { messages } from '../messages'
import type { PlatformId } from '../ports/host-platform'
import { resolveEntry, type EntryPaths } from './entries'
import { openEntry } from './open-entry'

export async function showEntryMenu(
  environmentPath: string,
  entry: string,
  { canInsert, canOpenBeside }: { canInsert: boolean; canOpenBeside: boolean },
  contents: WebContents,
  host: PlatformId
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
    if (!paths) return showError(text.gone)
    await action(paths)
  }

  const text = messages().dialogs.entryMenu
  Menu.buildFromTemplate([
    {
      // Was sich einfügen lässt und wohin, weiß die Oberfläche: Sie kennt das
      // Terminal und prüft beim Eintreffen der Wahl noch einmal.
      label: text.insert,
      enabled: canInsert,
      click: () =>
        void withEntry(() => {
          if (!contents.isDestroyed()) publish(contents, explorer.insertChosen, entry)
        })
    },
    {
      // Der zweite Weg neben dem Ziehen an den Rand (U20).
      label: text.openBeside,
      enabled: canOpenBeside,
      click: () =>
        void withEntry(() => {
          if (!contents.isDestroyed()) publish(contents, explorer.besideChosen, entry)
        })
    },
    {
      label: text.openDefault,
      // Das Ziel eines Verweises nach außen öffnet die App nicht.
      enabled: !!found.target,
      click: () =>
        void withEntry(async () => {
          const failure = await openEntry(environmentPath, entry)
          if (failure) showError(text.openFailed(failure))
        })
    },
    {
      label: host === 'darwin' ? text.showInFinder : text.showInExplorer,
      click: () => void withEntry(({ path }) => shell.showItemInFolder(path))
    },
    {
      label: text.copyPath,
      // So wie im Baum, nicht aufgelöst, mit den Trennzeichen des Systems.
      click: () => void clipboard.writeText(relative(environmentPath, join(environmentPath, entry)))
    }
  ]).popup({ window })
}
