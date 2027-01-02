import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { devNull } from 'node:os'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { fakeAutopilotPrint, visibleFakeAgents } from './autopilot-questions'
import { fakeAccountBackground } from './account-background'
import { fakeClaudeLogin } from './claude-login'
import { startMcpAgent, stopMcpAgent } from './mcp-agent'
import { absolutePath } from '../../src/shared/brands'
import { parsedJson } from '../../src/shared/workflow/repo-config'
import { studioDecision } from './studio-idea'
import type { AgentCliResult } from '../../src/main/ports/agent-cli'
import type { ShellResult } from '../../src/main/ports/claude-cli'
import { gitEnvironment } from '../../src/main/adapters/platform/git-launch'
import { gitThread } from '../../src/main/adapters/platform/git-thread'
import type { HostPlatform } from '../../src/main/ports/host-platform'

const root = process.env['MINIMAP_E2E_ROOT']
if (!root || !isAbsolute(root)) throw new Error('Minimap-E2E benötigt ein temporäres Testprofil.')
export const fixtureRoot = root
export const terminalFixture = resolve(import.meta.dirname, '../../tests/e2e/fixtures/terminal-fixture.cjs')
const isWindows = process.platform === 'win32'
/** An- und Abmelden je Ordner (mehrere-konten/07). */
const claudeLogin = fakeClaudeLogin(join(fixtureRoot, 'claude'))
/** Mit diesem ersten Auftrag gelingt `claude --bg` (tests/e2e/jobs/03-mit-einer-session-arbeiten). */
const SLOW_START_PROMPT = 'langsamer Start'
/**
 * Enthält der Auftrag diesen Text, gelingt `claude --bg` sofort: der Start ohne
 * Klick (always-on-agents/03), dessen Auftrag aus einer Vorlage und dem Absatz
 * für den Agenten besteht. Wie in der Journey des Autopiloten.
 */
const AUTOPILOT_PROMPT = 'Autopilot-Ersatz'
/** Ihr `claude --bg --resume` gelingt. */
const RESUMABLE_SESSION = '00000000-0000-4000-8000-000000000016'

/** Aufzeichnungen für Git. Ohne Datei ist Git installiert, aber kein Repository eingerichtet. */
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
  linkedCheckout?: boolean
  removesWorktree?: boolean
}

const LIST_WORKTREES = JSON.stringify(['-c', 'core.longpaths=true', 'worktree', 'list', '--porcelain'])

const argsMatch = (recorded: readonly string[], args: readonly string[]): boolean =>
  recorded.length === args.length && recorded.every((arg, index) => arg === '*' || arg === args[index])

/** Eingecheckte Dateien, die ein neuer Worktree wie beim Auschecken mitbekommt (worktree-management/06). */
const CHECKED_IN = ['.minimap/worktree.json']

/**
 * Das Repository einer neuen Sandbox (ADR 0048), nur im Ordner, in dem sie entsteht: `init` legt `.git` mit dem Branch
 * `main` an, `add` und `commit` gelingen, `rev-parse` nennt einen Hash.
 */
async function sandboxAnswer(args: readonly string[], cwd: string | undefined): Promise<RecordedGit | undefined> {
  if (!cwd || !basename(dirname(cwd)).startsWith('.anlegen-')) return undefined
  if (args.includes('init')) {
    await mkdir(join(cwd, '.git'))
    await writeFile(join(cwd, '.git', 'HEAD'), 'ref: refs/heads/main\n')
  }
  return { args: [...args], stdout: args.includes('rev-parse') ? `${'5'.repeat(40)}\n` : '' }
}

/** Ob Git nach neuen Dateien gefragt ist und ein Fall eine hineingelegt hat. */
const isNewFileListed = (args: readonly string[], cwd: string): boolean =>
  args.includes('--others') && !args.includes('--ignored') && existsSync(join(cwd, 'notiz.md'))

