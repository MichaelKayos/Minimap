/**
 * Der Bereich eines Tokens je Session am Tor (agenten-zugriff/25): fremder Ordner, Verweis und andere Schreibung,
 * das Ende des Laufs während eines wartenden Aufrufs, und Starts mit `claude --bg`, die ihre Session nachnennen.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { mkdir, mkdtemp, realpath, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  callerOfTokens,
  callerScope,
  createAgentApiGate,
  createSessionTokens,
  sessionVariables,
  type OperationHandlers
} from '@src/main/agent-api'
import type { Caller } from '@src/shared/agent-api/caller'
import { AGENT_TOKEN_VARIABLE } from '@src/shared/agent-api/caller-tokens'
import { absolutePath } from '@src/shared/brands'
import { pathPlatformFor, type PathPlatform } from '@src/shared/path-containment'
import { sid } from '@tests/fakes/session-id'
import { echo, EXAMPLE_OPERATIONS, U } from '@tests/support/agent-api-example'

/** Wie `demo.echo`, aber nur für eigene Läufe (wie die Interaktionsseiten). */
const own = { ...echo, id: 'demo.own', callers: 'own-runs' } as const
const OPERATIONS = [...EXAMPLE_OPERATIONS, own] as const
type Example = typeof OPERATIONS
type Canonical = (path: string) => Promise<string | undefined>

/** Tor und Tokens; `peek` wartet, bis sein Signal abbricht. */
function world({
  canonical = async (path) => path,
  platform = 'posix',
  worktrees = []
}: { canonical?: Canonical; platform?: PathPlatform; worktrees?: readonly string[] } = {}) {
  const callers: Caller[] = []
  const waits = vi.fn()
  const echoed = async ({ caller, input }: { caller: Caller; input: { text: string } }) => {
    callers.push(caller)
    return { ok: true, value: { said: input.text } } as const
  }
  const handlers: OperationHandlers<Example> = {
    'demo.echo': { scope: callerScope, run: echoed },
    'demo.own': { scope: callerScope, run: echoed },
    'demo.peek': {
      scope: callerScope,
      run: async ({ signal }) => {
        waits()
        await new Promise((resolve) => signal.addEventListener('abort', resolve, { once: true }))
        return { ok: true, value: { width: 1 } }
      }
    }
  }
  const check = vi.fn(() => ({ ok: true, level: 'see' }) as const)
  const gate = createAgentApiGate({ operations: OPERATIONS, handlers, access: { check } })
  const tokens = createSessionTokens(undefined, { canonical, platform, rootsOf: () => worktrees })
  const clients = { recognize: () => undefined }
  const issue = (session: Parameters<ReturnType<typeof sessionVariables>>[0]) => {
    const issued = sessionVariables(tokens, () => U)(session)!
    return { ...issued, token: issued.variables[AGENT_TOKEN_VARIABLE]! }
  }
  const ask = (token: string, folder?: string, operation = 'demo.own', signal?: AbortSignal) =>
    gate.answer({
      operation,
      caller: callerOfTokens({ sessions: tokens, clients }, { agentToken: token }, 'cli'),
      input: operation === 'demo.peek' ? {} : { text: 'hi' },
      folder,
      signal
    })
  return { ask, issue, callers, check, waits, tokens }
}

const said = { ok: true, value: { said: 'hi' } }
const outside = { reason: 'outside-scope' }
const revoked = { reason: 'access-revoked' }

