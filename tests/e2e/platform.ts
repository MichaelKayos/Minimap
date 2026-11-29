import { readFile } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import type { Platform } from '../../src/main/platform'

const root = process.env['MINIMAP_E2E_ROOT']
if (!root || !isAbsolute(root)) throw new Error('Minimap-E2E benötigt ein temporäres Testprofil.')
export const fixtureRoot = root
const isWindows = process.platform === 'win32'

// Nur dieser Build ersetzt die Grenze zum externen Claude-Prozess.
export const platform: Platform = {
  async findClaude() {
    return { stdout: '/demo/bin/claude', stderr: '', exitCode: 0 }
  },
  async runClaude(args) {
    if (args[0] === '--bg') {
      return {
        stdout: '',
        stderr: 'Workspace not trusted. Run `claude` once and accept the trust prompt.',
        exitCode: 1
      }
    }
    switch (JSON.stringify(args)) {
      case '["agents","--json"]':
        return {
          stdout: await readFile(join(fixtureRoot, 'agents.json'), 'utf8'),
          stderr: '',
          exitCode: 0
        }
      case '["attach","--help"]':
        return { stdout: 'Usage: claude attach', stderr: '', exitCode: 0 }
      default:
        throw new Error(`Kein Testdatensatz für Claude Code: ${args.join(' ')}`)
    }
  },
  claudeTerminal() {
    throw new Error('Dieser Testdatensatz enthält keine PTY-Session.')
  },
  async shellVariables() {
    return {}
  },
  claudeDir: () => join(fixtureRoot, 'claude'),
  managedSettingsDir: () => join(fixtureRoot, 'managed-settings'),
  desktopSessionsDirs: () => [join(fixtureRoot, 'desktop-sessions')],
  showInFolderLabel: isWindows ? 'Im Datei-Explorer zeigen' : 'Im Finder zeigen',
  claudeInstallCommand: 'claude installieren',
  shortcutModifier: isWindows ? 'ctrlKey' : 'metaKey',
  menuShortcut: (key) => `${isWindows ? 'Ctrl' : 'Cmd'}+${key}`
}
