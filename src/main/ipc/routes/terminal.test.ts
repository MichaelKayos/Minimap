import type { WebContents } from 'electron'
import { expect, it, vi } from 'vitest'
import { terminal } from '../../../shared/contract/terminal'
import { Failed } from '../../../shared/failure'
import type { AppRouter } from '../sender'
import { routeTerminal, type TerminalDependencies } from './terminal'

vi.mock('electron', () => ({}))
vi.mock('../../logger', () => ({ logError: vi.fn() }))
vi.mock('../../new-session', () => ({
  mayAttach: vi.fn(async () => ({})),
  liveJobAttachId: vi.fn(async () => undefined)
}))
vi.mock('../../resume', () => ({ resumeClaimFor: vi.fn(async () => ({})), releaseResume: vi.fn() }))
vi.mock('../../sessions', () => ({ listedNow: vi.fn(async () => undefined), listedAfresh: vi.fn(async () => undefined) }))
vi.mock('../../stop', () => ({ undisturbedByStop: (_id: string, run: () => unknown) => run() }))
vi.mock('../../terminals', () => ({
  attachStarting: () => () => {},
  attachTerminal: vi.fn(),
  resizeTerminal: vi.fn(),
  terminalOwner: () => undefined,
  terminalScreenReceived: vi.fn(),
  writeTerminal: vi.fn()
}))
vi.mock('../../windows', () => ({ environmentOf: () => ({ path: '/umgebung' }), focusWindowOf: vi.fn() }))
vi.mock('../publish', () => ({ publish: vi.fn() }))

it('wirft „elsewhere“, wenn es für die Session keine kurze ID gibt (Feinschliff 17)', async () => {
  const handlers = new Map<string, (input: unknown, sender: WebContents) => unknown>()
  const router = {
    handle: (entry: { channel: string }, handler: (input: unknown, sender: WebContents) => unknown) => {
      handlers.set(entry.channel, handler)
      return { dispose() {} }
    },
    on: () => ({ dispose() {} })
  } as unknown as AppRouter
  const dependencies = { platform: { claudeDir: () => '/claude' }, spawnPty: undefined } as unknown as TerminalDependencies
  routeTerminal(router, dependencies)

  const sender = { isDestroyed: () => false } as WebContents
  const attach = handlers.get(terminal.attach.channel)!
  const thrown = await Promise.resolve(attach({ sessionId: 'ohne-id', size: { cols: 80, rows: 24 } }, sender))
    .catch((error: unknown) => error)
  expect(thrown).toBeInstanceOf(Failed)
  expect((thrown as Failed).failure).toEqual({ kind: 'elsewhere', message: 'Die Session läuft nicht im Hintergrund.' })
})