/** Was Git zum eigenen Repository einer fertigen Sandbox ausgibt. */
function sandboxOutput(args: readonly string[], cwd: string): string {
  if (args.includes('rev-list')) return '0\n'
  if (isNewFileListed(args, cwd)) return 'notiz.md\0'
  return args.includes('worktree') ? `worktree ${cwd}\0\0` : ''
}

/**
 * Der Stand einer fertigen Sandbox: Neu ist nur, was ein Fall als `notiz.md` hineinlegt. Auch die Inbox fragt dort nach
 * den Worktrees; ohne Antwort gälte der Ordner für immer als gesperrt.
 */
function sandboxState(args: readonly string[], cwd: string | undefined): RecordedGit | undefined {
  if (!cwd || basename(dirname(cwd)) !== 'Sandboxes') return undefined
  if (JSON.stringify(args) === LIST_WORKTREES)
    return { args: [...args], stdout: `worktree ${cwd}\nHEAD ${'5'.repeat(40)}\nbranch refs/heads/main\n\n` }
  if (!args.includes('--git-dir=.git')) return undefined
  return { args: [...args], stdout: sandboxOutput(args, cwd) }
}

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
  if (repo && answers.some((item) => item.linkedCheckout && argsMatch(item.args, args))) {
    await writeFile(join(path, '.git'), 'gitdir: ' + join(repo, '.git') + '\n')
    answers.push({ args: ['symbolic-ref', '--quiet', '--short', 'HEAD'], cwd: path, stdout: branch + '\n' })
  }
  const gitPath = isWindows ? path.replaceAll('\\', '/') : path
  const entry = `worktree ${gitPath}\nHEAD ${'e'.repeat(40)}\nbranch refs/heads/${branch}\nlocked\n\n`
  const next = answers.map((answer) =>
    JSON.stringify(answer.args) === LIST_WORKTREES
      ? { ...answer, stdout: `${answer.stdout}${answer.stdout.endsWith('\n\n') ? '' : '\n'}${entry}` }
      : answer
  )
  await writeFile(join(fixtureRoot, GIT_ANSWERS), JSON.stringify(next))
}

/** Git nennt Ordner unter Windows mit `/`, das System mit ``; Groß- und Kleinschreibung zählt dort nicht. */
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

const agentsFile = join(fixtureRoot, 'agents.json')
/** Sessions in der Liste ihres Kontos (mehrere-konten/08). */
const accountBackground = fakeAccountBackground(agentsFile)

/**
 * Der Text von agents.json, ganz gelesen. Die Ersatz-CLI, das Terminal (`fake-claude-bg.cjs`) und die Tests schreiben
 * die Datei ohne Umbenennen; ein Lesen mittendrin sähe sie leer oder halb, und die App meldete beim Abfragen
 * „Unexpected end of JSON input“. Darum liest die Ersatz-CLI nach, bis die Datei wieder JSON ist.
 */
async function agentsText(): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    const text = await readFile(agentsFile, 'utf8')
    if (parsedJson(text) !== undefined || attempt === 50) return text
    await pause(10)
  }
}

type RunOptions = Parameters<HostPlatform['runClaude']>[1]
const startBackground = async (args: readonly string[], { cwd, env }: NonNullable<RunOptions> = {}) =>
  (await accountBackground.start(args, cwd, env)) ?? startFakeBackground(args.slice(1), cwd)
/** Die Sessions in agents.json gehören dem ersten Konto; ein weiteres hat seine eigene Liste (mehrere-konten/06). */
const listAgents = async (args: readonly string[], options: RunOptions) =>
  (await accountBackground.list(options?.env)) ?? queryFakeClaude(args)

const claudeMissing = () =>
  readFile(join(fixtureRoot, 'claude-fehlt'), 'utf8').then(
    () => true,
    () => false
  )

async function appendBackground(
  sessionId: string,
  id: string,
  cwd: string | undefined,
  delay: number,
  name?: string
): Promise<ShellResult> {
  await pause(delay)
  const agents: unknown[] = JSON.parse(await agentsText())
  const agent = { sessionId, id, ...(name && { name }), kind: 'background', status: 'idle', cwd, startedAt: Date.now() }
  await writeFile(agentsFile, JSON.stringify([...agents, agent]))
  return { stdout: 'backgrounded · ' + id, stderr: '', exitCode: 0 }
}

