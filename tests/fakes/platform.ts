import { readFileSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { isAbsolute, join, resolve } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { fakeAutopilotPrint, visibleFakeAgents } from './autopilot-questions'
import type { HostPlatform } from '../../src/main/ports/host-platform'

const root = process.env['MINIMAP_E2E_ROOT']
if (!root || !isAbsolute(root)) throw new Error('Minimap-E2E benötigt ein temporäres Testprofil.')
export const fixtureRoot = root
const isWindows = process.platform === 'win32'
/** Mit diesem ersten Auftrag gelingt `claude --bg`. Wie in tests/e2e/fake. */
const SLOW_START_PROMPT = 'langsamer Start'
const SLOW_START_SESSION = '00000000-0000-4000-8000-000000000009'
/** Wie in tests/e2e/fake: Ihr `claude --bg --resume` gelingt. */
const RESUMABLE_SESSION = '00000000-0000-4000-8000-000000000016'

/** Aufzeichnungen für `git`, die ein Fall ins Testprofil legt; ohne die Datei fehlt `git`. */
const GIT_ANSWERS = 'git-antworten.json'

/**
 * Eine Antwort von `git` auf genau diese Argumente (`*` passt auf ein beliebiges),
 * mit `cwd` nur in diesem Ordner. `addsWorktree` für `worktree add`
 * (worktree-management/04): legt den Ordner an und nennt den Worktree danach in
 * der Antwort auf `worktree list --porcelain`, wie Git es täte. `removesWorktree`
 * für `worktree remove` (worktree-management/11): löscht den Ordner und nimmt
 * den Eintrag aus der Liste.
 */
interface RecordedGit {
  args: string[]
  cwd?: string
  stdout: string
  exitCode?: number
  addsWorktree?: boolean
  removesWorktree?: boolean
}

const LIST_WORKTREES = JSON.stringify(['-c', 'core.longpaths=true', 'worktree', 'list', '--porcelain'])

const argsMatch = (recorded: readonly string[], args: readonly string[]): boolean =>
  recorded.length === args.length && recorded.every((arg, index) => arg === '*' || arg === args[index])

/** Eingecheckte Dateien, die ein neuer Worktree wie beim Auschecken mitbekommt (worktree-management/06). */
const CHECKED_IN = ['.minimap/worktree.json']

async function copyCheckedIn(repo: string, worktree: string): Promise<void> {
  for (const file of CHECKED_IN) {
    const text = await readFile(join(repo, file), 'utf8').catch(() => undefined)
    if (text === undefined) continue
    await mkdir(join(worktree, file, '..'), { recursive: true })
    await writeFile(join(worktree, file), text)
  }
}

/**
 * Was `git worktree add … -b <branch> -- <pfad> <basis>` angelegt hätte: Ordner
 * und Eintrag in der Liste, dazu die Dateien aus `CHECKED_IN`, die im Hauptordner liegen.
 */
async function addWorktree(args: readonly string[], answers: RecordedGit[], repo: string | undefined): Promise<void> {
  const branch = args[args.indexOf('-b') + 1]
  const path = args[args.indexOf('--') + 1]
  if (!branch || !path) return
  await mkdir(path, { recursive: true })
  if (repo) await copyCheckedIn(repo, path)
  const gitPath = isWindows ? path.replaceAll('\\', '/') : path
  const entry = `worktree ${gitPath}\nHEAD ${'e'.repeat(40)}\nbranch refs/heads/${branch}\nlocked\n\n`
  const next = answers.map((answer) =>
    JSON.stringify(answer.args) === LIST_WORKTREES
      ? { ...answer, stdout: `${answer.stdout}${answer.stdout.endsWith('\n\n') ? '' : '\n'}${entry}` }
      : answer
  )
  await writeFile(join(fixtureRoot, GIT_ANSWERS), JSON.stringify(next))
}

/** Git nennt Ordner unter Windows mit `/`, das System mit `\`; Groß- und Kleinschreibung zählt dort nicht. */
const sameFolder = (a: string, b: string | undefined): boolean => {
  const normal = (path: string) => (isWindows ? path.replaceAll('\\', '/').toLowerCase() : path)
  return b !== undefined && normal(a) === normal(b)
}

/** Was `git worktree remove -- <pfad>` entfernt hätte: Ordner und Eintrag in der Liste. */
async function removeWorktree(args: readonly string[], answers: RecordedGit[]): Promise<void> {
  const path = args[args.indexOf('--') + 1]
  if (!path) return
  await rm(path, { recursive: true, force: true })
  const next = answers.map((answer) =>
    JSON.stringify(answer.args) === LIST_WORKTREES
      ? {
          ...answer,
          stdout: answer.stdout
            .split('\n\n')
            .filter((block) => !sameFolder(block.split('\n')[0]?.slice('worktree '.length) ?? '', path))
            .join('\n\n')
        }
      : answer
  )
  await writeFile(join(fixtureRoot, GIT_ANSWERS), JSON.stringify(next))
}

// Die Print-Fixtures für Inbox arbeiten ausschließlich mit dem temporären Profil des E2E-Laufs.
const failedPrintSessions = new Set<string>()

function waitForPrintStop(signal: AbortSignal) {
  return pause(120_000, undefined, { signal }).then(
    () => ({ reason: 'timeout' as const }),
    () => ({ reason: 'canceled' as const })
  )
}

// Ersatz für die Plattform im E2E-Build: die Grenze zum externen Claude-Prozess.
export const platform: HostPlatform = {
  // Das echte System: Menü, Kürzel und Schrift richten sich danach.
  id: isWindows ? 'win32' : process.platform === 'linux' ? 'linux' : 'darwin',
  async findClaude() {
    // Liegt diese Datei im Testprofil, fehlt `claude` (Seite „claude fehlt“).
    const missing = await readFile(join(fixtureRoot, 'claude-fehlt'), 'utf8').then(
      () => true,
      () => false
    )
    // Wie die echte Suche unter Windows: ohne Meldung, die Seite zeigt dann keine.
    if (missing) return { stdout: '', stderr: '', exitCode: 1 }
    return { stdout: '/demo/bin/claude', stderr: '', exitCode: 0 }
  },
  async runClaude(args, options) {
    // Ohne `claude` scheitert jeder Aufruf wie beim echten Fehlen (app-rahmen/32).
    if (
      await readFile(join(fixtureRoot, 'claude-fehlt'), 'utf8').then(
        () => true,
        () => false
      )
    ) {
      throw new Error('spawn claude ENOENT')
    }
    // Ein gelungener Start: Die Session steht danach in `claude agents --json`.
    if (args[0] === '--bg' && args.includes(SLOW_START_PROMPT)) {
      await pause(1000)
      const file = join(fixtureRoot, 'agents.json')
      const agents: unknown[] = JSON.parse(await readFile(file, 'utf8'))
      const agent = {
        sessionId: SLOW_START_SESSION,
        id: 'langsam',
        kind: 'background',
        status: 'idle',
        cwd: options?.cwd,
        startedAt: Date.now()
      }
      await writeFile(file, JSON.stringify([...agents, agent]))
      return { stdout: 'backgrounded · langsam', stderr: '', exitCode: 0 }
    }
    // Diese Session lässt sich fortsetzen: „Fortsetzen“ im Hinweis nach dem Beenden (Feinschliff 16).
    if (args[0] === '--bg' && args[1] === '--resume' && args[2] === RESUMABLE_SESSION) {
      await pause(300)
      const file = join(fixtureRoot, 'agents.json')
      const agents: unknown[] = JSON.parse(await readFile(file, 'utf8'))
      const agent = {
        sessionId: RESUMABLE_SESSION,
        id: 'weiter16',
        kind: 'background',
        status: 'idle',
        cwd: options?.cwd,
        startedAt: Date.now()
      }
      await writeFile(file, JSON.stringify([...agents, agent]))
      return { stdout: 'backgrounded · weiter16', stderr: '', exitCode: 0 }
    }
    if (args[0] === '--bg') {
      await pause(2000)
      return {
        stdout: '',
        stderr: 'Workspace not trusted. Run `claude` once and accept the trust prompt.',
        exitCode: 1
      }
    }
    // Eine Session, deren Beenden scheitert (Feinschliff 16).
    if (args[0] === 'stop' && args[1]?.startsWith('stopfehler')) {
      await pause(300)
      return { stdout: '', stderr: 'Error: could not reach the session', exitCode: 1 }
    }
    if (args[0] === 'stop') {
      await pause(1500)
      const file = join(fixtureRoot, 'agents.json')
      const agents: { id: string }[] = JSON.parse(await readFile(file, 'utf8'))
      await writeFile(file, JSON.stringify(agents.filter(({ id }) => id !== args[1])))
      return { stdout: '', stderr: '', exitCode: 0 }
    }
    switch (JSON.stringify(args)) {
      case '["agents","--json"]':
      case '["agents","--json","--all"]':
        return {
          stdout: visibleFakeAgents(await readFile(join(fixtureRoot, 'agents.json'), 'utf8'), args.includes('--all')),
          stderr: '',
          exitCode: 0
        }
      case '["attach","--help"]':
        return { stdout: 'Usage: claude attach', stderr: '', exitCode: 0 }
      default:
        throw new Error(`Kein Testdatensatz für Claude Code: ${args.join(' ')}`)
    }
  },
  async printClaude(args, { stdin, signal }, stdout) {
    const background = await fakeAutopilotPrint(fixtureRoot, args, stdout)
    if (background) return background
    if (args.includes('auth')) {
      stdout(JSON.stringify({ loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty' }))
      return { exitCode: 0, stderr: '' }
    }
    const sessionId = args[args.indexOf(args.includes('--resume') ? '--resume' : '--session-id') + 1]
    if (!sessionId) return { reason: 'failed' }
    if (signal.aborted) return { reason: 'canceled' }
    const mode = /\bINBOX_(RETRY|WAIT|REPLY)\b/.exec(stdin)?.[1]
    if (mode === 'RETRY' && !failedPrintSessions.has(sessionId)) {
      failedPrintSessions.add(sessionId)
      return { exitCode: 1, stderr: 'ENOTFOUND' }
    }
    stdout(JSON.stringify({ type: 'system', subtype: 'init', session_id: sessionId }) + '\n')
    if (mode === 'WAIT') return waitForPrintStop(signal)
    const reply = mode !== undefined
    const delegate = stdin.includes('INBOX_DELEGATE') && args.includes('inbox-relay')
    const answer = delegate
      ? {
          kind: 'delegate',
          target: 'agent:e2e-inbox-review',
          body: [
            '## Ziel',
            'INBOX_REPLY',
            '## Entscheidungen',
            'Keine',
            '## Geänderte Artefakte',
            'Keine',
            '## Offene Fragen',
            'Keine',
            '## Nächster Schritt',
            'Antworten'
          ].join('\n')
        }
      : reply
        ? { kind: 'reply', body: 'Antwort der Ersatz-CLI' }
        : { kind: 'no_reply' }
    stdout(
      JSON.stringify({
        type: 'result',
        subtype: 'success',
        session_id: sessionId,
        is_error: false,
        structured_output: answer
      }) + '\n'
    )
    return { exitCode: 0, stderr: '' }
  },
  claudeTerminal([command, attachId]) {
    const node = process.env['MINIMAP_E2E_NODE']
    if (!node) throw new Error('Die Node.js-Laufzeit für das Testterminal fehlt.')
    // Start im Terminal: fragt wie Claude Code nach dem Vertrauen in den Ordner.
    if (command === '--bg') {
      return {
        file: node,
        args: [
          resolve(import.meta.dirname, '../../tests/e2e/fixtures/fake-claude-bg.cjs'),
          join(fixtureRoot, 'agents.json')
        ],
        env: process.env,
        startMarker: null
      }
    }
    if (command !== 'attach' || !attachId || !/^[\w-]+$/.test(attachId)) {
      throw new Error('Kein Testdatensatz für diesen Terminal-Befehl.')
    }
    // `eingabe…` zeigt eine Eingabe wie claude. Den Aufruf schreibt der Test.
    if (attachId.startsWith('eingabe')) {
      const call: string[] = JSON.parse(readFileSync(join(fixtureRoot, `${attachId}.json`), 'utf8'))
      return {
        file: node,
        args: [resolve(import.meta.dirname, '../../tests/e2e/fixtures/fake-claude-prompt.cjs'), ...call],
        env: process.env,
        startMarker: null
      }
    }
    return {
      file: node,
      args: [
        resolve(import.meta.dirname, '../../tests/e2e/fixtures/terminal-fixture.cjs'),
        join(fixtureRoot, `eingabe-${attachId}`),
        attachId
      ],
      env: process.env,
      startMarker: null
    }
  },
  async shellVariables() {
    return {}
  },
  readsLocalSettingsAtRepositoryRoot: !isWindows,
  claudeDir: () => join(fixtureRoot, 'claude'),
  managedSettingsDir: () => join(fixtureRoot, 'managed-settings'),
  desktopSessionsDirs: () => [join(fixtureRoot, 'desktop-sessions')],
  // Wie in adapters/platform/win32.ts und darwin.ts: Auch Bilder aus den Tests zeigen den echten Befehl.
  // Ohne git: Die Statusleiste zeigt im E2E nur den Branch (ADR 0017). Liegt `git-antworten.json`
  // im Testprofil, antwortet git mit diesen Aufzeichnungen (worktree-management/08), sonst fehlt es.
  async runGit(args, options) {
    const answers = await readFile(join(fixtureRoot, GIT_ANSWERS), 'utf8').then(
      (text): RecordedGit[] => JSON.parse(text),
      () => []
    )
    const recorded = answers.find(
      (answer) => argsMatch(answer.args, args) && (answer.cwd === undefined || sameFolder(answer.cwd, options.cwd))
    )
    if (recorded?.addsWorktree) await addWorktree(args, answers, options.cwd)
    if (recorded?.removesWorktree) await removeWorktree(args, answers)
    return recorded ? { stdout: recorded.stdout, stderr: '', exitCode: recorded.exitCode ?? 0 } : { reason: 'missing' }
  },
  claudeInstallCommand: isWindows
    ? 'irm https://claude.ai/install.ps1 | iex'
    : 'curl -fsSL https://claude.ai/install.sh | bash',
  // „Neues Terminal“ (terminal/42): eine kleine Shell aus Node statt pwsh oder zsh.
  shellTerminal() {
    const node = process.env['MINIMAP_E2E_NODE']
    if (!node) throw new Error('Die Node.js-Laufzeit für das Testterminal fehlt.')
    return {
      file: node,
      args: [resolve(import.meta.dirname, '../../tests/e2e/fixtures/fake-shell.cjs')],
      env: { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor', CLAUDECODE: undefined },
      name: 'fake-shell'
    }
  }
}
