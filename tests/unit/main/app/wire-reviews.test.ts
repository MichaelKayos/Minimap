import { expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { ticket } from '@tests/unit/builders'
import { memoryAppData } from '@tests/fakes/app-data'
import { accountOf, cliVersionOf, wireReviews } from '@src/main/app/wire-reviews'
import { expectEvent, recordingEvents } from '@tests/fakes/event-sink'

// Die Verdrahtung der automatischen Review (verified-delivery/09): Material, Meldungen, CLI-Version, Aufräumen.

const root = absolutePath('/demo')
type Captured = { material: (...args: never[]) => Promise<unknown>; notify: (...args: never[]) => void }
const parts = vi.hoisted(() => ({ captured: undefined as undefined | Captured }))
vi.mock('@src/main/independent-review/automatic-review', () => ({
  createAutomaticReview: (input: Captured) => {
    parts.captured = input
    return { read: vi.fn(), set: vi.fn(), observe: vi.fn(), recheck: vi.fn(), dispose: vi.fn() }
  }
}))

function setup() {
  const page = { isClosed: () => false, send: vi.fn() }
  const other = { isClosed: () => false, send: vi.fn() }
  const assignments = { read: vi.fn(() => null as unknown) }
  const released = { board: vi.fn(), trees: vi.fn() }
  const events = recordingEvents()
  const worktrees = {
    ticketWorktree: vi.fn(async () => '/tree'),
    reviewRead: vi.fn(async () => ({ details: { ok: false }, diff: vi.fn() })),
    onViewsChanged: () => ({ dispose: released.trees })
  }
  const service = wireReviews({
    board: { state: { assignments }, watch: { onSnapshot: () => ({ dispose: released.board }) } },
    appData: memoryAppData().appData,
    files: {},
    registry: {
      environmentPages: () => [
        { page, environment: { path: root } },
        { page: other, environment: { path: '/andere' } }
      ]
    },
    // Der Port `Git` (architecture/134): Worktrees und die eigene Lesung des Worktrees.
    git: { worktrees, review: { read: worktrees.reviewRead } },
    nativeSessions: { review: vi.fn() },
    events,
    log: { error: vi.fn() }
  } as never)
  return { service, page, other, assignments, worktrees, released, events, own: parts.captured! }
}

it('liest Material nur mit vereinbartem Auftrag und aus dem Worktree des Tickets', async () => {
  const { own, assignments, worktrees } = setup()
  const item = ticket({ worktree: undefined })
  expect(await own.material(root as never, item as never)).toBeUndefined()
  expect(worktrees.ticketWorktree).not.toHaveBeenCalled()
  assignments.read.mockReturnValue({ criteria: ['Kriterium'], sources: [] })
  await own.material(root as never, item as never)
  expect(worktrees.ticketWorktree).toHaveBeenCalledWith(root, item.path)
  expect(worktrees.reviewRead).toHaveBeenCalledWith(root, '/tree')
})

it('meldet einen neuen Stand als Ereignis des Katalogs mit Umgebung, ohne Kanal daneben (architecture/135)', () => {
  const { own, page, other, events } = setup()
  own.notify(root as never, 'a.md' as never)
  own.notify(root as never, '' as never)
  expect(events.events.map(({ name, payload }) => ({ name, payload }))).toEqual([
    { name: 'ticket.review-changed', payload: { environment: root, ticket: 'a.md' } },
    { name: 'ticket.review-changed', payload: { environment: root } }
  ])
  expectEvent(events, 'ticket.review-changed', { environment: root })
  expect(page.send).not.toHaveBeenCalled()
  expect(other.send).not.toHaveBeenCalled()
})

it('gibt beim Aufräumen beide Beobachter frei', () => {
  const { service, released } = setup()
  service.dispose()
  expect(released.board).toHaveBeenCalledOnce()
  expect(released.trees).toHaveBeenCalledOnce()
})

it('fragt die CLI-Version nur mit Freigabe zum Nachsehen ab', async () => {
  const inspectRuntime = vi.fn(async () => ({ version: '2.1.346', protocol: 'approval', reason: null }))
  const sessions = { canProbe: vi.fn(() => false), providerFor: () => ({ inspectRuntime }) }
  const version = cliVersionOf(sessions as never)
  expect(await version(root)).toBeUndefined()
  expect(inspectRuntime).not.toHaveBeenCalled()
  sessions.canProbe.mockReturnValue(true)
  expect(await version(root)).toBe('2.1.346')
  // Auch wenn das erste Konto im Projekt aus ist (mehrere-konten/18).
  expect(sessions.canProbe).toHaveBeenLastCalledWith(root, 'claude', { existing: true })
  inspectRuntime.mockResolvedValueOnce({ version: null, protocol: 'blocked', reason: 'not-installed' } as never)
  expect(await version(root)).toBeUndefined()
})

it('nennt das Konto der Review nur mit Freigabe und fragt höchstens alle 30 Sekunden (77.3)', async () => {
  let time = 0
  const connection = vi.fn(async () => ({ state: 'ready', subscription: true, accountId: 'konto-1' }))
  const sessions = { canProbe: vi.fn(() => false), providerFor: () => ({ connection }) }
  const account = accountOf(
    sessions as never,
    () => 'claude',
    () => time
  )
  expect(await account(root)).toBeUndefined()
  expect(connection).not.toHaveBeenCalled()
  sessions.canProbe.mockReturnValue(true)
  expect(await account(root)).toBe('konto-1')
  connection.mockResolvedValue({ state: 'sign-in-required', subscription: false, reason: 'signed-out' } as never)
  expect(await account(root)).toBe('konto-1')
  time += 30_001
  expect(await account(root)).toBeUndefined()
  expect(connection).toHaveBeenCalledTimes(2)
})

it('nennt das Standardkonto des Ordners, jedes für sich, und ohne eins keines (mehrere-konten/08)', async () => {
  const standard = new Map([
    ['/demo', 'claude'],
    ['/arbeit', 'claude:arbeit']
  ])
  const providerFor = (id: string) => ({ connection: async () => ({ state: 'ready', accountId: `konto-${id}` }) })
  const account = accountOf({ canProbe: () => true, providerFor } as never, (path) => standard.get(path))
  expect(await account(root)).toBe('konto-claude')
  expect(await account(absolutePath('/arbeit'))).toBe('konto-claude:arbeit')
  expect(await account(absolutePath('/unlesbar'))).toBeUndefined()
})