async function startFakeBackground(args: readonly string[], cwd?: string): Promise<ShellResult> {
  // Gelungene Starts erscheinen anschließend in `claude agents --json`.
  // Der Start ohne Klick (always-on-agents/03) gelingt sofort, mit dem Namen aus `--name=`.
  if (args.some((arg) => arg.includes(AUTOPILOT_PROMPT))) {
    const name = args.find((arg) => arg.startsWith('--name='))?.slice('--name='.length)
    return appendBackground(randomUUID(), 'auto30', cwd, 0, name)
  }
  if (args.includes(SLOW_START_PROMPT)) return appendBackground(randomUUID(), 'langsam', cwd, 1000)
  // Ein Agent, der die Werkzeuge aus `--mcp-config` aufruft (tests/fakes/mcp-agent.ts).
  const agent = await startMcpAgent(fixtureRoot, args, cwd)
  if (agent) return appendBackground(agent.sessionId, agent.id, cwd, 0)
  if (args[0] === '--resume' && args[1] === RESUMABLE_SESSION)
    return appendBackground(RESUMABLE_SESSION, 'weiter16', cwd, 300)

  // Der Aufruf über Pipes geht mit, damit ein Test ihn lesen kann (`pipe-start-args.json`, cli-aufrufe/31, Q44).
  await writeFile(join(fixtureRoot, 'pipe-start-args.json'), JSON.stringify(['--bg', ...args]))
  await pause(2000)
  return {
    stdout: '',
    stderr: 'Workspace not trusted. Run `claude` once and accept the trust prompt.',
    exitCode: 1
  }
}

async function stopFakeBackground(attachId: string | undefined): Promise<ShellResult> {
  if (attachId?.startsWith('stopfehler')) {
    await pause(300)
    return { stdout: '', stderr: 'Error: could not reach the session', exitCode: 1 }
  }
  stopMcpAgent(attachId)
  await pause(1500)
  const agents: { id: string }[] = JSON.parse(await agentsText())
  await writeFile(agentsFile, JSON.stringify(agents.filter(({ id }) => id !== attachId)))
  return { stdout: '', stderr: '', exitCode: 0 }
}

async function queryFakeClaude(args: readonly string[]): Promise<ShellResult> {
  switch (JSON.stringify(args)) {
    case '["agents","--json"]':
    case '["agents","--json","--all"]':
      return {
        stdout: visibleFakeAgents(await agentsText(), args.includes('--all')),
        stderr: '',
        exitCode: 0
      }
    case '["attach","--help"]':
      return { stdout: 'Usage: claude attach', stderr: '', exitCode: 0 }
    default:
      throw new Error('Kein Testdatensatz für Claude Code: ' + args.join(' '))
  }
}

/** Die Namen der MCP-Server, die der Aufruf in `--mcp-config` mitbekam, je Wert als JSON; Pfade zählen nicht. */
function mcpServersOf(args: readonly string[]): string[] {
  const start = args.indexOf('--mcp-config') + 1
  if (!start) return []
  const end = args.findIndex((arg, index) => index >= start && arg.startsWith('--'))
  return args
    .slice(start, end < 0 ? undefined : end)
    .flatMap((text) => Object.keys((parsedJson(text) as { mcpServers?: object } | undefined)?.mcpServers ?? {}))
}

