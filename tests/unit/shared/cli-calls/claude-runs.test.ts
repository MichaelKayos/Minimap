/**
 * Die übrigen Wege von Claude im Katalog (cli-aufrufe/03): ein Agenten-Turn für Autopilot, Inbox und Antwort nur
 * lesend (Q6), die Art je Weg, `claudeSafeMode` und was die Zusammensetzung dafür neu kann (`--flag=wert`, Prompt als
 * Argument nach `--`). Die genauen Argumente vergleicht die Aufzeichnung (`claude-paths-recording.test.ts`).
 */
import { expect, it } from 'vitest'
import type { TurnInput } from '@src/shared/agent-provider'
import { absolutePath } from '@src/shared/brands'
import { CLAUDE_SAFE_MODE } from '@src/shared/cli-calls/claude'
import { MAX_PROMPT } from '@src/shared/contract/values'
import {
  backgroundStartCall as startCall,
  claudeTurnCall,
  CLAUDE_RUN_PATHS,
  respawnModes
} from '@src/shared/cli-calls/claude-runs'
import { effectiveProfile } from '@src/shared/cli-calls/profile-overrides'
import { CLI_CALL_PATHS, cliCallPath } from '@src/shared/cli-calls/catalog'
import { composeCall } from '@src/shared/cli-calls/compose'
import { terminalCall } from '@src/shared/claude/claude-cli'
import type { CallPlan } from '@src/shared/cli-calls/types'
import { sid } from '@tests/fakes/session-id'

const turn: TurnInput = {
  cwd: absolutePath('/projekt'),
  agentId: 'a',
  threadId: 't',
  deliveryId: 'd',
  runId: 'r',
  session: { kind: 'new', id: sid('b0cd45e0-0e91-4775-ac6e-a02cfaec1cb4') },
  prompt: 'Text',
  capabilityProfile: 'read-only',
  deadline: 1
}

/** Ein Start, dessen Prompt der Schutzsatz annimmt. */
function backgroundStartCall(input: Parameters<typeof startCall>[0]) {
  const call = startCall(input)
  if ('reason' in call) throw new Error('Startprompt abgelehnt: ' + call.reason)
  return call
}

function composed(path: string, perCall: Parameters<typeof composeCall>[2], overrides = {}): CallPlan {
  const plan = composeCall(path, overrides, perCall)
  if ('reason' in plan) throw new Error(plan.reason)
  return plan
}

function turnPlan(input: TurnInput, command?: string) {
  const { values, profile, env } = claudeTurnCall(
    input,
    { allow: ['Read'] },
    '{}',
    command ? { command, args: ['inbox', '--environment', input.cwd] } : undefined
  )
  return composed('claude.turn', { values, profile, input: { kind: 'stdin-text', value: 'x' }, ...(env && { env }) })
}

it('Antwort nur lesend, Autopilot und Inbox nehmen denselben Weg und unterscheiden sich nur in Werten je Aufruf', () => {
  expect(CLI_CALL_PATHS.filter((path) => path.id.startsWith('claude.turn'))).toHaveLength(1)
  const plans = [
    turnPlan(turn),
    turnPlan({ ...turn, capabilityProfile: 'full' }),
    turnPlan({ ...turn, capabilityProfile: 'workspace', managedMcp: { handle: 'a'.repeat(64) } }, '/opt/minimap-inbox')
  ]
  // Was fest oder einstellbar ist, steht in allen drei gleich da; nur Werte je Aufruf und Variablen ändern sich.
  const fixed = cliCallPath('claude.turn')!.entries.filter((entry) => entry.kind === 'flag' && entry.role !== 'call')
  const present = (plan: CallPlan) => fixed.map((entry) => plan.args.includes(entry.name))
  expect(plans.map((plan) => plan.path)).toEqual(['claude.turn', 'claude.turn', 'claude.turn'])
  expect(new Set(plans.map((plan) => JSON.stringify(present(plan)))).size).toBe(1)
  expect(plans.map((plan) => plan.env)).toEqual([{}, {}, { MINIMAP_INBOX_TURN: 'a'.repeat(64) }])
  expect(plans.map((plan) => plan.args[plan.args.indexOf('--permission-mode') + 1])).toEqual([
    'plan',
    'dontAsk',
    'acceptEdits'
  ])
})

