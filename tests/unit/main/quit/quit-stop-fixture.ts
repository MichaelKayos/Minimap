import { vi } from 'vitest'
import { stopRunning } from '@src/main/sessions/stop-terminal'
import { checkedAttachId } from '@src/main/adapters/claude-cli'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { mayQuit, type QuitDependencies } from '@src/main/quit/quit'
import { createStopFromWindow } from '@src/main/quit/stop-from-window'
import { absolutePath } from '@src/shared/brands'
import { fakePage } from '@tests/fakes/connection'
import { fakePtyPort } from '@tests/fakes/pty'
import { testTerminals } from '@tests/fakes/terminal-registry'
import { session } from '@tests/unit/builders'

export const attachId = checkedAttachId('1234abcd')

export function setup(direct = false, cli?: QuitDependencies['cli']) {
  const page = fakePage(1)
  const environment = { name: 'Repo', path: absolutePath('/repo') }
  const running = session({ status: 'running', location: direct ? 'app' : 'background' })
  const background = { location: 'background' as const, attachId }
  const { scopeOf } = createConnectionScopes(vi.fn())
  const registry = testTerminals({
    attachSession: () => ({ file: 'claude', args: [], env: {}, startMarker: null }),
    pty: fakePtyPort().port,
    log: { info: vi.fn() },
    scopeOf
  })
  const stopSession = vi.fn(registry.stopSession)
  const closeTerminal = vi.fn(async () => undefined)
  const cliStop = vi.fn<QuitDependencies['cli']['stop']>(async () => ({ stdout: '', stderr: '', exitCode: 0 }))
  const pushNow = vi.fn(async () => {})
  const listedAfresh = vi.fn(async () => background)
  const stillAllowed = vi.fn(() => true)
  const askQuit = vi.fn(async () => ({ choice: 'stop' as const }))
  const deps = {
    stopTerminal: stopRunning,
    platform: { id: 'win32' },
    cli: cli ?? { stop: cliStop },
    listedNow: async () => background,
    listedAfresh,
    continuationOf: async () => undefined,
    pushNow,
    forgetLocation: vi.fn(),
    schedulePush: vi.fn(),
    terminals: {
      ...registry,
      stopSession,
      closeTerminal,
      isDirectTerminal: () => direct,
      hasTerminalWork: () => true
    },
    dialog: { message: vi.fn(async () => 0) },
    scopeOf,
    windows: {
      environmentPages: () => [{ page, environment }],
      focusedPage: () => page,
      pages: () => [page],
      focusPage: vi.fn(),
      environmentOf: () => environment,
      setProgress: vi.fn()
    },
    openSessions: async () => [running],
    runningShells: async () => 0,
    leave: { askToLeave: async () => true, stillAllowed, registration: () => undefined },
    quitQuestion: { askQuit },
    log: { error: vi.fn() }
  } satisfies QuitDependencies
  const stopFromWindow = createStopFromWindow({ askStop: async () => true })
  return {
    quit: () => mayQuit(deps),
    registry,
    id: running.id,
    manual: () => stopFromWindow(deps, running.id, 'Entwurf', page, vi.fn()),
    revoke: () => stillAllowed.mockReturnValue(false),
    askQuit,
    stopSession,
    pushNow,
    closeTerminal,
    listedAfresh,
    cliStop
  }
}