describe('Token mit Lauf, Operation nur für eigene Läufe: nur aus seinem Arbeitsordner', () => {
  it('ein fremder Ordner ist abgewiesen, ohne das Token zu beenden; ohne Ordner ebenso', async () => {
    const { ask, issue, check } = world()
    const { token } = issue({ cwd: '/u/work', sessionId: sid('s1'), provider: 'claude' })
    await expect(ask(token, '/u/anders')).resolves.toEqual(outside)
    await expect(ask(token, '/u/work-2')).resolves.toEqual(outside)
    await expect(ask(token)).resolves.toEqual(outside)
    expect(check).not.toHaveBeenCalled()
    await expect(ask(token, '/u/work/src')).resolves.toEqual(said)
  })

  it('eine andere Schreibung desselben Ordners zählt', async () => {
    const { ask, issue } = world({ platform: 'win32' })
    const { token } = issue({ cwd: 'C:\\U\\Work', sessionId: sid('s1'), provider: 'claude' })
    await expect(ask(token, 'c:/u/work/')).resolves.toEqual(said)
  })

  it('der Handler bekommt den Lauf, aber nicht den Halt; Umgebung und Session bleiben die des Tokens', async () => {
    const { ask, issue, callers } = world()
    const { token } = issue({ cwd: '/u/work', sessionId: sid('s1'), provider: 'codex' })
    await ask(token, '/u/work')
    expect(callers).toEqual([
      {
        kind: 'minimap-agent',
        agentId: 'minimap',
        sessionId: 's1',
        environment: U,
        run: { provider: 'codex', workdir: '/u/work', runId: expect.any(String) }
      }
    ])
  })

  it('ein Token ohne Lauf (Session im Terminal) gilt aus jedem Ordner', async () => {
    const { ask, issue } = world()
    const { token } = issue({ cwd: '/u/work', sessionId: sid('s1') })
    await expect(ask(token, '/ganz/anders', 'demo.echo')).resolves.toEqual(said)
  })

  describe('mit echten Ordnern', () => {
    let root = ''
    beforeAll(async () => {
      root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-hold-')))
      await mkdir(join(root, 'work'))
      await mkdir(join(root, 'fremd'))
      // Unter Windows eine Junction: Sie braucht keine Rechte.
      await symlink(join(root, 'work'), join(root, 'verweis'), 'junction')
      await symlink(join(root, 'fremd'), join(root, 'work', 'hinaus'), 'junction')
    })
    afterAll(() => rm(root, { recursive: true, force: true }))

    it('ein Verweis auf den Arbeitsordner zählt, einer aus ihm hinaus nicht', async () => {
      const canonical: Canonical = (path) => realpath(path).catch(() => undefined)
      const { ask, issue } = world({ canonical, platform: pathPlatformFor(process.platform) })
      const { token } = issue({ cwd: absolutePath(join(root, 'work')), sessionId: sid('s1'), provider: 'claude' })
      await expect(ask(token, join(root, 'verweis'))).resolves.toEqual(said)
      await expect(ask(token, join(root, 'work', 'hinaus'))).resolves.toEqual(outside)
      await expect(ask(token, join(root, 'gibt-es-nicht'))).resolves.toEqual(outside)
    })
  })
})

describe('Token mit Lauf, übrige Operationen: aus der Umgebung samt Worktrees', () => {
  const session = { cwd: '/u/work', sessionId: sid('s1'), provider: 'claude' } as const

  it('der Ordner der Umgebung und ein Worktree neben ihr zählen, eine fremde Umgebung und kein Ordner nicht', async () => {
    const { ask, issue, check } = world({ worktrees: ['/u-worktree'] })
    const { token } = issue(session)
    const echoed = (folder?: string) => ask(token, folder, 'demo.echo')
    await expect(echoed('/v')).resolves.toEqual(outside)
    await expect(echoed()).resolves.toEqual(outside)
    expect(check).not.toHaveBeenCalled()
    await expect(echoed('/u/anders')).resolves.toEqual(said)
    await expect(echoed('/u-worktree/src')).resolves.toEqual(said)
    await expect(ask(token, '/u-worktree/src')).resolves.toEqual(outside)
  })

  it('der Lauf in einem Worktree neben der Umgebung behält seinen Ordner, auch wenn die Liste ihn nicht mehr nennt', async () => {
    const { ask, issue } = world()
    const { token } = issue({ ...session, cwd: '/u-worktree' })
    await expect(ask(token, '/u-worktree/src', 'demo.echo')).resolves.toEqual(said)
  })

  it('eine Session im Terminal (claude --bg, Codex) bleibt dafür ohne Einschränkung (Pro-Modus)', async () => {
    const { ask, issue } = world()
    const { token } = issue({ ...session, lasting: true })
    await expect(ask(token, '/ganz/anders', 'demo.echo')).resolves.toEqual(said)
    await expect(ask(token, '/ganz/anders')).resolves.toEqual(outside)
  })
})

