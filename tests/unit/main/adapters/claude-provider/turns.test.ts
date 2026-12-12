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
import { absolutePath } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'
import { inboxPrintFixture } from '@tests/fakes/claude-inbox-print'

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
      ANTHROPIC_API_KEY: 'ersatz',
      CLAUDE_CODE_OAUTH_TOKEN: 'ersatz',
      ANTHROPIC_BASE_URL: 'https://example.invalid'
    },
    options,
    stdout,
    windows
  )

const policy = {
  available: async () => true,
  permissions: async () => ({ allow: ['Read'], deny: ['Bash'] })
}
const fake = claudeTurns(fakePrint, policy)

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
    ['edit', 'acceptEdits', 'Read,Glob,Grep,Edit,Write'],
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
        permissions:
          capabilityProfile === 'full'
            ? await policy.permissions()
            : {
                blockReadsOutsideWorkingDirectories: true,
                blockWritesOutsideWorkingDirectories: true
              }
      },
      stdin: expect.stringContaining(input.prompt),
      contextOnArgv: false,
      badEnv: false,
      model: 'sonnet',
      effort: 'low'
    })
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
      { kind: 'failure', reason: 'permission-required' }
    ])
  })

  it('meldet eine Ablehnung mit HTTP 429 als Ratenlimit', async () => {
    expect((await events({ prompt: 'RATENLIMIT' })).at(-1)).toEqual({ kind: 'failure', reason: 'rate-limited' })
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
    const result = (await events({ capabilityProfile: 'full' }, undefined, claudeTurns(fakePrint, settings))).at(-1)
    if (result?.kind !== 'result' || result.decision.kind !== 'reply') throw new Error('Antwort erwartet')
    expect(JSON.parse(result.decision.body)).toMatchObject({
      mode: 'dontAsk',
      settings: { disableAllHooks: true, permissions },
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
    const turn = claudeTurns(print, settings).startTurn(input, new AbortController().signal)
    expect(await turn[Symbol.asyncIterator]().next()).toMatchObject({
      value: { kind: 'failure', reason: 'permission-required' }
    })
    expect(print).not.toHaveBeenCalled()
  } finally {
    await rm(home, { force: true, recursive: true })
  }
})

it.skipIf(process.env['MINIMAP_REAL_CLAUDE_TURN'] !== '1')(
  'Echter CLI-Smoke (Opt-in): eigener Login liefert ein strukturiertes Ergebnis',
  async () => {
    const platform = windows ? windowsPlatform : process.platform === 'darwin' ? macPlatform : linuxPlatform
    const print = platform.printClaude
    if (!print) throw new Error('Direkter Claude-Start fehlt')
    const cwd = await mkdtemp(resolve(tmpdir(), 'minimap-claude-turn-'))
    try {
      const turns = claudeTurns(print.bind(platform), claudeTurnSettings(platform))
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
  },
  35_000
)
