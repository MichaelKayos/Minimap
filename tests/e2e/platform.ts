import { readFileSync } from 'node:fs'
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
  // Statt `claude attach` hält eine Shell die PTY offen und schreibt jedes Byte
  // ihrer Eingabe mit. `kaputt…` steht für ein `attach`, das scheitert.
  loginShellTerminal(command) {
    const attachId = /^claude attach ([\w-]+)$/.exec(command)?.[1]
    if (!attachId) throw new Error(`Kein Testdatensatz für Terminal-Befehl: ${command}`)
    // `eingabe…` zeigt eine Eingabe wie claude. Den Aufruf schreibt der Test.
    if (attachId.startsWith('eingabe')) {
      const call: string[] = JSON.parse(readFileSync(join(fixtureRoot, `${attachId}.json`), 'utf8'))
      return {
        file: process.execPath,
        args: [join(import.meta.dirname, '../../tests/e2e/fake-claude-prompt.cjs'), ...call],
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
        outputFilter: (forward) => ({ receive: forward, release() {} })
      }
    }
    const script = attachId.startsWith('kaputt')
      ? // Scheitert erst, wenn der Test die Datei löscht.
        ': > "$0"; printf "Gleich Schluss."; while [ -e "$0" ]; do sleep 0.05; done; exit 1'
      : // `?2004h` wie claude: Eingefügtes kommt dann zwischen Marken an.
        'stty raw -echo; : > "$0"; printf "\\033[?2004hBereit."; exec cat > "$0"'
    return {
      file: '/bin/sh',
      args: ['-c', script, join(fixtureRoot, `eingabe-${attachId}`)],
      env: process.env,
      outputFilter: (forward) => ({ receive: forward, release() {} })
    }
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
