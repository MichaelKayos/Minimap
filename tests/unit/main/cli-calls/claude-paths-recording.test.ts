/**
 * Aufzeichnung der übrigen Aufrufe von Claude (cli-aufrufe/03): je Weg und Fall, was an der Plattform ankommt
 * (`printClaude`, `runClaude`, `claudeTerminal`): Argumente, zusätzliche Umgebung, stdin und Ordner, aufgezeichnet vor
 * der Migration auf den Startdienst unter `fixtures/cli-aufrufe/<weg>/<fall>.json` und seither über ihn verglichen.
 * Den Wortlaut von Prompt und Ausgabeschema prüft das Prompt-Modul; hier stehen sie als `<prompt>` und `<schema>`.
 * Neu geschrieben wird nur mit `UPDATE_GOLDEN=1`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import * as v from 'valibot'
import { expect, it } from 'vitest'
import type { AttachId, ClaudeProcess, StartInput } from '@src/main/ports/claude-cli'
import type { TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { EXTENSION_ALLOWED_TOOLS } from '@src/shared/extension-tools/tools'
import { STUDIO_ALLOWED_TOOLS } from '@src/shared/studio/studio-tool'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'
import { sid } from '@tests/fakes/session-id'
import { claudeCase, inAccount, type Recorded } from './claude-paths-cases'

const ROOT = join(import.meta.dirname, '../../../../fixtures/cli-aufrufe')
const sessionId = sid('b0cd45e0-0e91-4775-ac6e-a02cfaec1cb4')
const auth = { loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty' }
const account = {
  ...auth,
  subscriptionType: 'max',
  email: 'nutzer@example.invalid',
  orgId: 'org'
}
const help = [
  'Usage: claude [options]',
  '--safe-mode --setting-sources --restricted --print --verbose --input-format --output-format stream-json',
  '--include-partial-messages --tools --no-session-persistence --disallowedTools --disable-slash-commands',
  '--permission-prompt-tool --permission-mode <mode> (choices: "default", "acceptEdits", "bypassPermissions")',
  '--allow-dangerously-skip-permissions --strict-mcp-config --mcp-config --no-chrome --settings --model',
  '--effort --resume --session-id'
].join('\n')

/** Was die CLI je Aufruf ausgibt, damit jeder Weg bis zu seinem Ende läuft. */
function answer(args: readonly string[]): string {
  if (args.includes('auth')) return JSON.stringify(account)
  if (args.includes('--version')) return '2.1.350 (Claude Code)'
  if (args.includes('--help')) return help
  if (args[0] === 'agents') return '[]'
  if (args[0] === '--bg') return 'backgrounded · 0b2bcfa8'
  return ''
}

const normalCwd = (cwd: string | undefined) => (cwd === tmpdir() ? '<tmp>' : cwd)
/** Prompt und Ausgabeschema sind undurchsichtig; die Steueranfrage des Kontingents ist Protokoll und bleibt. */
const normalStdin = (stdin: string) => (stdin === '' || stdin.includes('"control_request"') ? stdin : '<prompt>')
const normalArgs = (args: readonly string[]) =>
  args.map((arg, index) => (args[index - 1] === '--json-schema' ? '<schema>' : arg))

/** Die Plattform als Ersatz: hält jeden Start fest, statt einen Prozess zu starten. */
function recordingPlatform(calls: Recorded[]): Required<ClaudeProcess> {
  return {
    async printClaude(args, options, stdout) {
      const env = { ...options.env, ...(options.inboxTurn && { MINIMAP_INBOX_TURN: options.inboxTurn }) }
      calls.push({
        launcher: 'print',
        args: normalArgs(args),
        env,
        stdin: normalStdin(options.stdin),
        cwd: normalCwd(options.cwd) ?? null
      })
      stdout(answer(args))
      return { exitCode: 0, stderr: '' }
    },
    async runClaude(args, options) {
      calls.push({ launcher: 'run', args: [...args], env: { ...options?.env }, cwd: options?.cwd ?? null })
      return { stdout: answer(args), stderr: '', exitCode: 0 }
    },
    claudeTerminal(args) {
      calls.push({ launcher: 'terminal', args: [...args] })
      return { file: 'claude', args: [...args], env: {}, startMarker: null }
    }
  }
}

