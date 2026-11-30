import { readFileSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { isAbsolute, join, resolve } from 'node:path'
import type { Platform } from '../../src/main/platform'

const root = process.env['MINIMAP_E2E_ROOT']
if (!root || !isAbsolute(root)) throw new Error('Minimap-E2E benötigt ein temporäres Testprofil.')
export const fixtureRoot = root
const isWindows = process.platform === 'win32'
const agentsFile = join(fixtureRoot, 'agents.json')

// Nur dieser Build ersetzt die Grenze zum externen Claude-Prozess.
export const platform: Platform = {
  async findClaude() {
    return { stdout: '/demo/bin/claude', stderr: '', exitCode: 0 }
  },
  async runClaude(args, options) {
    if (args[0] === '--bg') {
      const answer = await readFile(join(fixtureRoot, 'eingabe-workspace-trust'), 'utf8')
        .catch((error: NodeJS.ErrnoException) => {
          if (error.code !== 'ENOENT') throw error
          return ''
        })
      if (answer.includes('\r')) {
        const agents = JSON.parse(await readFile(agentsFile, 'utf8'))
        await writeFile(agentsFile, JSON.stringify([...agents, {
          sessionId: '00000000-0000-4000-8000-000000000003',
          id: 'workspace-demo',
          kind: 'background',
          status: 'idle',
          cwd: options?.cwd,
          startedAt: Date.now()
        }]))
        await writeFile(join(fixtureRoot, 'workspace-start.json'), JSON.stringify(args))
        return { stdout: 'backgrounded · workspace-demo', stderr: '', exitCode: 0 }
      }
      return {
        stdout: '',
        stderr: 'Workspace not trusted. Run `claude` once and accept the trust prompt.',
        exitCode: 1
      }
    }
    switch (JSON.stringify(args)) {
      case '["agents","--json"]':
      case '["agents","--json","--all"]':
        return {
          stdout: await readFile(agentsFile, 'utf8'),
          stderr: '',
          exitCode: 0
        }
      case '["attach","--help"]':
        return { stdout: 'Usage: claude attach', stderr: '', exitCode: 0 }
      default:
        throw new Error(`Kein Testdatensatz für Claude Code: ${args.join(' ')}`)
    }
  },
  claudeTerminal([command, attachId]) {
    const id = command === undefined ? 'workspace-trust' : attachId
    if (!id || !/^[\w-]+$/.test(id) || (command !== undefined && command !== 'attach')) {
      throw new Error('Kein Testdatensatz für diesen Terminal-Befehl.')
    }
    const node = process.env['MINIMAP_E2E_NODE']
    if (!node) throw new Error('Die Node.js-Laufzeit für das Testterminal fehlt.')
    // `eingabe…` zeigt eine Eingabe wie claude. Den Aufruf schreibt der Test.
    if (id.startsWith('eingabe')) {
      const call: string[] = JSON.parse(readFileSync(join(fixtureRoot, `${id}.json`), 'utf8'))
      return {
        file: node,
        args: [resolve(import.meta.dirname, '../../tests/e2e/fake-claude-prompt.cjs'), ...call],
        env: process.env,
        outputFilter: (forward) => ({ receive: forward, release() {} })
      }
    }
    return {
      file: node,
      args: [
        resolve(import.meta.dirname, '../../tests/e2e/terminal-fixture.cjs'),
        join(fixtureRoot, `eingabe-${id}`),
        id
      ],
      env: process.env,
      outputFilter: (forward) => ({ receive: forward, release() {} })
    }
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
