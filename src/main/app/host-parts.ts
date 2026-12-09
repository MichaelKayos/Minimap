/**
 * Die echten Bausteine für `compose`: Plattform des laufenden Systems, Agent SDK,
 * Dateien von Claude Code, Dateien der Umgebung, Dialoge, Shell und Zwischenablage von Electron,
 * dazu die Hülle der App (`hostShell`).
 */
import { electronAppShell } from '../adapters/electron/app-shell'
import { electronClipboard } from '../adapters/electron/clipboard'
import { electronDialog } from '../adapters/electron/dialog'
import { electronShell } from '../adapters/electron/shell'
import { claudeData } from '../adapters/claude-data'
import { nodeGitFiles } from '../adapters/node-files/git-files'
import { environmentFiles } from '../adapters/node-files/text-files'
import { platform } from '../adapters/platform'
import type { AppIpcEvent } from '../ipc/sender'
import type { AppShell } from '../ports/app-shell'
import { windowOfPage } from '../windows/windows'
import type { AppParts } from './compose'

export function hostParts(): AppParts {
  return {
    platform,
    files: environmentFiles,
    gitFiles: nodeGitFiles,
    logged: (log) => ({
      claudeData: claudeData(platform, log),
      dialog: electronDialog(windowOfPage),
      shell: electronShell,
      clipboard: electronClipboard(log)
    })
  }
}

/** Die Hülle der App von Electron (technik/123). */
export const hostShell: AppShell<AppIpcEvent> = electronAppShell
