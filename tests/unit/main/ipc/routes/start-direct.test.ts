import { expect, it, vi } from 'vitest'
import { shell } from '@src/shared/contract/shell'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { routeShell } from '@src/main/ipc/routes/shell'
import { createTerminals } from '@src/main/terminal'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'
import { fakePtyPort } from '@tests/fakes/pty'
import { createProviderRegistry, createSessionOwnership } from '@src/main/providers'
import { sessionIdFrom } from '@src/shared/brands'

import { command, environment, files } from './shell-environment'
import { createNativeFolders } from '@src/main/git'

it.each([
  { folder: undefined, worktree: undefined, cwd: environment.path },
  { folder: undefined, worktree: 'D:\\stand', cwd: 'D:\\stand' },
  { folder: 'nach-src', worktree: undefined, cwd: 'D:\\nordlicht\\src' }
])(
  'öffnet die direkte CLI genau einmal in $cwd und liefert ihre Ausgabe vor und nach dem Neuladen',
  async ({ folder, worktree, cwd }) => {
    const owner = fakePage(7)
    const ptys = fakePtyPort()
    const scopes = createConnectionScopes(vi.fn())
    const terminals = createTerminals({
      attachSession: vi.fn(),
      pty: ptys.port,
      log: { info: vi.fn() },
      scopeOf: scopes.scopeOf
    })
    const providers = createProviderRegistry()
    const ownership = createSessionOwnership()
    const allows = vi.fn(() => true)
    const folders = createNativeFolders({
      platform: 'win32',
      linked: async () => (worktree ? [worktree] : []),
      realPath: async (path) => path,
      directoryId: async (path) => path,
      occupied: async () => () => false,
      reserve: () => ({ dispose: vi.fn() })
    })
    providers.register({
      instanceId: 'local',
      terminal: {
        strategy: 'direct',
        availability: async () => ({ value: { models: [] } }),
        launch: async (_cwd, _options, prompt) => ({
          value: { file: 'cli.exe', args: prompt ? ['--', prompt] : [], env: {}, startMarker: null, agentRun: 'codex' }
        })
      }
    })
    const route = routeHarness<Page>((router) =>
      routeShell(router, {
        platform: { shellTerminal: () => command },
        terminals,
        registry: { environmentOf: () => environment },
        files,
        worktrees: {
          reserveShellFolder: () => ({ dispose() {} }),
          reserveWorktreeShell: vi.fn(),
          rootsOf: () => (worktree ? [worktree] : []),
          noteUsed: vi.fn()
        },
        pathPlatform: 'win32',
        scopeOf: scopes.scopeOf,
        direct: { providers, ownership, policy: { allows }, nativeSessions: folders }
      })
    )
    const request = {
      instanceId: 'local',
      ...(folder && { folder }),
      ...(worktree && { worktree }),
      prompt: '--äh & x'
    }
    const start = () => route.call(shell.startAgent, request, owner)
    try {
      expect(await route.call(shell.startAgent, { ...request, worktree: 'D:\\unbekannt' }, owner)).toEqual({
        reason: 'no-folder'
      })
      allows.mockReturnValueOnce(false)
      expect(await start()).toEqual({ reason: 'permission-required' })
      expect(await route.call(shell.startAgent, { ...request, folder: 'raus' }, owner)).toEqual({ reason: 'no-folder' })
      expect(await route.call(shell.startAgent, { ...request, instanceId: 'unknown' }, owner)).toEqual({
        reason: 'unavailable'
      })
      expect(ptys.spawned).toHaveLength(0)
      const reply = await start()
      if ('reason' in reply) throw new Error(reply.reason)
      const { shellId } = reply.value
      const id = sessionIdFrom(shellId.slice('agent-'.length))!
      expect(ownership.reserve(id)).toBeUndefined()
      const listed = await folders.list(environment.path)
      if (!('value' in listed)) throw Error(listed.reason)
      const checkout = listed.value.find((f) => f.path === (worktree ?? environment.path))!
      expect(checkout).toBeDefined()
      expect(await folders.claim(environment.path, checkout.key, true)).toEqual({ reason: 'busy' })
      expect(await folders.claimWriter(environment.path, checkout.path, { kind: 'workflow' })).toEqual({
        reason: 'busy'
      })
      const pty = ptys.last()
      expect(pty.request).toMatchObject({ file: 'cli.exe', args: ['--', request.prompt], cwd })
      // Der Lauf trägt die Kennung, die das Terminal vor dem Start bekam (agenten-zugriff/29).
      expect(pty.request.agentRun).toEqual({ sessionId: id, provider: 'codex' })
      const old = '11c32579-2b7c-42d7-9e97-181c3100ec84'
      const current = '555b2a25-1a71-4b13-83e4-4d40e5463299'
      const reconnect = (connection: string, page = owner) =>
        route.call(shell.open, { shellId, retained: true, connection, size: { cols: 90, rows: 30 } }, page)
      const cancelled = { ok: false, reason: 'cancelled' }
      expect(await reconnect(old, fakePage(8))).toEqual(cancelled)
      expect(await route.call(shell.open, { shellId, retained: true, size: { cols: 90, rows: 30 } }, owner)).toEqual(
        cancelled
      )
      pty.output('Anfang')
      await reconnect(old)
      const terminalId = (await route.call(shell.kept, undefined, owner))[0]!.terminalId
      expect(owner.send).toHaveBeenCalledWith('terminal.data', {
        terminalId,
        phase: 'replay',
        data: 'Anfang',
        connection: old
      })
      scopes.endScopeOf(owner, 'reload')
      pty.output(' Ende')
      expect(await route.call(shell.kept, undefined, owner)).toMatchObject([{ shellId, agent: 'local' }])
      await reconnect(current)
      expect(owner.send).toHaveBeenCalledWith('terminal.data', {
        terminalId,
        phase: 'replay',
        data: 'Anfang Ende',
        connection: current
      })
      expect(await reconnect(old)).toEqual(cancelled)
      // Der eine Weg hinein (terminal/77): ohne die aktuelle Verbindung kommt nichts an.
      terminals.write({ terminalId, connection: old }, 'alt', owner)
      terminals.write({ terminalId }, 'unbelegt', owner)
      terminals.write({ terminalId, connection: current }, 'neu', owner)
      expect(pty.written).toEqual(['neu'])
      expect(await route.call(shell.program, { shellId }, owner)).toEqual({ running: true, command: 'local' })
      pty.exit()
      const chat = await folders.claim(environment.path, checkout.key, true, {
        kind: 'chat',
        attended: true,
        canShare: () => true
      })
      expect(chat).toHaveProperty('value')
      expect(ownership.reserve(id)).toBeDefined()
      expect(await reconnect(current)).toEqual(cancelled)
      expect(ptys.spawned).toHaveLength(1)
      expect(await start()).toHaveProperty('value')
      if ('value' in chat) chat.value.dispose()
      expect(await folders.claim(environment.path, checkout.key, true)).toEqual({ reason: 'busy' })
      ptys.last().exit()
      expect(await folders.claim(environment.path, checkout.key, true)).toHaveProperty('value')
    } finally {
      scopes.dispose()
      for (const pty of ptys.spawned) pty.exit({ killed: true })
    }
  }
)
