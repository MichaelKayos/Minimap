/**
 * Die echten Bausteine für `compose`: Plattform des laufenden Systems, Agent SDK,
 * Dateien von Claude Code, Dateien der Umgebung, Dialoge, Shell und Zwischenablage von Electron.
 */
import { electronClipboard } from '../adapters/electron/clipboard'
import { electronDialog } from '../adapters/electron/dialog'
import { electronShell } from '../adapters/electron/shell'
import { claudeData } from '../adapters/claude-data'
import { nodeGitFiles } from '../adapters/node-files/git-files'
import { environmentFiles } from '../adapters/node-files/text-files'
import { platform } from '../adapters/platform'
import { logger } from '../logger'
import { windowOfPage } from '../windows'
import type { AppParts } from './compose'

export function hostParts(): AppParts {
  return {
    platform,
    claudeData: claudeData(platform, logger),
    files: environmentFiles,
    gitFiles: nodeGitFiles,
    dialog: electronDialog(windowOfPage),
    shell: electronShell,
    clipboard: electronClipboard(logger)
  }
}