it('nennt je Weg seine Art und was der Prozess erbt: die Allowlist von `claude -p` oder alles', () => {
  const kinds = Object.fromEntries(
    CLAUDE_RUN_PATHS.map((path) => {
      const plan = composeCall(
        path.id,
        {},
        { values: {}, ...(path.input && { input: { kind: path.input, value: '' } }) }
      )
      const inherits = path.entries.find((entry) => entry.kind === 'env' && entry.name === '*')?.default
      return [
        path.id,
        'reason' in plan ? plan.reason : `${plan.mode} ${inherits === 'present' ? 'alles' : 'Allowlist'}`
      ]
    })
  )
  expect(kinds).toEqual({
    'claude.turn': 'pipe Allowlist',
    'claude.background': 'run alles',
    'claude.autopilot': 'run alles',
    'claude.background-answer': 'run Allowlist',
    'claude.terminal': 'terminal alles',
    'claude.sessions': 'run alles',
    'claude.probe': 'run Allowlist',
    'claude.quota': 'run Allowlist',
    'claude.commit-suggestion': 'run Allowlist'
  })
})

it('safe-mode gilt auf Chat, Prüfung, Proben und Kontingent (Q29), Vorgabe aus; vor --setting-sources', () => {
  const probe = { values: { version: 'present' } } as const
  const quota = { values: {}, input: { kind: 'stream-json', value: '{}\n' } } as const
  for (const [path, perCall] of [
    ['claude.probe', probe],
    ['claude.quota', quota]
  ] as const) {
    const off = composed(path, perCall, {})
    expect(off.args).not.toContain('--safe-mode')
    expect(composed(path, perCall, CLAUDE_SAFE_MODE).args).toEqual(['--safe-mode', ...off.args])
  }
  const chat = {
    values: { tools: { value: 'Read' }, 'permission-mode': { value: 'default' } },
    input: { kind: 'stream-json', value: '' }
  } as const
  expect(composed('claude.chat', chat, CLAUDE_SAFE_MODE).args).toContain('--safe-mode')
  expect(composed('claude.chat', chat, {}).args).not.toContain('--safe-mode')
})

it('setzt Werte mit = als ein Wort und den Prompt nach den Zusatzargumenten hinter --', () => {
  const start = backgroundStartCall({ folder: '', model: 'opus', name: '-n', prompt: 'update' })
  const plan = composed('claude.background', start, { extra: ['--add-dir', '/d'] })
  expect(plan.args).toEqual(['--bg', '--model=opus', '--name=-n', '--add-dir', '/d', '--', 'update '])
  expect(plan.stdin).toBe('')
  expect(composed('claude.background', backgroundStartCall({ folder: '', prompt: '  ' })).args).toEqual(['--bg'])
})

it('weist einen Startprompt über der Grenze ab, statt zu kürzen', () => {
  expect(startCall({ folder: '', prompt: 'a '.repeat(MAX_PROMPT / 2) + 'b' })).toEqual({ reason: 'too-large' })
  expect(backgroundStartCall({ folder: '', prompt: '\u001bgrün\r\nweiter\0' }).input).toEqual({
    kind: 'argument',
    value: 'grün\nweiter'
  })
})

it('weist Variablen ab, die der Weg nicht nennt, und ein Nullzeichen im Argument', () => {
  const start = backgroundStartCall({ folder: '' })
  expect(composeCall('claude.background', {}, { ...start, env: { GITHUB_TOKEN: 'x' } })).toEqual({
    reason: 'value-invalid'
  })
  expect(composeCall('claude.background', {}, { ...start, env: { MINIMAP_WORKTREE: 'wt' } })).toMatchObject({
    env: { MINIMAP_WORKTREE: 'wt' }
  })
  const answer = { values: { background: 'present' }, input: { kind: 'argument', value: 'a\0b' } } as const
  expect(composeCall('claude.background-answer', {}, answer)).toEqual({ reason: 'value-invalid' })
  expect(composeCall('claude.sessions', {}, { values: {}, input: { kind: 'argument', value: '' } })).toEqual({
    reason: 'value-invalid'
  })
})

it('gibt den Kontext des Starts an den Aufruf von --bg und der PTY weiter (cli-aufrufe/35)', () => {
  const template = { environment: { name: 'minimap', path: '/projekte/minimap' } }
  const call = startCall({ folder: '', prompt: 'los', template })
  expect('reason' in call ? call : call.template).toBe(template)
  const terminal = terminalCall({ folder: '', template })
  expect('reason' in terminal ? terminal : terminal.template).toBe(template)
})

it('die Modi für die Antwort an Hintergrund-Sessions kommen aus dem wirksamen Aufruf von claude.turn (Q28)', () => {
  expect(respawnModes((path, chosen) => effectiveProfile(path, chosen, {}))).toEqual(['plan', 'dontAsk'])
  const full = { profiles: { full: { 'permission-mode': { value: 'acceptEdits' } } } }
  expect(respawnModes((path, chosen) => effectiveProfile(path, chosen, full))).toEqual(['plan', 'acceptEdits'])
  expect(respawnModes(() => undefined)).toEqual([])
})
