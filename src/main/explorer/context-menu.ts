/** Das Rechtsklick-Menü einer Datei oder eines Ordners im Explorer. */
import { join, relative } from 'node:path'
import { Menu } from 'electron'
import { explorer } from '../../shared/contract/explorer'
import { publish } from '../page/publish'
import { showNotice } from '../windows/window-notice'
import type { SystemHost } from '../host/system-host'
import { messages } from '../../shared/i18n/current'
import type { Page } from '../ports/page'
import { popupMenuOn } from '../windows/windows'
import type { EntryMenuOffer } from '../../shared/entry-menu-commands'
import { entryMenuItems } from './entry-menu'
import { resolveEntry, type EntryPaths } from './entries'
import { openEntry, type OpenEntryParts } from './open-entry'

/** Was das Menü braucht: wie beim Öffnen, dazu die Zwischenablage und ob Claude Code bereit ist. */
interface EntryMenuParts extends OpenEntryParts {
  system: SystemHost
  claudeReady(): boolean
}

export async function showEntryMenu(
  parts: EntryMenuParts,
  environmentPath: string,
  entry: string,
  { canInsert, canOpenBeside, inPane, newSession, newSessionFiles }: Omit<EntryMenuOffer, 'canOpenDefault'>,
  contents: Page
): Promise<void> {
  const { files, host, system } = parts
  const found = await resolveEntry(files, environmentPath, entry)
  if (!found || contents.isDestroyed()) return

  // Als Hinweis im Fenster (U8). Ist es inzwischen zu, etwa nach „Ordner wechseln“, als Dialog.
  const showError = (message: string): void => showNotice(system.dialog, contents, { message, detail: entry })
  // Beim Klick neu geprüft: Das Menü kann lange offen sein.
  const withEntry = async (action: (paths: EntryPaths) => void | Promise<void>): Promise<void> => {
    const paths = await resolveEntry(files, environmentPath, entry)
    if (!paths) return showError(text.gone)
    await action(paths)
  }
  /** Gibt nur den Pfad an die Oberfläche zurück; was daraus wird, entscheidet sie. */
  const answer = (channel: typeof explorer.insertChosen): void =>
    void withEntry(() => {
      if (!contents.isDestroyed()) publish(contents, channel, entry)
    })
  /** „Feld aktivieren“: derselbe Weg. */
  const activate = (): void => answer(explorer.activateChosen)
  /** Ebenso für „Rechts daneben öffnen“ und „Darunter öffnen“, mit der Seite des neuen Feldes. */
  const beside = (edge: 'right' | 'bottom'): void =>
    void withEntry(() => {
      if (!contents.isDestroyed()) publish(contents, explorer.besideChosen, { path: entry, edge })
    })

  const text = messages().dialogs.entryMenu
  popupMenuOn(
    contents,
    Menu.buildFromTemplate(
      entryMenuItems(
        messages(),
        host,
        {
          canInsert,
          canOpenBeside,
          inPane,
          newSession,
          newSessionFiles,
          canStartSession: parts.claudeReady(),
          canOpenDefault: !!found.target
        },
        {
          'entry-insert': () => answer(explorer.insertChosen),
          'entry-new-session': () => answer(explorer.newSessionChosen),
          'entry-activate': activate,
          'entry-beside': () => beside('right'),
          'entry-below': () => beside('bottom'),
          'entry-open-default': () =>
            void withEntry(async () => {
              const failure = await openEntry(parts, environmentPath, entry, contents)
              if (failure) showError(text.openFailed(failure))
            }),
          'entry-show-in-folder': () => void withEntry(({ path }) => system.shell.reveal(path)),
          // So wie im Baum, nicht aufgelöst, mit den Trennzeichen des Systems.
          'entry-copy-path': () =>
            void system.clipboard.writeText(relative(environmentPath, join(environmentPath, entry))),
          // Für die ganze Auswahl, falls der Eintrag dazugehört: Das weiß die Oberfläche (dateien/24).
          'entry-delete': () => answer(explorer.deleteChosen)
        }
      )
    )
  )
}