function expectRecorded(name: string, value: unknown) {
  const file = join(ROOT, name + '.json')
  const bytes = JSON.stringify(value, null, 2) + '\n'
  if (process.env['UPDATE_GOLDEN'] === '1') {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, bytes)
  }
  expect(bytes, 'Aufzeichnung ' + name).toBe(readFileSync(file, 'utf8'))
}

const turn: TurnInput = {
  cwd: absolutePath('/projekt'),
  agentId: 'reviewer',
  threadId: 'chat',
  deliveryId: 'delivery',
  runId: 'run',
  session: { kind: 'new', id: sessionId },
  prompt: 'Text',
  capabilityProfile: 'read-only',
  deadline: Number.MAX_SAFE_INTEGER
}
const handle = 'a'.repeat(64)
const worktree = { MINIMAP_WORKTREE: 'wt', MINIMAP_WORKTREE_BRANCH: 'feature/x', MINIMAP_WORKTREE_BASE: 'main' }
const start: StartInput = {
  folder: '/projekt',
  model: 'opus',
  effort: 'high',
  profile: 'read-only',
  name: 'Entwurf',
  prompt: 'Text'
}

/** Fall → Weg und was der Fall auslöst; `claudeCase` baut die Adapter so, wie sie heute entstehen. */
const studioTools = { server: 'studio' as const, config: '/d/studio.json', allowedTools: [...STUDIO_ALLOWED_TOOLS] }
const extensionTools = {
  server: 'extensions' as const,
  config: '/d/ext.json',
  allowedTools: [...EXTENSION_ALLOWED_TOOLS]
}
const cases: Record<string, { path: string; run: (platform: Required<ClaudeProcess>) => Promise<unknown> }> = {
  'turn/lesen': { path: 'claude-turn', run: (p) => claudeCase.turn(p, turn) },
  'turn/bearbeiten-fortsetzen': {
    path: 'claude-turn',
    run: (p) =>
      claudeCase.turn(p, {
        ...turn,
        capabilityProfile: 'workspace',
        model: 'sonnet',
        effort: 'low',
        session: { kind: 'resume', id: sessionId }
      })
  },
  'turn/voll': { path: 'claude-turn', run: (p) => claudeCase.turn(p, { ...turn, capabilityProfile: 'full' }) },
  'turn/studio': {
    path: 'claude-turn',
    run: (p) => claudeCase.turn(p, { ...turn, studioMcpConfig: absolutePath('/d/studio-tool/mcp.json') })
  },
  'turn/inbox': { path: 'claude-turn', run: (p) => claudeCase.turn(p, { ...turn, managedMcp: { handle } }) },
  'turn/inbox-studio': {
    path: 'claude-turn',
    run: (p) =>
      claudeCase.turn(p, {
        ...turn,
        capabilityProfile: 'workspace',
        managedMcp: { handle },
        studioMcpConfig: absolutePath('/d/studio-tool/mcp.json')
      })
  },
  'background-answer/fortsetzen': {
    path: 'claude-background-answer',
    run: (p) =>
      claudeCase.backgroundTurns(p).resume(sessionId, '0b2bcfa8' as AttachId, '/projekt', 'Antwort', async () => true)
  },
  'background-answer/anhalten': {
    path: 'claude-background-answer',
    run: (p) => claudeCase.backgroundTurns(p).stop('0b2bcfa8' as AttachId, '/projekt')
  },
  'background/start': {
    path: 'claude-background',
    run: (p) => claudeCase.cli(p).startInBackground({ folder: '' }, '/projekt')
  },
  'background/start-werte': {
    path: 'claude-background',
    run: (p) => claudeCase.cli(p).startInBackground(start, '/projekt', worktree)
  },
  'background/start-ein-wort': {
    path: 'claude-background',
    run: (p) => claudeCase.cli(p).startInBackground({ folder: '', prompt: '-mcp', name: '-n' }, '/projekt')
  },
  'background/start-studio': {
    path: 'claude-background',
    run: (p) =>
      claudeCase
        .cli(p)
        .startInBackground(
          { folder: '', toolConfigs: [studioTools], workContextConfig: '/d/wc.json', sessionServerConfig: '/d/i.json' },
          '/projekt'
        )
  },
  'background/start-erweiterung': {
    path: 'claude-background',
    run: (p) => claudeCase.cli(p).startInBackground({ folder: '', toolConfigs: [extensionTools] }, '/projekt')
  },
  // Mehrere Werkzeugsätze: alle Konfigurationen hinter einem `--mcp-config`, alle Werkzeuge in `--allowedTools`.
  'background/start-werkzeugsaetze': {
    path: 'claude-background',
    run: (p) =>
      claudeCase.cli(p).startInBackground({ folder: '', toolConfigs: [studioTools, extensionTools] }, '/projekt')
  },
  // Ohne Werkzeugsatz kommt der Server `minimap` als Datei dazu, ohne `--strict-mcp-config` (agenten-zugriff/27).
  'background/start-server': {
    path: 'claude-background',
    run: (p) => claudeCase.cli(p).startInBackground({ folder: '', sessionServerConfig: '/d/i.json' }, '/projekt')
  },
  // Der Start ohne Klick (Q45) über seinen Weg `claude.autopilot`: dieselben Werkzeugsätze und Server wie `--bg`.
  'autopilot/start-werkzeugsaetze': {
    path: 'claude-autopilot',
    run: (p) =>
      claudeCase
        .cli(p)
        .startInBackground(
          { folder: '', unattended: { autoHidden: false }, toolConfigs: [studioTools, extensionTools] },
          '/projekt'
        )
  },
  'autopilot/start-server': {
    path: 'claude-autopilot',
    run: (p) =>
      claudeCase
        .cli(p)
        .startInBackground(
          { folder: '', unattended: { autoHidden: true }, sessionServerConfig: '/d/i.json' },
          '/projekt'
        )
  },
  'background/fortsetzen': {
    path: 'claude-background',
    run: (p) => claudeCase.cli(p).resumeInBackground(sessionId, '/projekt', worktree)
  },
  'background/fortsetzen-mit-auftrag': {
    path: 'claude-background',
    run: (p) => claudeCase.cli(p).resumeInBackground(sessionId, '/projekt', worktree, 'Mach weiter.')
  },
  'terminal/start': { path: 'claude-terminal', run: async (p) => claudeCase.terminal(p, start) },
  'terminal/start-leer': { path: 'claude-terminal', run: async (p) => claudeCase.terminal(p, { folder: '' }) },
  'terminal/hinweis': { path: 'claude-terminal', run: async (p) => claudeCase.disclaimer(p) },
  'terminal/anhaengen': { path: 'claude-terminal', run: async (p) => claudeCase.attach(p, '0b2bcfa8' as AttachId) },
  'sessions/liste': { path: 'claude-sessions', run: (p) => claudeCase.cli(p).listAgents() },
  'sessions/liste-alle': {
    path: 'claude-sessions',
    run: (p) => claudeCase.cli(p).listAgents({ includeStopped: true })
  },
  'sessions/probe-liste': { path: 'claude-sessions', run: (p) => claudeCase.cli(p).probeList() },
  'sessions/probe-anhaengen': { path: 'claude-sessions', run: (p) => claudeCase.cli(p).probeAttach() },
  'sessions/version': { path: 'claude-sessions', run: (p) => claudeCase.cli(p).version() },
  'sessions/anhalten': { path: 'claude-sessions', run: (p) => claudeCase.cli(p).stop('0b2bcfa8' as AttachId) },
  'sessions/entfernen': { path: 'claude-sessions', run: (p) => claudeCase.cli(p).remove('0b2bcfa8' as AttachId) },
  'sessions/anmeldung': { path: 'claude-sessions', run: (p) => claudeCase.runAuth(p) },
  'probe/anmeldung': { path: 'claude-probe', run: (p) => claudeCase.access(p, '/projekt') },
  'probe/anmeldung-ohne-ordner': { path: 'claude-probe', run: (p) => claudeCase.access(p) },
  'probe/anmeldung-anbieter': { path: 'claude-probe', run: (p) => claudeCase.printAuth(p) },
  'probe/version-hilfe': { path: 'claude-probe', run: (p) => claudeCase.probe(p, false) },
  // `safe-mode` gilt auf Chat, Prüfung, Proben und Kontingent (Q29): vorn `--safe-mode`, dazu in der Pflichtliste.
  'probe/version-hilfe-abgesichert': { path: 'claude-probe', run: (p) => claudeCase.probe(p, true) },
  'probe/anmeldung-abgesichert': { path: 'claude-probe', run: (p) => claudeCase.access(p, '/projekt', true) },
  'quota/abfrage': { path: 'claude-quota', run: (p) => claudeCase.quota(p) },
  'quota/abfrage-abgesichert': { path: 'claude-quota', run: (p) => claudeCase.quota(p, true) },
  'commit-suggestion/vorschlag': {
    path: 'claude-commit-suggestion',
    run: (p) =>
      claudeCase.commit(p, {
        cli: fakeGitCli({ stagedDiff: gitOutput('diff --git a/a.ts b/a.ts\n+x\n') }),
        files: { kind: async (at) => (at === '/repo/.git' ? 'directory' : undefined), readText: async () => undefined },
        platform: 'posix',
        promptText: catalogueTexts('en'),
        now: () => 10_000,
        timeoutMs: 30_000
      })
  }
}

