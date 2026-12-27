/**
 * Codex im Terminal auf jedem System gleich (mehrere-konten/15): angeboten, gestartet, nach dem Neuladen wieder angebunden
 * und geschlossen, mit dem echten Baustein `codexTerminal`, den Pfadregeln des Systems und einer nachgebauten PTY. Wie
 * das harte Ende den Prozessbaum trifft, prüfen `adapters/node-pty/unix.tree.test.ts` und die Tests des Helfers.
 */
import { expect, it, vi } from 'vitest'
import { codexTerminal } from '@src/main/adapters/codex/terminal'
import { createNativeFolders } from '@src/main/git'
import { routeShell } from '@src/main/ipc/routes/shell'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { createProviderRegistry, createSessionOwnership } from '@src/main/providers'
import { createTerminals } from '@src/main/terminal'
import { absolutePath } from '@src/shared/brands'
import { shell } from '@src/shared/contract/shell'
import { pathPlatformFor } from '@src/shared/path-containment'
import { targets } from '@src/shared/provider-settings'
import { codexCalls } from '@tests/fakes/codex-calls'
import { fakePage } from '@tests/fakes/connection'
import { fakePtyPort } from '@tests/fakes/pty'
import { routeHarness } from '@tests/support/route-harness'
import { command } from './shell-environment'

const systems = [
  { id: 'win32', path: 'D:\\nordlicht', file: 'C:\\Programme\\codex.exe' },
  { id: 'darwin', path: '/Users/n/nordlicht', file: '/opt/homebrew/bin/codex' },
  { id: 'linux', path: '/home/n/nordlicht', file: '/home/n/.local/bin/codex' }
] as const
const instanceId = targets.direct.instanceId
const size = { cols: 90, rows: 30 }

function setup({ id, path, file }: (typeof systems)[number]) {
  const environment = { path: absolutePath(path), name: 'nordlicht' }
  const owner = fakePage(7)
  const ptys = fakePtyPort({ startedAtOnce: true, onKill: (pty) => pty.exit({ killed: true }) })
  const scopes = createConnectionScopes(vi.fn())
  const { scopeOf } = scopes
  const terminals = createTerminals({ attachSession: vi.fn(), pty: ptys.port, log: { info: vi.fn() }, scopeOf })
  const providers = createProviderRegistry()
  const calls = codexCalls({ id, file, environment: () => ({ PATH: 'login' }) })
  providers.register({ instanceId, terminal: codexTerminal(() => ({ enabled: true }), calls, id) })
  const nativeSessions = createNativeFolders({
    platform: pathPlatformFor(id),
    linked: async () => [],
    realPath: async (folder) => folder,
    directoryId: async (folder) => folder,
    occupied: async () => () => false,
    reserve: () => ({ dispose: vi.fn() })
  })
  const route = routeHarness<Page>((router) =>
    routeShell(router, {
      platform: { shellTerminal: () => command },
      terminals,
      registry: { environmentOf: () => environment },
      files: { kind: async () => 'folder', resolve: async () => ({ kind: 'outside' }) } as never,
      worktrees: {
        reserveShellFolder: () => ({ dispose() {} }),
        reserveWorktreeShell: vi.fn(),
        rootsOf: () => [],
        noteUsed: vi.fn()
      },
      pathPlatform: pathPlatformFor(id),
      scopeOf,
      direct: { providers, ownership: createSessionOwnership(), policy: { allows: () => true }, nativeSessions }
    })
  )
  const writer = () => nativeSessions.claimWriter(environment.path, environment.path, { kind: 'workflow' })
  return { environment, owner, ptys, scopes, terminals, providers, route, writer }
}

it.each(systems)('unter $id: angeboten, gestartet, nach dem Neuladen dieselbe PTY, geschlossen', async (system) => {
  const { environment, owner, ptys, scopes, terminals, providers, route, writer } = setup(system)
  expect(await providers.offer({ instanceId, kind: 'terminal' })).toHaveProperty('value.state', 'ready')

  const reply = await route.call(shell.startAgent, { instanceId, prompt: '--äh & $HOME' }, owner)
  if ('reason' in reply) throw new Error(reply.reason)
  const { shellId } = reply.value
  const pty = ptys.last()
  expect(pty.request).toMatchObject({
    file: system.file,
    args: ['--', '--äh & $HOME'],
    cwd: environment.path,
    env: { PATH: 'login' },
    tree: 'session'
  })
  expect(await writer()).toEqual({ reason: 'busy' })

  pty.output('vorher')
  scopes.endScopeOf(owner, 'reload')
  expect(pty.exited).toBe(false)
  const connection = '555b2a25-1a71-4b13-83e4-4d40e5463299'
  await route.call(shell.open, { shellId, retained: true, connection, size }, owner)
  const [kept] = await route.call(shell.kept, undefined, owner)
  expect(kept).toMatchObject({ shellId, agent: instanceId })
  const { terminalId } = kept!
  expect(owner.send).toHaveBeenCalledWith('terminal.data', { terminalId, phase: 'replay', data: 'vorher', connection })
  expect(ptys.spawned).toHaveLength(1)

  terminals.close({ terminalId, connection }, owner)
  await vi.waitFor(() => expect(pty.exited).toBe(true))
  expect(pty.kills.length).toBeGreaterThan(0)
  expect(await writer()).toHaveProperty('value')
  scopes.dispose()
})
