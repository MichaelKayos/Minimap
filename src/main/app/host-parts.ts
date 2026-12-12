/**
 * Die echten Bausteine für `compose`: Plattform des laufenden Systems, CLI, Agent SDK,
 * Dateien von Claude Code und der Umgebung, der Wächter (chokidar), PTY, App-Daten, Fenster, Menüs und
 * Aufzeichnung, Dialoge, Shell und Zwischenablage von Electron, dazu die Hülle der App (`hostShell`).
 * Nur hier werden Adapter für den Zusammenbau gewählt (technik/168).
 */
import { inboxJournal } from '../adapters/app-data/inbox-journal'
import { createAppData } from '../adapters/app-data'
import { claudeCli } from '../adapters/claude-cli'
import { claudeProvider, claudeTurnSettings } from '../adapters/claude-provider'
import { electronAppShell } from '../adapters/electron/app-shell'
import { codexProvider } from '../adapters/electron/codex-provider'
import { electronClipboard } from '../adapters/electron/clipboard'
import { electronDialog } from '../adapters/electron/dialog'
import { electronDiagnostics } from '../adapters/electron/diagnostics'
import { electronMenuHost } from '../adapters/electron/menus'
import { electronShell } from '../adapters/electron/shell'
import { electronWindowHost, windowOfPage } from '../adapters/electron/windows'
import { claudeData } from '../adapters/claude-data'
import { fileWatcher } from '../adapters/chokidar/file-watcher'
import { gitCliOn } from '../adapters/git-cli/git-cli'
import { nodeGitFiles } from '../adapters/node-files/git-files'
import { environmentFiles } from '../adapters/node-files/text-files'
import { unixPty } from '../adapters/node-pty/unix'
import { jobObjectAddon, windowsPty } from '../adapters/node-pty/win32/pty'
import { platform as systemPlatform } from '../adapters/platform'
import { setupShellOn } from '../adapters/setup-shell/setup-shell'
import type { AppIpcEvent } from '../ipc/sender'
import { installMenu } from '../menu'
import type { AppShell } from '../ports/app-shell'
import type { HostPlatform } from '../ports/host-platform'
import { createWindows } from '../windows'
import type { AppParts } from './compose'

/**
 * `platform`: das System, nach dem sich CLI, Dateien von Claude Code und PTY
 * richten. Der E2E-Einstieg gibt einen Ersatz (`tests/fakes/platform.ts`).
 */
export function hostParts(platform: HostPlatform = systemPlatform): AppParts {
  return {
    platform,
    files: environmentFiles,
    watcher: fileWatcher,
    inboxJournal,
    gitFiles: nodeGitFiles,
    gitCli: gitCliOn(platform),
    setupShell: setupShellOn(platform),
    // Unter Windows laufen alle Terminals im PTY-Helfer (`adapters/node-pty/win32/`),
    // unter macOS und Linux im Hauptprozess.
    pty: (log, appFiles) =>
      platform.id === 'win32'
        ? windowsPty(log, jobObjectAddon({ packaged: appFiles.info().packaged, bundled: appFiles.bundled }))
        : unixPty(log),
    appData: createAppData,
    nativeProvider: (appFiles) => codexProvider(platform.id, appFiles.file('codex'), appFiles.info().version),
    windows: (parts) =>
      createWindows(
        electronWindowHost({ host: parts.host, packaged: parts.appFiles.info().packaged, log: parts.log }),
        parts
      ),
    menus: electronMenuHost(platform.id),
    menu: installMenu,
    diagnostics: electronDiagnostics,
    logged: (log) => {
      const data = claudeData(platform, log, fileWatcher)
      return {
        agentProvider: claudeProvider(platform, claudeCli(platform), data, claudeTurnSettings(platform)),
        sessionPreferences: data,
        dialog: electronDialog(windowOfPage),
        shell: electronShell,
        clipboard: electronClipboard(log)
      }
    }
  }
}

/** Die Hülle der App von Electron (technik/123). */
export const hostShell: AppShell<AppIpcEvent> = electronAppShell