it.each(Object.entries(cases))('Aufruf %s wie aufgezeichnet', async (name, item) => {
  const calls: Recorded[] = []
  await item.run(recordingPlatform(calls))
  expect(calls.length).toBeGreaterThan(0)
  expectRecorded(item.path + '/' + name.split('/')[1], calls)
})

/** Je Weg ein Aufruf in einem weiteren Konto (mehrere-konten/04): derselbe Aufruf, dazu sein Konfigurationsordner. */
const accountCases = {
  'claude-turn': 'turn/lesen',
  'claude-background': 'background/start',
  'claude-autopilot': 'autopilot/start-server',
  'claude-background-answer': 'background-answer/fortsetzen',
  'claude-terminal': 'terminal/anhaengen',
  'claude-sessions': 'sessions/liste',
  'claude-probe': 'probe/anmeldung',
  'claude-quota': 'quota/abfrage',
  'claude-commit-suggestion': 'commit-suggestion/vorschlag'
}

it.each(Object.entries(accountCases))('Aufruf %s in einem weiteren Konto', async (path, name) => {
  const calls: Recorded[] = []
  await inAccount('/konten/arbeit', async () => {
    const result: unknown = await cases[name]!.run(recordingPlatform(calls))
    // Die Umgebung der PTY steht im Befehl, nicht am Aufruf der Plattform.
    const command = v.safeParse(v.object({ env: v.record(v.string(), v.string()) }), result)
    if (command.success && calls[0]) calls[0].env = command.output.env
  })
  expect(calls.every(({ env }) => env?.['CLAUDE_CONFIG_DIR'] === '/konten/arbeit')).toBe(true)
  expectRecorded(path + '/konto', calls)
})

/** Version und Hilfe fragt die eine Programmsuche je Programm (cli-aufrufe/49), nicht je Konto. */
const ofProgram = ({ launcher, args }: Recorded) =>
  launcher === 'print' && (args.includes('--version') || args.includes('--help'))

it.each(Object.entries(cases))(
  'Aufruf %s ist in einem weiteren Konto bis auf den Ordner gleich',
  async (_name, item) => {
    const calls: Recorded[] = []
    await inAccount('/konten/arbeit', () => item.run(recordingPlatform(calls)))
    const plain = calls.map(({ env, ...call }) => {
      const { CLAUDE_CONFIG_DIR: folder, ...rest } = env ?? {}
      if (call.launcher !== 'terminal') expect(folder).toBe(ofProgram(call) ? undefined : '/konten/arbeit')
      return { ...call, env: rest }
    })
    const first: Recorded[] = []
    await item.run(recordingPlatform(first))
    expect(plain).toEqual(first.map((call) => ({ ...call, env: call.env ?? {} })))
  }
)
