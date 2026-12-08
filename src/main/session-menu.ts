/**
 * Das Rechtsklick-Menü einer Kachel. Was darin steht, bestimmt die Oberfläche:
 * Sie weiß, was gerade geht, und führt die Wahl auch aus.
 */
import { Menu } from 'electron'
import { sessions } from '../shared/contract/sessions'
import { publish } from './ipc/publish'
import type { Page } from './ports/page'
import { windowRefOf } from './windows'
import type { SessionMenuChoice, SessionMenuEntry } from '../shared/session'

export function showSessionMenu(
  sessionId: string,
  entries: SessionMenuEntry[],
  contents: Page
): void {
  const window = windowRefOf(contents)
  if (!window) return
  Menu.buildFromTemplate(
    entries.map(({ action, label, enabled }) => ({
      label,
      enabled,
      click: () => {
        const choice: SessionMenuChoice = { sessionId, action }
        if (!contents.isDestroyed()) publish(contents, sessions.menuChosen, choice)
      }
    }))
  ).popup({ window })
}
