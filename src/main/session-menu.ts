/**
 * Das Rechtsklick-Menü einer Kachel. Was darin steht, bestimmt die Oberfläche:
 * Sie weiß, was gerade geht, und führt die Wahl auch aus.
 */
import { BrowserWindow, Menu, type WebContents } from 'electron'
import { sessions } from '../shared/contract/sessions'
import { publish } from './ipc/publish'
import type { SessionMenuChoice, SessionMenuEntry } from '../shared/session'

export function showSessionMenu(
  sessionId: string,
  entries: SessionMenuEntry[],
  contents: WebContents
): void {
  const window = contents.isDestroyed() ? null : BrowserWindow.fromWebContents(contents)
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
