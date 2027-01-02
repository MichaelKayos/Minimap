import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { claudeTurns } from '@src/main/adapters/claude-provider/turns'
import { claudeTurnSettings } from '@src/main/adapters/claude-provider'
import { runClaudePrint } from '@src/main/adapters/platform/claude-print-process'
import { macPlatform } from '@src/main/adapters/platform/darwin'
import { linuxPlatform } from '@src/main/adapters/platform/linux'
import { windowsPlatform } from '@src/main/adapters/platform/win32'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import type { TurnEvent, TurnInput } from '@src/shared/agent-provider'
import { protectedRules } from '@src/shared/local-agent/protected-entries'
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import { inboxPrintFixture } from '@tests/fakes/claude-inbox-print'
import { cliCallsOn, cliCallsOver } from '@tests/fakes/cli-calls'

const sessionId = sid('b0cd45e0-0e91-4775-ac6e-a02cfaec1cb4')
const input: TurnInput = {
  cwd: absolutePath(process.cwd()),
  agentId: 'reviewer',
  threadId: 'chat',
  deliveryId: 'delivery',
  runId: 'run',
  session: { kind: 'new', id: sessionId },
  prompt: 'Gespraech mit Grüße und $()',
  capabilityProfile: 'read-only',
  model: 'sonnet',
  effort: 'low',
  deadline: Number.MAX_SAFE_INTEGER
}
const windows = process.platform === 'win32'
const fakePrint: NonNullable<ClaudeProcess['printClaude']> = (args, options, stdout) =>
  runClaudePrint(
    process.execPath,
    ['-e', inboxPrintFixture, '--', ...args],
    {
      ...process.env,
      MINIMAP_INBOX_TURN: 'fremd',
      MINIMAP_INBOX_CLIENT: 'fremd',
      ANTHROPIC_API_KEY: 'ersatz',
      CLAUDE_CODE_OAUTH_TOKEN: 'ersatz',
      ANTHROPIC_BASE_URL: 'https://example.invalid'
    },
    options,
    stdout,
    windows
  )

const policy = {
  managedMcpCommand: async () => join(process.cwd(), 'bin', windows ? 'minimap-inbox.exe' : 'minimap-inbox'),
  available: async () => true,
  permissions: async () => ({ allow: ['Read'], deny: ['Bash'] })
}
const fake = claudeTurns(cliCallsOver(fakePrint), policy)

async function events(
  extra: Partial<TurnInput> = {},
  trigger?: (event: TurnEvent, controller: AbortController) => void,
  turns = fake
): Promise<TurnEvent[]> {
  const values: TurnEvent[] = []
  const controller = new AbortController()
  for await (const event of turns.startTurn({ ...input, deadline: Date.now() + 10_000, ...extra }, controller.signal)) {
    values.push(event)
    trigger?.(event, controller)
  }
  return values
}