describe('Ende des Laufs', () => {
  it('bricht einen wartenden Aufruf ab; er und jeder weitere ist access-revoked', async () => {
    const { ask, issue, waits } = world()
    const { token, end } = issue({ cwd: '/u', sessionId: sid('s1'), provider: 'claude' })
    const waiting = ask(token, '/u', 'demo.peek')
    await vi.waitFor(() => expect(waits).toHaveBeenCalledOnce())
    end()
    await expect(waiting).resolves.toEqual(revoked)
    await expect(ask(token, '/u')).resolves.toEqual(revoked)
  })

  it('ein neuer Turn derselben Session beendet den Lauf davor, das Ende der App jeden', async () => {
    const { ask, issue, waits, tokens } = world()
    const session = { cwd: '/u', sessionId: sid('s1'), provider: 'claude' } as const
    const first = ask(issue(session).token, '/u', 'demo.peek')
    await vi.waitFor(() => expect(waits).toHaveBeenCalledTimes(1))
    const second = ask(issue(session).token, '/u', 'demo.peek')
    await expect(first).resolves.toEqual(revoked)
    await vi.waitFor(() => expect(waits).toHaveBeenCalledTimes(2))
    tokens.dispose()
    await expect(second).resolves.toEqual(revoked)
  })
})

describe('Start mit claude --bg: dauerhaft, die Session kommt nach', () => {
  const start = { cwd: '/u', provider: 'claude', lasting: true } as const

  it('bis bind wartet jeder Aufruf, danach läuft er unter der Session; nur die erste zählt', async () => {
    const { ask, issue, callers } = world()
    const { token, bind } = issue(start)
    const waiting = [ask(token, '/u'), ask(token, '/u')]
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(callers).toEqual([])
    bind(sid('s1'))
    bind(sid('s2'))
    await expect(Promise.all(waiting)).resolves.toEqual([said, said])
    await ask(token, '/u')
    expect(callers.map((caller) => caller.kind === 'minimap-agent' && caller.sessionId)).toEqual(['s1', 's1', 's1'])
  })

  it('das Warten endet mit dem Abbruch des Aufrufs und mit dem Token', async () => {
    const { ask, issue } = world()
    const { token, end } = issue(start)
    const stop = new AbortController()
    const cancelled = ask(token, '/u', 'demo.own', stop.signal)
    const open = ask(token, '/u')
    stop.abort()
    await expect(cancelled).resolves.toEqual({ reason: 'operation-failed' })
    end()
    await expect(open).resolves.toEqual(revoked)
  })

  it('ein neues dauerhaftes Token lässt die übrigen gelten; das alte beendet sein Halter', async () => {
    const { ask, issue } = world()
    const old = issue(start)
    old.bind(sid('s1'))
    const other = issue({ ...start, lasting: true, sessionId: sid('s2') })
    const next = issue({ ...start, sessionId: sid('s1') })
    await expect(ask(old.token, '/u')).resolves.toEqual(said)
    old.end()
    await expect(ask(old.token, '/u')).resolves.toEqual(revoked)
    await expect(ask(next.token, '/u')).resolves.toEqual(said)
    await expect(ask(other.token, '/u')).resolves.toEqual(said)
  })

  it('ein Turn derselben Session beendet das dauerhafte Token nicht, und umgekehrt', async () => {
    const { ask, issue } = world()
    const turn = issue({ cwd: '/u', sessionId: sid('s1'), provider: 'claude' })
    const lasting = issue({ ...start, sessionId: sid('s1') })
    await expect(ask(turn.token, '/u')).resolves.toEqual(said)
    issue({ cwd: '/u', sessionId: sid('s1'), provider: 'claude' })
    await expect(ask(lasting.token, '/u')).resolves.toEqual(said)
  })
})
