/**
 * Die echten Bausteine für `compose`: Plattform des laufenden Systems, Agent SDK
 * und Dateien von Claude Code, Dialoge, Shell und Zwischenablage von Electron.
 */
import { electronClipboard } from '../adapters/electron/clipboard'
import { electronDialog } from '../adapters/electron/dialog'
import { electronShell } from '../adapters/electron/shell'
import { claudeData } from '../adapters/claude-data'
import { platform } from '../adapters/platform'
import { logger } from '../logger'
import { windowOfPage } from '../windows'
import type { AppParts } from './compose'

export function hostParts(): AppParts {
  return {
    platform,
    claudeData: claudeData(platform, logger),
    dialog: electronDialog(windowOfPage),
    shell: electronShell,
    clipboard: electronClipboard(logger)
  }
}
