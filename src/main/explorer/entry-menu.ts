/**
 * Das Rechtsklick-Menü einer Datei oder eines Ordners als Daten: Einträge,
 * Titel und was wählbar ist, kommen aus dem Register (`entryMenuCommands`,
 * user-interface/05) nach den Angaben der Oberfläche. Was eine Wahl tut, entscheidet
 * `context-menu.ts`; zeigen tut sie der Port `MenuHost` (architecture/93).
 */
import { menuEntries } from '../../shared/commands'
import { entryMenuCommands, type EntryMenuCommandId, type EntryMenuOffer } from '../../shared/entry-menu-commands'
import type { Messages } from '../../shared/i18n'
import type { PlatformId } from '../ports/host-platform'
import type { PopupEntry } from '../ports/menu-host'

export function entryMenuItems(
  messages: Messages,
  host: PlatformId,
  offer: EntryMenuOffer
): PopupEntry<EntryMenuCommandId>[] {
  return menuEntries(entryMenuCommands, messages, { ...offer, host }, host).map(
    ({ id, label, enabled, separated }) => ({ id, label, enabled, separated })
  )
}
