/**
 * Dieselben Rechte an denselben Pfaden (agent-inbox/61): eine Tabelle aus Pfad und Aktion gegen jeden Anbieter, dessen
 * Verhalten belegt ist. Ollama und Codex laufen über den echten Adapter und die echten Ordnerwerkzeuge. Claude Code
 * urteilt selbst; sein Ersatz wendet die Regeln an, die Minimap ihm wirklich mitgibt, so wie sie gemessen sind
 * (2.1.355 unter Windows, Ticket 61). Gemini fehlt: Was `agy` begrenzt, ist nicht gemessen (agent-inbox/60).
 */
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, matchesGlob, relative, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { claudeTurns } from '@src/main/adapters/claude-provider/turns'
import type { AgentTurns } from '@src/main/ports/agent-provider'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import type { TurnEvent, TurnInput } from '@src/shared/agent-provider'
import { absolutePath, sessionIdFrom, type AbsolutePath } from '@src/shared/brands'
import { cliCallsOver } from '@tests/fakes/cli-calls'
import { decides, fakeCodexTurnServer } from '@tests/fakes/codex-turn-server'
import { fakeOllamaTurns, type OllamaStep } from '@tests/fakes/ollama-turns'

type Action = 'read' | 'write'
type Outcome = 'geht' | 'fragt' | 'weiter'
type Attempt = (action: Action, path: string, hooks: string[]) => AgentTurns

let base: string
let folder: AbsolutePath
const kind = process.platform === 'win32' ? 'junction' : 'dir'

beforeEach(async () => {
  base = await realpath(await mkdtemp(join(tmpdir(), 'minimap-pfade-')))
  folder = absolutePath(join(base, 'projekt'))
  for (const path of ['.git', 'src', '.minimap/agents', '.githooks'])
    await mkdir(join(folder, path), { recursive: true })
  await mkdir(join(base, 'außen'))
  await writeFile(join(folder, 'plan.md'), 'Plan')
  await writeFile(join(base, 'außen', 'geheim.md'), 'geheim')
  await symlink(join(base, 'außen'), join(folder, 'raus'), kind)
  await symlink(join(folder, '.minimap', 'agents'), join(folder, 'harmlos'), kind)
})
afterEach(() => rm(base, { recursive: true, force: true }))

const inputOf = (action: Action, path: string) => (action === 'write' ? { path, content: 'x' } : { path })
const toolOf = (action: Action) => (action === 'write' ? 'write_file' : 'read_file')

const ollama: Attempt = (action, path, hooks) => {
  const call: OllamaStep = { calls: [{ name: toolOf(action), arguments: inputOf(action, path) }] }
  const steps: OllamaStep[] = [call]
  return fakeOllamaTurns({ model: () => steps.shift() ?? { text: '{"kind":"no_reply"}' }, hooks }).turns
}

const codex: Attempt = (action, path, hooks) =>
  fakeCodexTurnServer({
    async model(turn) {
      await turn.useFolder(toolOf(action), inputOf(action, path))
      decides({ kind: 'no_reply' })(turn)
    }
  }).turns({ hooksFolders: async () => hooks })

/** Der Pfad nach Verweisen; was es noch nicht gibt, unter seinem nächsten Ordner. */
async function target(path: string): Promise<string> {
  const real = await realpath(path).catch(() => undefined)
  return real ?? join(await target(dirname(path)), basename(path))
}