describe('Claude-Turn mit Ersatz-CLI', () => {
  it.each([
    ['read-only', 'plan', 'Read,Glob,Grep'],
    ['workspace', 'acceptEdits', 'Read,Glob,Grep,Edit,Write'],
    ['full', 'dontAsk', '']
  ] as const)('legt Rechte und Kontext für %s fest', async (capabilityProfile, mode, tools) => {
    const values = await events({ capabilityProfile })
    expect(values.slice(0, 3)).toEqual([
      { kind: 'started' },
      { kind: 'session-bound', sessionId },
      { kind: 'text-delta', text: 'Grüße' }
    ])
    const result = values.at(-1)
    if (result?.kind !== 'result' || result.decision.kind !== 'reply') throw new Error('Antwort erwartet')
    expect(JSON.parse(result.decision.body)).toMatchObject({
      mode,
      tools,
      settings: {
        disableAllHooks: true,
        autoMemoryEnabled: false,
        permissions:
          capabilityProfile === 'full'
            ? await policy.permissions()
            : {
                blockReadsOutsideWorkingDirectories: true,
                blockWritesOutsideWorkingDirectories: true,
                ...(capabilityProfile === 'workspace' && { deny: protectedRules() })
              }
      },
      stdin: expect.stringContaining(input.prompt),
      contextOnArgv: false,
      badEnv: false,
      model: 'sonnet',
      effort: 'low'
    })
  })

  it('beschränkt den verwalteten Prozess auf die freigegebenen Werkzeuge und trennt das Einmalrecht von den Argumenten', async () => {
    const command = absolutePath(join(process.cwd(), 'bin', windows ? 'minimap-inbox.exe' : 'minimap-inbox'))
    const handle = 'e'.repeat(64)
    const result = (await events({ managedMcp: { handle } })).at(-1)
    if (result?.kind !== 'result' || result.decision.kind !== 'reply') throw new Error('Antwort erwartet')
    expect(JSON.parse(result.decision.body)).toMatchObject({
      turnIdentity: true,
      clientIdentity: false,
      handleInArgs: false,
      strict: true,
      denied: '',
      allowed: 'mcp__inbox__get_inbox_info,mcp__inbox__list_agents,mcp__inbox__read_thread,mcp__inbox__send_message',
      mcp: { mcpServers: { inbox: { command, args: ['inbox', '--environment', input.cwd] } } }
    })
    const legacy = (await events()).at(-1)
    if (legacy?.kind !== 'result' || legacy.decision.kind !== 'reply') throw new Error('Antwort erwartet')
    expect(JSON.parse(legacy.decision.body)).toMatchObject({
      turnIdentity: false,
      clientIdentity: false,
      denied: 'mcp__*',
      strict: true
    })
  })

  it('startet im Entwicklungsbetrieb ohne lokales Serverprogramm keinen verwalteten Turn', async () => {
    const print = vi.fn(fakePrint)
    const adapter = claudeTurns(cliCallsOver(print), { ...policy, managedMcpCommand: async () => undefined })
    const managedMcp = { handle: 'a'.repeat(64) }
    expect(await events({ managedMcp }, undefined, adapter)).toEqual([{ kind: 'failure', reason: 'invalid-input' }])
    expect(print).not.toHaveBeenCalled()
  })

  it('verweigert fremde Startoptionen, Befehle und ungeprüfte Wiederaufnahme vor dem CLI-Aufruf', async () => {
    const print = vi.fn(fakePrint)
    const adapter = claudeTurns(cliCallsOver(print), policy)
    const managedMcp = { handle: 'a'.repeat(64) }
    const unknown = { ...managedMcp, tools: ['arbitrary'] }
    for (const request of [
      { managedMcp: unknown },
      { managedMcp: { ...managedMcp, command: absolutePath(join(process.cwd(), 'other')) } },
      { managedMcp, session: { kind: 'resume' as const, id: sessionId } }
    ]) {
      expect(await events(request, undefined, adapter)).toEqual([{ kind: 'failure', reason: 'invalid-input' }])
    }
    expect(print).not.toHaveBeenCalled()
  })

  it('lehnt einen Prompt über der Grenze des Turns mit too-large ab, vor jedem CLI-Aufruf (P6)', async () => {
    const print = vi.fn(fakePrint)
    const adapter = claudeTurns(cliCallsOver(print), policy)
    expect(await events({ prompt: 'x'.repeat(64 * 1024) }, undefined, adapter)).toEqual([
      { kind: 'failure', reason: 'too-large' }
    ])
    expect(print).not.toHaveBeenCalled()
  })

  it('hält an einem Zusatzargument, das claude --help nicht nennt, mit flag-unknown an (cli-aufrufe/08)', async () => {
    const auth = { loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty' }
    const print = vi.fn<NonNullable<ClaudeProcess['printClaude']>>(async (args, _options, stdout) => {
      stdout(args.includes('--help') ? '  --add-dir <dirs>\n' : JSON.stringify(auth))
      return { exitCode: 0, stderr: '' }
    })
    const calls = cliCallsOn({ printClaude: print }, (path) =>
      path === 'claude.turn' ? { extra: ['--erfunden'] } : {}
    )
    const adapter = claudeTurns(calls, policy)
    expect(await events({}, undefined, adapter)).toEqual([
      { kind: 'started' },
      { kind: 'failure', reason: 'flag-unknown' }
    ])
    expect(print.mock.calls.some(([args]) => args.includes('--erfunden'))).toBe(false)
  })

  it('unterscheidet fehlenden Verlauf beim Fortsetzen von einem unbekannten Fehler', async () => {
    expect((await events({ prompt: 'FEHLENDER_VERLAUF', session: { kind: 'resume', id: sessionId } })).at(-1)).toEqual({
      kind: 'failure',
      reason: 'session-not-found'
    })
  })

  it('behandelt eine verweigerte Freigabe als eigenen Abschlussgrund', async () => {
    expect((await events({ prompt: 'FREIGABE' })).slice(-2)).toEqual([
      { kind: 'permission-required' },
      { kind: 'failure', reason: 'permission-required', limit: { limited: false, at: expect.any(Number) } }
    ])
  })

  it('meldet eine Ablehnung mit HTTP 429 als Ratenlimit', async () => {
    expect((await events({ prompt: 'RATENLIMIT' })).at(-1)).toEqual({
      kind: 'failure',
      reason: 'rate-limited',
      limit: { limited: true, at: expect.any(Number) }
    })
  })

  it('bestätigt den Abbruch erst nach dem Ende des Ersatzprozesses', async () => {
    expect(
      (
        await events({ prompt: 'WARTE' }, (event, control) => {
          if (event.kind === 'session-bound') control.abort()
        })
      ).at(-1)
    ).toEqual({ kind: 'failure', reason: 'canceled' })
  })
})

it('liest nur Freigaberegeln und verweigert umgedeutete oder verwaltete Regeln', async () => {
  const home = await mkdtemp(resolve(tmpdir(), 'minimap-claude-policy-'))
  const managed = join(home, 'managed')
  try {
    await mkdir(managed)
    const settings = claudeTurnSettings({ claudeDir: () => home, managedSettingsDir: () => managed })
    expect(await settings.available()).toBe(true)
    const cache = join(home, 'remote-settings.json')
    await writeFile(cache, '{}')
    expect(await settings.available()).toBe(true)
    await writeFile(cache, JSON.stringify({ permissions: { deny: ['Bash'] } }))
    expect(await settings.available()).toBe(false)
    await writeFile(cache, '{')
    expect(await settings.available()).toBe(false)
    await writeFile(cache, '{}')
    const file = join(home, 'settings.json')
    const permissions = {
      allow: ['Read'],
      deny: ['Bash'],
      blockReadsOutsideWorkingDirectories: true,
      blockWritesOutsideWorkingDirectories: true
    }
    await writeFile(
      file,
      JSON.stringify({
        permissions,
        env: { ANTHROPIC_API_KEY: 'ersatz' },
        apiKeyHelper: 'ersatz'
      })
    )
    expect(await settings.permissions()).toEqual(permissions)
    const result = (
      await events({ capabilityProfile: 'full' }, undefined, claudeTurns(cliCallsOver(fakePrint), settings))
    ).at(-1)
    if (result?.kind !== 'result' || result.decision.kind !== 'reply') throw new Error('Antwort erwartet')
    expect(JSON.parse(result.decision.body)).toMatchObject({
      mode: 'dontAsk',
      settings: { disableAllHooks: true, autoMemoryEnabled: false, permissions },
      badEnv: false
    })
    await writeFile(file, JSON.stringify({ permissions: { blockReadsOutsideWorkingDirectories: 'true' } }))
    expect(await settings.permissions()).toBeUndefined()
    await writeFile(file, JSON.stringify({ permissions, sandbox: { enabled: true } }))
    expect(await settings.permissions()).toBeUndefined()
    await writeFile(file, JSON.stringify({ permissions, sandbox: { enabled: false } }))
    expect(await settings.permissions()).toEqual(permissions)
    await writeFile(file, JSON.stringify({ permissions: { deny: ['Read(/secret)'] } }))
    expect(await settings.permissions()).toBeUndefined()
    await writeFile(join(managed, 'managed-settings.json'), '{}')
    expect(await settings.available()).toBe(false)
    const print = vi.fn(fakePrint)
    const turn = claudeTurns(cliCallsOver(print), settings).startTurn(input, new AbortController().signal)
    expect(await turn[Symbol.asyncIterator]().next()).toMatchObject({
      value: { kind: 'failure', reason: 'permission-required' }
    })
    expect(print).not.toHaveBeenCalled()
  } finally {
    await rm(home, { force: true, recursive: true })
  }
})

it('Echter CLI-Smoke (Opt-in): eigener Login liefert ein strukturiertes Ergebnis', async ({ skip }) => {
  skip(process.env['MINIMAP_REAL_CLAUDE_TURN'] !== '1', 'nur auf Wunsch: MINIMAP_REAL_CLAUDE_TURN=1 fehlt')
  const platform = windows ? windowsPlatform : process.platform === 'darwin' ? macPlatform : linuxPlatform
  const print = platform.printClaude
  if (!print) throw new Error('Direkter Claude-Start fehlt')
  const cwd = await mkdtemp(resolve(tmpdir(), 'minimap-claude-turn-'))
  try {
    const turns = claudeTurns(cliCallsOver(print.bind(platform)), claudeTurnSettings(platform))
    const results: TurnEvent[] = []
    for await (const event of turns.startTurn(
      {
        ...input,
        cwd: absolutePath(cwd),
        session: { kind: 'new', id: sid(crypto.randomUUID()) },
        model: undefined,
        effort: undefined,
        prompt: 'Gib die strukturierte Antwort no_reply zurück. Verwende kein Werkzeug.',
        deadline: Date.now() + 30_000
      },
      new AbortController().signal
    )) {
      results.push(event)
    }
    expect(results.at(-1)).toEqual({ kind: 'result', decision: { kind: 'no_reply' } })
  } finally {
    await rm(cwd, { force: true, recursive: true })
  }
}, 35_000)

describe('Studio-Werkzeug im Turn (design-studio/24)', () => {
  /** Ein `claude -p`, das nur die Argumente festhält: angemeldet, der Turn endet ohne Ausgabe. */
  async function turnArgs(extra: Partial<TurnInput>): Promise<readonly string[]> {
    const calls: (readonly string[])[] = []
    const print: NonNullable<ClaudeProcess['printClaude']> = async (args, _options, stdout) => {
      calls.push(args)
      if (args.includes('auth')) stdout(JSON.stringify({ loggedIn: true, authMethod: 'claude.ai' }))
      return { exitCode: 0, stderr: '' }
    }
    await events(extra, undefined, claudeTurns(cliCallsOver(print), policy))
    return calls[1] ?? []
  }

  it('ohne Werkzeug: keine MCP-Server des Nutzers und jedes MCP-Werkzeug gesperrt', async () => {
    const args = await turnArgs({})
    expect(args).toContain('--strict-mcp-config')
    expect(args.join(' ')).toContain('--disallowedTools mcp__*')
    expect(args).not.toContain('--mcp-config')
  })

  it('mit Werkzeug: nur die Datei des Studios und nur report_result', async () => {
    const config = absolutePath(resolve('/daten/studio-tool/k.json'))
    const args = await turnArgs({ studioMcpConfig: config })
    expect(args.join(' ')).toContain(
      `--mcp-config ${config} --strict-mcp-config --allowedTools mcp__studio__report_result`
    )
    expect(args).not.toContain('--disallowedTools')
  })
})

it('reicht die Freigabe über den Ausgabestrom bis zum Startdienst nach der Anmeldeprobe', async () => {
  const print = vi.fn<NonNullable<ClaudeProcess['printClaude']>>(async () => ({ reason: 'failed' }))
  const turns = claudeTurns(cliCallsOver(print), policy)
  const mayStart = vi.fn(async () => print.mock.calls.length === 0)
  const values: TurnEvent[] = []
  for await (const event of turns.startTurn(input, new AbortController().signal, mayStart)) values.push(event)
  expect(print).toHaveBeenCalledOnce()
  expect(mayStart).toHaveBeenCalledOnce()
  expect(values.at(-1)).toEqual({ kind: 'failure', reason: 'canceled' })
})
