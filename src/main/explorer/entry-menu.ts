/**
 * Das Rechtsklick-Menü einer Datei oder eines Ordners, ohne Electron: Einträge,
 * Titel und was wählbar ist, kommen aus dem Register (`entryMenuCommands`,
 * technik/140) nach den Angaben der Oberfläche; was ein Klick tut, gibt
 * `context-menu.ts` hinein.
 */
import type { MenuItemConstructorOptions } from 'electron'
import { menuEntries } from '../../shared/commands'
import { entryMenuCommands, type EntryMenuCommandId, type EntryMenuOffer } from '../../shared/entry-menu-commands'
import type { Messages } from '../../shared/i18n'
import type { PlatformId } from '../ports/host-platform'

type EntryMenuActions = { [id in EntryMenuCommandId]: () => void }

export function entryMenuItems(
  messages: Messages,
  host: PlatformId,
  offer: EntryMenuOffer,
  actions: EntryMenuActions
): MenuItemConstructorOptions[] {
  return menuEntries(entryMenuCommands, messages, { ...offer, host }, host).flatMap(
    ({ id, label, enabled, separated }) => [
      ...(separated ? [{ type: 'separator' } satisfies MenuItemConstructorOptions] : []),
      { id, label, enabled, click: actions[id] }
    ]
  )
}
