/**
 * Das Rechtsklick-Menü einer Kachel. Was darin steht, bestimmt die Oberfläche:
 * Sie weiß, was gerade geht, und führt die Wahl auch aus. Hier sind die
 * Einträge Daten; zeigen tut sie der Port `MenuHost`.
 */
import { sessions } from '../../shared/contract/sessions'
import { publish } from '../page/publish'
import type { MenuHost, PopupEntry } from '../ports/menu-host'
import type { Page } from '../ports/page'
import type { SessionMenuChoice, SessionMenuEntry } from '../../shared/session'
import type { SessionId } from '../../shared/brands'

/** Die Einträge des Menüs; die Kennung ist die Aktion. */
export function sessionMenuEntries(entries: readonly SessionMenuEntry[]): PopupEntry<SessionMenuEntry['action']>[] {
  return entries.map(({ action, label, enabled }) => ({ id: action, label, enabled }))
}

/** Zeigt das Menü im Fenster der Seite; die Wahl geht an die Seite zurück. */
export async function showSessionMenu(
  menus: Pick<MenuHost, 'popup'>,
  sessionId: SessionId,
  entries: readonly SessionMenuEntry[],
  page: Page
): Promise<void> {
  if (page.isDestroyed()) return
  const action = await menus.popup(page, sessionMenuEntries(entries))
  if (action === undefined || page.isDestroyed()) return
  const choice: SessionMenuChoice = { sessionId, action }
  publish(page, sessions.menuChosen, choice)
}
