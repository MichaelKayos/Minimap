import { readFile } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import type { Platform } from '../../src/main/platform'

const root = process.env['MINIMAP_E2E_ROOT']
if (!root || !isAbsolute(root)) throw new Error('Minimap-E2E benötigt ein temporäres Testprofil.')
export const fixtureRoot = root

// Nur dieser Build ersetzt die Grenze zum externen Claude-Prozess.
export const platform: Platform = {
  async runInLoginShell(command) {
    switch (command) {
      case 'command -v claude':
        return { stdout: '/demo/bin/claude', stderr: '', exitCode: 0 }
      case 'claude agents --json':
        return {
          stdout: await readFile(join(fixtureRoot, 'agents.json'), 'utf8'),
          stderr: '',
          exitCode: 0
        }
      case 'claude attach --help':
        return { stdout: 'Usage: claude attach', stderr: '', exitCode: 0 }
      default:
        throw new Error(`Kein Testdatensatz für Shell-Befehl: ${command}`)
    }
  },
  loginShellTerminal() {
    throw new Error('Dieser Testdatensatz enthält keine PTY-Session.')
  },
  quoteForShell() {
    throw new Error('Dieser Testdatensatz startet keine Claude-Session.')
  },
  async shellVariables() {
    return {}
  },
  claudeDir: () => join(fixtureRoot, 'claude'),
  managedSettingsDir: () => join(fixtureRoot, 'managed-settings'),
  desktopSessionsDir: () => join(fixtureRoot, 'desktop-sessions'),
  showInFolderLabel: 'Im Finder zeigen',
  claudeInstallCommand: 'claude installieren',
  shortcutModifier: 'metaKey',
  menuShortcut: (key) => `Cmd+${key}`
}
