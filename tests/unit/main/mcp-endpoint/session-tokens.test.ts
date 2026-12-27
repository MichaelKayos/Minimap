/**
 * Das Token je Session beim Start (agenten-zugriff/15): direkte Sessions in der PTY (Gemini), Codex im Terminal und
 * Turns von `claude -p` (Claude nativ) bekommen `MINIMAP_AGENT_TOKEN`; es endet mit dem Prozess. Shells bleiben ohne.
 */
import { describe, expect, it } from 'vitest'
import {
  createCallerOf,
  createClientTokens,
  createSessionTokens,
  environmentOfRun,
  sessionVariables
} from '@src/main/agent-api'
import { withPrintSessionTokens, withSessionTokens } from '@src/main/mcp-endpoint'
import type { ClaudePrintOptions } from '@src/main/ports/claude-cli'
import type { McpToolAsker } from '@src/main/ports/mcp-endpoint'
import type { PtyPort, PtySpawnRequest } from '@src/main/ports/pty'
import { AGENT_TOKEN_VARIABLE } from '@src/shared/agent-api/caller-tokens'
import { absolutePath } from '@src/shared/brands'
import { memoryClientTokenFile } from '@tests/fakes/client-tokens'
import { fakePtyPort } from '@tests/fakes/pty'
import { sid } from '@tests/fakes/session-id'

const U = absolutePath('/u')

function setup() {
  const sessions = createSessionTokens()
  const clients = createClientTokens({ file: memoryClientTokenFile(), endAllOf: () => {}, now: () => 0 })
  const issue = sessionVariables(sessions, (cwd) =>
    environmentOfRun(cwd, { environments: [U], rootsOf: () => [] }, 'posix')
  )
  const callerOf = createCallerOf({ sessions, clients })
  const callerFor = (token: string | undefined) =>
    callerOf({
      client: { session: '', server: 'extensions', name: undefined, version: undefined },
      folder: undefined,
      agentToken: token
    } satisfies McpToolAsker)
  return { issue, callerFor, runs: sessions.runs }
}

const request = (extra: Partial<PtySpawnRequest> = {}): PtySpawnRequest => ({
  file: 'codex',
  args: [],
  cwd: '/u/work',
  env: { PATH: '/bin' },
  cols: 80,
  rows: 24,
  tree: 'session',
  ...extra
})