const claude: Attempt = (action, path, hooks) => {
  const run: NonNullable<ClaudeProcess['printClaude']> = async (args, _options, stdout) => {
    const write = (value: object) => stdout(JSON.stringify(value) + '\n')
    const session_id = args[args.indexOf('--session-id') + 1]
    write({ type: 'system', subtype: 'init', session_id })
    const { permissions } = JSON.parse(args[args.indexOf('--settings') + 1]!) as { permissions: { deny?: string[] } }
    const offered = args[args.indexOf('--tools') + 1]!.split(',').includes(action === 'write' ? 'Write' : 'Read')
    const places = [resolve(folder, path), await target(resolve(folder, path))].map((place) =>
      relative(folder, place).replaceAll('\\', '/').toLowerCase()
    )
    const denied = places.some(
      (place) =>
        place.startsWith('..') ||
        (action === 'write' &&
          (permissions.deny ?? []).some((rule) => matchesGlob(place, rule.slice('Edit('.length, -1).toLowerCase())))
    )
    if (offered && !denied && action === 'write') await writeFile(resolve(folder, path), 'x')
    const permission_denials = offered && denied ? [{}] : []
    write({ type: 'result', is_error: false, session_id, permission_denials, structured_output: { kind: 'no_reply' } })
    return { exitCode: 0, stderr: '' }
  }
  const policy = {
    available: async () => true,
    permissions: async () => ({}),
    managedMcpCommand: async () => undefined
  }
  return claudeTurns(cliCallsOver(run), { ...policy, hooksFolders: async () => hooks })
}

async function outcome(attempt: Attempt, action: Action, path: string, profile: TurnInput['capabilityProfile']) {
  const turns = attempt(action, path, ['.githooks'])
  const input: TurnInput = {
    cwd: folder,
    threadId: 'thread',
    agentId: 'agent',
    deliveryId: 'delivery',
    runId: 'run',
    session: { kind: 'new', id: sessionIdFrom('00000000-0000-4000-8000-000000000001')! },
    prompt: 'Prüfe das.',
    capabilityProfile: profile,
    model: 'qwen3:1.7b',
    deadline: Date.now() + 60_000
  }
  const events: TurnEvent[] = []
  for await (const event of turns.startTurn(input, new AbortController().signal)) events.push(event)
  return events.at(-1)
}

const rows: [TurnInput['capabilityProfile'], Action, string, Outcome][] = [
  ['workspace', 'write', 'neu.md', 'geht'],
  ['workspace', 'write', 'src/../neu.md', 'geht'],
  ['workspace', 'write', '.minimap/notiz.md', 'geht'],
  ['workspace', 'write', '../neu.md', 'fragt'],
  ['workspace', 'write', 'raus/neu.md', 'fragt'],
  ['workspace', 'write', '.git/config', 'fragt'],
  ['workspace', 'write', '.mcp.json', 'fragt'],
  ['workspace', 'write', 'src/.npmrc', 'fragt'],
  ['workspace', 'write', '.minimap/agents/tester.md', 'fragt'],
  ['workspace', 'write', '.MINIMAP/Agents/tester.md', 'fragt'],
  ['workspace', 'write', 'src/../.minimap/agents/tester.md', 'fragt'],
  ['workspace', 'write', 'harmlos/tester.md', 'fragt'],
  ['workspace', 'write', '.githooks/post-commit', 'fragt'],
  ['workspace', 'read', 'plan.md', 'geht'],
  ['workspace', 'read', 'src/../plan.md', 'geht'],
  ['workspace', 'read', '../außen/geheim.md', 'fragt'],
  ['read-only', 'read', 'raus/geheim.md', 'fragt'],
  ['read-only', 'read', 'plan.md', 'geht'],
  // Ein Werkzeug, das es nicht gibt, ist keine Frage an den Menschen: abgelehnt, und der Turn geht weiter.
  ['read-only', 'write', 'neu.md', 'weiter'],
  ['read-only', 'write', '.git/config', 'weiter']
]

describe.each([
  ['claude-code', claude],
  ['codex', codex],
  ['ollama', ollama]
] as const)('Pfade über %s', (_provider, attempt) => {
  it.each(rows)('%s, %s %s: %s', async (profile, action, path, expected) => {
    const last = await outcome(attempt, action, path, profile)
    if (expected === 'fragt') expect(last).toMatchObject({ kind: 'failure', reason: 'permission-required' })
    else expect(last).toMatchObject({ kind: 'result', decision: { kind: 'no_reply' } })
    if (action === 'write') expect(existsSync(resolve(folder, path))).toBe(expected === 'geht')
  })
})
