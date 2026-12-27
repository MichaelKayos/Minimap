/** Das Rechtsklick-Menü einer Datei oder eines Ordners im Explorer. */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { join, relative } from 'node:path'
import { explorer } from '../../shared/contract/explorer'
import { publish } from '../page/publish'
import { showNotice } from '../page/window-notice'
import type { SystemHost } from '../host'
import { messages } from '../../shared/i18n/current'
import type { MenuHost } from '../ports/menu-host'
import type { WindowConnection } from '../ports/connection'
import type { EntryMenuCommandId, EntryMenuOffer, EntryPaneAction } from '../../shared/entry-menu-commands'
import { entryMenuItems } from './entry-menu'
import { resolveEntry, type EntryPaths } from './entries'
import { openEntry, type OpenEntryParts } from './open-entry'

/** Eine HTML-Datei: Sie lässt sich im Studio öffnen (design-studio/08). */
const HTML_FILE = /\.html?$/i

/** Was das Menü braucht: wie beim Öffnen, dazu die Zwischenablage und ob Claude Code bereit ist. */
interface EntryMenuParts extends OpenEntryParts {
  menus: Pick<MenuHost, 'popup'>
  system: SystemHost
  claudeReady(): boolean
}

export async function showEntryMenu(
  parts: EntryMenuParts,
  environmentPath: AbsolutePath,
  entry: EntryPath,
  {
    canInsert,
    insertTitle,
    imported,
    canOpenBeside,
    inPane,
    reload,
    paneLocked,
    paneLayout,
    paneTab,
    newSession,
    newSessionFiles
  }: Omit<EntryMenuOffer, 'canOpenDefault'>,
  contents: WindowConnection
): Promise<void> {
  const { files, host, system } = parts
  const found = await resolveEntry(files, environmentPath, entry)
  // Ob es ein Ordner ist, entscheidet der Hauptprozess, nicht die Oberfläche (terminal/46).
  const folder = !!found && (await files.kind(environmentPath, entry)) === 'folder'
  if (!found || contents.isClosed()) return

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
    void withEntry(() => publish(contents, channel, entry))
  /** „Rechts daneben öffnen“ und „Darunter öffnen“: derselbe Weg, mit der Seite des neuen Feldes. */
  const beside = (edge: 'right' | 'bottom'): void =>
    void withEntry(() => publish(contents, explorer.besideChosen, { path: entry, edge }))

  const changeLayout = (action: EntryPaneAction): void =>
    void withEntry(() => publish(contents, explorer.paneLayoutChosen, { path: entry, action }))

  const text = messages().dialogs.entryMenu
  const actions: { [id in EntryMenuCommandId]: () => void } = {
    'entry-insert': () => answer(explorer.insertChosen),
    'entry-new-session': () => answer(explorer.newSessionChosen),
    // Den Ordner prüft `shell.open` noch einmal: Die Oberfläche schickt ihn zurück.
    'entry-terminal-here': () => answer(explorer.terminalChosen),
    'entry-import': () => answer(explorer.importChosen),
    'entry-origin': () => answer(explorer.originChosen),
    'entry-studio': () => answer(explorer.studioChosen),
    // „Feld aktivieren“: derselbe Weg wie „In Session einfügen“.
    'entry-activate': () => answer(explorer.activateChosen),
    'entry-new-tab': () => answer(explorer.newTabChosen),
    'entry-reload': () => answer(explorer.reloadChosen),
    'entry-lock-pane': () => answer(explorer.paneLockChosen),
    'entry-move-pane': () => changeLayout('move'),
    'entry-balance-panes': () => changeLayout('balance'),
    'entry-move-tab': () => changeLayout('tab'),
    'entry-beside': () => beside('right'),
    'entry-below': () => beside('bottom'),
    'entry-open-default': () =>
      void withEntry(async () => {
        const failure = await openEntry(parts, environmentPath, entry, contents)
        if (failure) showError(text.openFailed(failure))
      }),
    'entry-show-in-folder': () => void withEntry(({ path }) => system.shell.reveal(path)),
    // So wie im Baum, nicht aufgelöst, mit den Trennzeichen des Systems.
    'entry-copy-path': () => void system.clipboard.writeText(relative(environmentPath, join(environmentPath, entry))),
    // Für die ganze Auswahl, falls der Eintrag dazugehört: Das weiß die Oberfläche (dateien/24).
    'entry-delete': () => answer(explorer.deleteChosen)
  }
  const chosen = await parts.menus.popup(
    contents,
    entryMenuItems(messages(), host, {
      canInsert,
      insertTitle,
      imported,
      canOpenBeside,
      inPane,
      reload,
      paneLocked,
      paneLayout,
      paneTab,
      newSession,
      newSessionFiles,
      canStartSession: parts.claudeReady(),
      canOpenDefault: !!found.target,
      folder,
      studio: !folder && HTML_FILE.test(entry)
    })
  )
  if (chosen) actions[chosen]()
}
