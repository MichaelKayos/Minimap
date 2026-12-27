import { vi } from 'vitest'
import { parse } from 'valibot'
import { handoffRequest } from '@src/shared/sessions/native-handoff'
import { chatTerminal } from '@src/main/ipc/routes/handoff-terminal'
import { dependencies, folder, releaseNewSessionsOf, pageId } from '@tests/unit/main/sessions/new-session-fakes'
import { sid } from '@tests/fakes/session-id'
import { fakePage } from '@tests/fakes/connection'
import { fakePtyPort } from '@tests/fakes/pty'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createSessionOwnership } from '@src/main/providers'
import { appProviders } from '@src/main/app/provider-registry'
import { parts } from '@tests/unit/main/app/compose-fakes'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { createTerminals } from '@src/main/terminal'
import { command, environment, files } from '../ipc/routes/shell-environment'
import { absolutePath } from '@src/shared/brands'
import type { NewSessionDependencies } from '@src/main/sessions'

/** Übergabe an ein Terminal über dem echten Zusammenbau der Anbieter, mit Ersatz für PTY und `claude`. */
export function launch(options?: Partial<NewSessionDependencies>) {
  const owner = fakePage(pageId())
  const ptys = fakePtyPort()
  const scopes = createConnectionScopes(vi.fn())
  const terminals = createTerminals({
    attachSession: vi.fn(),
    pty: ptys.port,
    log: { info: vi.fn() },
    scopeOf: scopes.scopeOf
  })
  const provider = fakeNativeProvider('complete', 'codex')
  const claude = fakeNativeProvider('complete', 'claude')
  const active = vi.fn((_id: string) => true)
  const providers = appProviders(
    parts().logged().agentProvider,
    provider,
    () => ({ state: 'ok' }),
    active,
    {
      strategy: 'direct',
      availability: async () => ({ value: { models: [] } }),
      launch: async (_cwd, _, prompt) => ({
        value: { file: 'test.exe', args: ['--', prompt ?? ''], env: {}, startMarker: null }
      })
    },
    claude
  )
  const run = vi.fn().mockResolvedValue({ stdout: 'backgrounded · c0ffee12', stderr: '', exitCode: 0 })
  const base = dependencies(run, async () => sid('c0ffee12-aaaa-4bbb-8ccc-123456789012'))
  const linked = absolutePath('D:\\feature')
  const claimWriter = vi.fn()
  const start = chatTerminal(
    { ...base, terminalAllowed: () => true, ...options },
    {
      platform: { shellTerminal: () => command },
      terminals,
      registry: { environmentOf: () => ({ ...environment, path: folder }) },
      files,
      worktrees: {
        reserveShellFolder: () => ({ dispose() {} }),
        reserveWorktreeShell: vi.fn(),
        rootsOf: () => [linked],
        noteUsed: vi.fn()
      },
      pathPlatform: 'win32',
      scopeOf: scopes.scopeOf,
      direct: {
        providers,
        ownership: createSessionOwnership(),
        policy: { allows: () => true },
        nativeSessions: { claimWriter }
      }
    }
  )(owner)
  const input = (providerId: string) =>
    parse(handoffRequest, {
      id: crypto.randomUUID(),
      sessionId: crypto.randomUUID(),
      sequence: 0,
      name: 'Übergeben',
      text: 'Nutze {{branch}}',
      files: ['README.md'],
      folder: { key: 'root', path: folder },
      kind: 'terminal',
      providerId,
      confirmed: true
    })
  return {
    run,
    provider,
    claude,
    active,
    providers,
    claimWriter,
    start,
    input,
    ptys,
    linked,
    close() {
      releaseNewSessionsOf(owner)
      scopes.endScopeOf(owner)
    }
  }
}