function inboxDecision(args: readonly string[], stdin: string, reply: boolean) {
  // Nennt, welche Server der Turn mitbekam (agents-actors-and-personas/71, REL-3).
  if (stdin.includes('INBOX_MCP'))
    return { kind: 'reply', body: `Antwort der Ersatz-CLI mit MCP: ${mcpServersOf(args).join(', ') || 'keine'}` }
  if (stdin.includes('INBOX_DELEGATE') && args.includes('inbox-relay')) {
    return {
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
  }
  return reply ? { kind: 'reply', body: 'Antwort der Ersatz-CLI' } : { kind: 'no_reply' }
}

function printFailure(stdin: string, mode: string | undefined, sessionId: string): AgentCliResult | undefined {
  // Scheitert endgültig, bis ein neuer Auftrag INBOX_REPLY verlangt.
  if (stdin.includes('INBOX_FAIL') && mode !== 'REPLY') return { exitCode: 1, stderr: 'Gescheitert' }
  if (mode !== 'RETRY' || failedPrintSessions.has(sessionId)) return
  failedPrintSessions.add(sessionId)
  return { exitCode: 1, stderr: 'ENOTFOUND' }
}

async function printTurn(
  args: readonly string[],
  stdin: string,
  signal: AbortSignal,
  stdout: (text: string) => void
): Promise<AgentCliResult> {
  const sessionId = args[args.indexOf(args.includes('--resume') ? '--resume' : '--session-id') + 1]
  if (!sessionId) return { reason: 'failed' }
  if (signal.aborted) return { reason: 'canceled' }
  const mode = /\bINBOX_(RETRY|WAIT|REPLY)\b/.exec(stdin)?.[1]
  const failure = printFailure(stdin, mode, sessionId)
  if (failure) return failure
  stdout(JSON.stringify({ type: 'system', subtype: 'init', session_id: sessionId }) + '\n')
  if (mode === 'WAIT') return waitForPrintStop(signal)
  stdout(
    JSON.stringify({
      type: 'result',
      subtype: 'success',
      session_id: sessionId,
      is_error: false,
      structured_output: studioDecision(stdin) ?? inboxDecision(args, stdin, mode !== undefined)
    }) + '\n'
  )
  return { exitCode: 0, stderr: '' }
}

function recordedAnswer(
  answers: RecordedGit[],
  args: readonly string[],
  options: Parameters<HostPlatform['runGit']>[1]
): RecordedGit | undefined {
  const recorded = answers.find(
    (item) => argsMatch(item.args, args) && (item.cwd === undefined || sameFolder(item.cwd, options.cwd))
  )
  if (args.length === 1 && args[0] === '--version') {
    options.inspect?.('git-test')
    return recorded ?? { args: ['--version'], stdout: 'git version 2.48.1\n' }
  }
  return recorded
}

/** Antwortet aus `git-antworten.json` im Testprofil; ohne Aufzeichnung scheitert der Befehl wie außerhalb eines Repositorys. */
const recordedGit: HostPlatform['runGit'] = async (args, options) => {
  const answers = await readFile(join(fixtureRoot, GIT_ANSWERS), 'utf8').then(
    (text): RecordedGit[] => JSON.parse(text),
    () => []
  )
  const recorded =
    sandboxState(args, options.cwd) ??
    (await sandboxAnswer(args, options.cwd)) ??
    recordedAnswer(answers, args, options)
  if (recorded?.addsWorktree) await addWorktree(args, answers, options.cwd)
  if (recorded?.removesWorktree) await removeWorktree(args, answers)
  return recorded
    ? { stdout: recorded.stdout, stderr: '', exitCode: recorded.exitCode ?? 0 }
    : { stdout: '', stderr: '', exitCode: 128 }
}

const startGit = gitThread()

/** Das echte Git, wie die App es unter macOS und Linux startet: in einem eigenen Thread, aber ohne Einstellungen des Nutzers. */
const realGit: HostPlatform['runGit'] = (args, { cwd, timeoutMs, signal, inspect }) => {
  inspect?.('git-test')
  const env = { ...gitEnvironment(process.env), GIT_CONFIG_GLOBAL: devNull, GIT_CONFIG_NOSYSTEM: '1' }
  return startGit('git', args, { cwd, env, timeoutMs, signal })
}

// Ersatz für die Plattform im E2E-Build: die Grenze zum externen Claude-Prozess.
export const platform: HostPlatform = {
  // Das echte System: Menü, Kürzel und Schrift richten sich danach.
  id: isWindows ? 'win32' : process.platform === 'linux' ? 'linux' : 'darwin',
  async locateClaude() {
    // Liegt diese Datei im Testprofil, fehlt `claude` (Seite „claude fehlt“).
    return (await claudeMissing()) ? undefined : { file: '/demo/bin/claude' }
  },
  claudeMissing,
  async runClaude(args, options) {
    // Ohne `claude` scheitert jeder Aufruf wie beim echten Fehlen (app-rahmen/32).
    if (await claudeMissing()) throw new Error('spawn claude ENOENT')
    if (args[0] === '--bg') return startBackground(args, options)
    if (args[0] === 'stop') return stopFakeBackground(args[1])
    if (args[0] === 'agents') return listAgents(args, options)
    return claudeLogin.help(args) ?? queryFakeClaude(args)
  },
  async printClaude(args, { stdin, signal, env }, stdout) {
    const background = await fakeAutopilotPrint(fixtureRoot, args, stdout)
    if (background) return background
    if (args.includes('auth')) {
      return claudeLogin.print(env, stdout)
    }
    return printTurn(args, stdin, signal, stdout)
  },
  claudeTerminal(call) {
    const [command, attachId] = call
    const node = process.env['MINIMAP_E2E_NODE']
    if (!node) throw new Error('Die Node.js-Laufzeit für das Testterminal fehlt.')
    const login = claudeLogin.terminal(call, node)
    if (login) return login
    // Start im Terminal: fragt wie Claude Code nach dem Vertrauen in den Ordner; der Aufruf geht mit, damit ein Test
    // ihn lesen kann (`start-args.json` neben agents.json, cli-aufrufe/31).
    if (command === '--bg') {
      return {
        file: node,
        args: [
          resolve(import.meta.dirname, '../../tests/e2e/fixtures/fake-claude-bg.cjs'),
          join(fixtureRoot, 'agents.json'),
          ...call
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
      args: [terminalFixture, join(fixtureRoot, `eingabe-${attachId}`), attachId],
      env: process.env,
      startMarker: null
    }
  },
  async shellVariables() {
    return {}
  },
  agentEnvironment: async () => ({ ...process.env }),
  readsLocalSettingsAtRepositoryRoot: !isWindows,
  claudeDir: () => join(fixtureRoot, 'claude'),
  managedSettingsDir: () => join(fixtureRoot, 'managed-settings'),
  desktopSessionsDirs: () => [join(fixtureRoot, 'desktop-sessions')],
  // Nicht das Testprofil: Die App nimmt darum den Sandbox-Ordner darin, nie einen des Rechners (ADR 0048).
  defaultProfileDirs: () => ({
    userData: absolutePath(join(fixtureRoot, 'standardprofil')),
    sandboxes: absolutePath(join(fixtureRoot, 'standardprofil', 'Sandboxes'))
  }),
  // Wie in adapters/platform/win32.ts und darwin.ts: Auch Bilder aus den Tests zeigen den echten Befehl.
  // Git ist installiert. Den Repository-Stand steuert git-antworten.json im Testprofil.
  // Mit MINIMAP_E2E_GIT=1 (Leistungsmessung, remote-control/363) antwortet das echte Git, ohne Einstellungen des Nutzers.
  async runGit(args, options) {
    return process.env['MINIMAP_E2E_GIT'] === '1' ? realGit(args, options) : recordedGit(args, options)
  },
  // Die Momentaufnahme fürs Team (kosten/09) heißt im E2E immer gleich.
  machineName: () => 'E2E-Rechner.local',
  claudeInstallCommand: isWindows
    ? 'irm https://claude.ai/install.ps1 | iex'
    : 'curl -fsSL https://claude.ai/install.sh | bash',
  // Fetch, Pull und Push im Terminal (git-integration/04): Im E2E fehlt git dafür.
  gitTerminal: async () => undefined,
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
