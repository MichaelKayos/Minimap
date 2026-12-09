/** Das Rechtsklick-Menü einer Datei oder eines Ordners im Explorer. */
import { join, relative } from 'node:path'
import { Menu } from 'electron'
import { explorer } from '../../shared/contract/explorer'
import { claudeReady } from '../claude-ready'
import { publish } from '../ipc/publish'
import { showNotice } from '../window-notice'
import { clipboardHost, shellHost } from '../system-host'
import { messages } from '../../shared/i18n/current'
import type { Page } from '../ports/page'
import type { PlatformId } from '../ports/host-platform'
import { popupMenuOn } from '../windows'
import { entryMenuItems, type EntryMenuOffer } from './entry-menu'
import { resolveEntry, type EntryPaths } from './entries'
import { openEntry } from './open-entry'

export async function showEntryMenu(
  environmentPath: string,
  entry: string,
  { canInsert, canOpenBeside, newSession, newSessionFiles }: Omit<EntryMenuOffer, 'canOpenDefault'>,
  contents: Page,
  host: PlatformId
): Promise<void> {
  const found = await resolveEntry(environmentPath, entry)
  if (!found || contents.isDestroyed()) return

  // Als Hinweis im Fenster (U8). Ist es inzwischen zu, etwa nach „Ordner wechseln“, als Dialog.
  const showError = (message: string): void => showNotice(contents, { message, detail: entry })
  // Beim Klick neu geprüft: Das Menü kann lange offen sein.
  const withEntry = async (action: (paths: EntryPaths) => void | Promise<void>): Promise<void> => {
    const paths = await resolveEntry(environmentPath, entry)
    if (!paths) return showError(text.gone)
    await action(paths)
  }
  /** Gibt nur den Pfad an die Oberfläche zurück; was daraus wird, entscheidet sie. */
  const answer = (channel: typeof explorer.insertChosen): void =>
    void withEntry(() => {
      if (!contents.isDestroyed()) publish(contents, channel, entry)
    })
  /** Ebenso für „Rechts daneben öffnen“ und „Darunter öffnen“, mit der Seite des neuen Feldes. */
  const beside = (edge: 'right' | 'bottom'): void =>
    void withEntry(() => {
      if (!contents.isDestroyed()) publish(contents, explorer.besideChosen, { path: entry, edge })
    })

  const text = messages().dialogs.entryMenu
  popupMenuOn(contents, Menu.buildFromTemplate(entryMenuItems(text, host, {
    canInsert,
    canOpenBeside,
    newSession,
    newSessionFiles,
    canStartSession: claudeReady(),
    canOpenDefault: !!found.target
  }, {
    insert: () => answer(explorer.insertChosen),
    newSession: () => answer(explorer.newSessionChosen),
    openBeside: () => beside('right'),
    openBelow: () => beside('bottom'),
    openDefault: () =>
      void withEntry(async () => {
        const failure = await openEntry(environmentPath, entry, host, contents)
        if (failure) showError(text.openFailed(failure))
      }),
    showInFolder: () => void withEntry(({ path }) => shellHost().reveal(path)),
    // So wie im Baum, nicht aufgelöst, mit den Trennzeichen des Systems.
    copyPath: () => void clipboardHost().writeText(relative(environmentPath, join(environmentPath, entry))),
    // Für die ganze Auswahl, falls der Eintrag dazugehört: Das weiß die Oberfläche (dateien/24).
    delete: () => answer(explorer.deleteChosen)
  })))
}
