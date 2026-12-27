/**
 * Messung für terminal/52: Was lebt nach dem harten Beenden eines Terminals, das
 * über die Login-Shell startet, noch? Echte Shell in echtem node-pty, die
 * Startzeile aus `claudeTerminal`, `claude` ein Ersatz-Programm. Die Fälle stehen
 * in `fixtures/platform/process-tree.json`. Nicht Teil von `npm run check`,
 * sondern von `npm run test:pty`.
 */
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { skipAllIf } from '@tests/support/skip'
import { absolutePath } from '@src/shared/brands'
import table from '@fixtures/platform/process-tree.json'
import { unixPty } from '@src/main/adapters/node-pty/unix'
import { createUnixPlatform } from '@src/main/adapters/platform/unix'
import type { PtyExit } from '@src/main/ports/pty'

interface TreeCase {
  name: string
  shell: string
  claude: 'program' | 'alias' | 'function'
  hangup: 'default' | 'ignored'
  exitTrap?: boolean
  expected: { replacesShell: boolean; remains: string[] }
}

const WAIT_MS = 10_000
/** Länger als die Sekunde bis zum SIGKILL an die Sitzung (terminal/54). */
const SETTLE_MS = 1_500
const SYSTEM_PATH = '/usr/bin:/bin'
const log = { error: () => {}, warn: () => {}, info: () => {}, debug: () => {} }

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

async function until(condition: () => boolean, what: string): Promise<void> {
  const deadline = Date.now() + WAIT_MS
  while (!condition()) {
    if (Date.now() > deadline) throw new Error(`Zeitüberschreitung: ${what}`)
    await sleep(10)
  }
}

/** Der Pfad der Shell im PATH des Tests, sonst `undefined`. */
function findShell(name: string): string | undefined {
  const dirs = (process.env['PATH'] ?? SYSTEM_PATH).split(delimiter)
  return dirs.map((dir) => join(dir, name)).find((file) => existsSync(file))
}

/** Lebt der Prozess noch? Ein Zombie zählt als beendet (unter Linux aus /proc gelesen). */
function alive(pid: number): boolean {
  try {
    process.kill(pid, 0)
  } catch {
    return false
  }
  const stat = `/proc/${pid}/stat`
  if (!existsSync(stat)) return true
  const state = readFileSync(stat, 'utf8').split(') ')[1]?.[0]
  return state !== 'Z'
}

/** Das Ersatz-Programm: startet ein Kind, schreibt die PIDs, gibt die Argumente aus und wartet. */
const FAKE_CLAUDE = [
  '#!/bin/sh',
  `[ "$MINIMAP_HANGUP" = ignored ] && trap '' HUP`,
  'sleep 300 &',
  `printf 'claude=%s child=%s parent=%s\\n' "$$" "$!" "$PPID" > "$MINIMAP_PIDS"`,
  `for a; do printf '[%s]' "$a"; done`,
  'printf bereit',
  'wait'
].join('\n')

/** Die Startdatei, die die Login-Shell mit -l -i liest. */
const STARTUP_FILE: Record<string, string> = { bash: '.bash_profile', zsh: '.zshrc' }

/** Wie `claude` in der Startdatei steht. Das Programm selbst liegt dann nicht im PATH. */
function startupScript({ claude, exitTrap }: TreeCase, file: string): string {
  const quoted = `'${file}'`
  const trap = exitTrap ? "trap 'true' EXIT\n" : ''
  if (claude === 'alias') return `${trap}alias claude="${quoted}"\n`
  if (claude === 'function') return `${trap}claude() { ${quoted} "$@"; }\n`
  return trap
}

const pidsOf = (text: string): Record<string, number> =>
  Object.fromEntries(
    text
      .trim()
      .split(' ')
      .map((pair) => pair.split('=') as [string, string])
      .map(([k, v]) => [k, Number(v)])
  )

async function measure(test: TreeCase, shellPath: string): Promise<void> {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'minimap tree ')))
  const home = join(root, 'home')
  const binDir = join(root, 'bin dir')
  mkdirSync(home)
  mkdirSync(binDir)
  const fake = join(binDir, 'claude')
  writeFileSync(fake, FAKE_CLAUDE)
  chmodSync(fake, 0o755)
  // Immer schreiben: zsh ohne Startdatei fragt sonst nach einer neuen.
  writeFileSync(join(home, STARTUP_FILE[test.shell] ?? '.profile'), startupScript(test, fake))
  const pidsFile = join(root, 'pids')
  const platform = createUnixPlatform({
    id: 'linux',
    shell: shellPath,
    resolveScript: '',
    fallbackLocale: 'C.UTF-8',
    managedSettingsDir: '',
    desktopSessionsDirs: () => [],
    defaultProfileDirs: () => ({ userData: absolutePath('/daten'), sandboxes: absolutePath('/daten/sandboxes') })
  })
  // Noch nicht aufgelöst: Die Startzeile geht über die Login-Shell.
  const { file, args } = platform.claudeTerminal(table.args)
  const env: Record<string, string> = {
    PATH: test.claude === 'program' ? `${binDir}:${SYSTEM_PATH}` : SYSTEM_PATH,
    HOME: home,
    ZDOTDIR: home,
    LANG: 'C.UTF-8',
    MINIMAP_PIDS: pidsFile,
    MINIMAP_HANGUP: test.hangup
  }
  let pids: Record<string, number> = {}
  try {
    const pty = unixPty(log).spawn({ file, args: [...args], cwd: root, env, cols: 80, rows: 24, tree: 'descendants' })
    let output = ''
    const exits: PtyExit[] = []
    pty.onData((text) => (output += text))
    pty.onExit((exit) => exits.push(exit))
    await until(() => output.includes('bereit'), 'claude meldet sich')
    pids = pidsOf(readFileSync(pidsFile, 'utf8'))
    // Argumente mit Leerzeichen und Shell-Zeichen kommen unverändert an.
    expect(output).toContain(table.args.map((arg) => `[${arg}]`).join(''))

    pty.kill('force')
    await until(() => exits.length > 0, 'Ende')
    await sleep(SETTLE_MS)

    const remains = ['claude', 'child'].filter((role) => pids[role] !== undefined && alive(pids[role]!))
    expect({ replacesShell: pids['parent'] === process.pid, remains }).toEqual(test.expected)
  } finally {
    for (const role of ['claude', 'child']) {
      const pid = pids[role]
      if (pid && alive(pid)) process.kill(pid, 'SIGKILL')
    }
    rmSync(root, { recursive: true, force: true })
  }
}

describe('Prozessbaum nach force über die Login-Shell', () => {
  skipAllIf(process.platform === 'win32', 'nur unter Unix: Login-Shell und Prozessgruppen')
  for (const test of table.cases as TreeCase[]) {
    const shellPath = findShell(test.shell)
    it(
      test.name,
      ({ skip }) => {
        skip(!shellPath, `${test.shell} fehlt auf diesem Rechner`)
        return measure(test, shellPath!)
      },
      20_000
    )
  }
})