describe('Token je Session in der PTY', () => {
  it('eine direkte Session bekommt ihr Token; es gilt bis zum Ende des Prozesses', () => {
    const { issue, callerFor } = setup()
    const port = fakePtyPort()
    const handle = withSessionTokens(port.port, issue).spawn(request({ agentSession: sid('s1') }))
    const spawned = port.spawned.at(-1)
    const token = spawned?.request.env[AGENT_TOKEN_VARIABLE]
    expect(spawned?.request).not.toHaveProperty('agentSession')
    expect(callerFor(token)).toEqual({ kind: 'minimap-agent', agentId: 'minimap', sessionId: 's1', environment: U })
    spawned?.exit({ kind: 'exited', code: 0 })
    expect(handle).toBeDefined()
    expect(callerFor(token)).toEqual({ reason: 'access-revoked' })
  })

  it('Codex im Terminal (agentRun): ein dauerhaftes Token mit Lauf, gleich an das Terminal gebunden, bis zum Ende', () => {
    const { issue, callerFor, runs } = setup()
    const port = fakePtyPort()
    const wrapped = withSessionTokens(port.port, issue)
    const run = (id: string) => wrapped.spawn(request({ agentRun: { sessionId: sid(id), provider: 'codex' } }))
    run('t1')
    run('t2')
    const [first, second] = port.spawned
    const token = first?.request.env[AGENT_TOKEN_VARIABLE]
    expect(first?.request).not.toHaveProperty('agentRun')
    expect(callerFor(token)).toMatchObject({
      ...{ sessionId: 't1', environment: U },
      run: { provider: 'codex', workdir: '/u/work' }
    })
    expect(runs()).toMatchObject([
      { sessionId: 't1', lasting: true },
      { sessionId: 't2', lasting: true }
    ])
    first?.exit({ kind: 'exited', code: 0 })
    expect(callerFor(token)).toEqual({ reason: 'access-revoked' })
    expect(callerFor(second?.request.env[AGENT_TOKEN_VARIABLE])).toMatchObject({ sessionId: 't2' })
  })

  it('eine Shell (ohne agentSession) und ein Ordner außerhalb bleiben ohne Token', () => {
    const { issue } = setup()
    const port = fakePtyPort()
    const wrapped = withSessionTokens(port.port, issue)
    wrapped.spawn(request())
    wrapped.spawn(request({ cwd: '/anders', agentSession: sid('s2') }))
    expect(port.spawned.map((one) => one.request.env[AGENT_TOKEN_VARIABLE])).toEqual([undefined, undefined])
  })

  it('wirft der Start, endet das Token', () => {
    let issued = 0
    let ended = 0
    const throwing: PtyPort = {
      ...fakePtyPort().port,
      spawn: () => {
        throw new Error('kaputt')
      }
    }
    const wrapped = withSessionTokens(throwing, () => {
      issued += 1
      return { variables: { [AGENT_TOKEN_VARIABLE]: 'mma_x' }, end: () => void (ended += 1), bind: () => {} }
    })
    expect(() => wrapped.spawn(request({ agentSession: sid('s3') }))).toThrow('kaputt')
    expect([issued, ended]).toEqual([1, 1])
  })
})

describe('Token je Session für Turns von claude -p (Claude nativ)', () => {
  function printing(issue: ReturnType<typeof setup>['issue'], during?: (options: ClaudePrintOptions) => void) {
    const seen: ClaudePrintOptions[] = []
    const platform = withPrintSessionTokens(
      {
        async printClaude(_args: readonly string[], options: ClaudePrintOptions, _stdout: (text: string) => void) {
          seen.push(options)
          during?.(options)
          return { exitCode: 0, stderr: '' }
        }
      },
      issue
    )
    const options = (extra: Partial<ClaudePrintOptions> = {}): ClaudePrintOptions => ({
      cwd: '/u',
      stdin: '',
      deadline: 1,
      signal: new AbortController().signal,
      env: { A: '1' },
      ...extra
    })
    const print = (extra?: Partial<ClaudePrintOptions>) => platform.printClaude?.(['-p'], options(extra), () => {})
    return { seen, print }
  }

  it('gilt an die Session gebunden für die Dauer des Turns und endet danach', async () => {
    const { issue, callerFor } = setup()
    let during: ReturnType<typeof callerFor> | undefined
    const { seen, print } = printing(issue, (options) => (during = callerFor(options.env?.[AGENT_TOKEN_VARIABLE])))
    await print({ agentSession: sid('s1') })
    expect(seen.at(-1)).not.toHaveProperty('agentSession')
    expect(during).toMatchObject({
      ...{ kind: 'minimap-agent', agentId: 'minimap', sessionId: 's1', environment: U },
      run: { provider: 'claude', workdir: '/u' }
    })
    expect(callerFor(seen.at(-1)?.env?.[AGENT_TOKEN_VARIABLE])).toEqual({ reason: 'access-revoked' })
  })

  it('ohne Session oder ohne Ordner kein Token; ohne printClaude bleibt die Plattform, wie sie ist', async () => {
    const { issue } = setup()
    const { seen, print } = printing(issue)
    await print()
    await print({ cwd: undefined, agentSession: sid('s1') })
    expect(seen.map((options) => options.env?.[AGENT_TOKEN_VARIABLE])).toEqual([undefined, undefined])
    const bare = {}
    expect(withPrintSessionTokens(bare, issue)).toBe(bare)
  })
})
