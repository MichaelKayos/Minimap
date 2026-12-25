import { describe, expect, it, vi } from 'vitest'
import { routeSandbox } from '@src/main/ipc/routes/sandbox'
import type { WindowConnection } from '@src/main/ports/connection'
import { absolutePath } from '@src/shared/brands'
import { sandbox } from '@src/shared/contract/sandbox'
import { DELETION_REFUSALS } from '@src/shared/sandbox/deletion'
import { KEEP_REFUSALS } from '@src/shared/sandbox/keeping'
import { SANDBOX_FAILURES } from '@src/shared/sandbox/model'
import { routeHarness } from '@tests/support/route-harness'

const page = { id: 'fenster', kind: 'window' } as unknown as WindowConnection
/** Das Fenster einer Sandbox, die nicht mehr in der Liste steht, und das eines gewöhnlichen Ordners. */
const boxPage = { id: 'box', kind: 'window' } as unknown as WindowConnection
const projectPage = { id: 'projekt', kind: 'window' } as unknown as WindowConnection
const own = absolutePath('/sandboxes/sandbox-abc236')
const path = absolutePath('/sandboxes/sandbox-abc234')
const orphan = absolutePath('/sandboxes/sandbox-abc235')

function routes(created: { path: typeof path } | { reason: (typeof SANDBOX_FAILURES)[number] }) {
  const openEnvironment = vi.fn(async () => {})
  const changesOf = vi.fn(async () => ({ commits: 1, stashes: 0, files: 2, drafts: 0, worktrees: 0, total: 3 }))
  const orphans = {
    list: () => [{ path: orphan, name: 'Sandbox', createdAt: 1, notDeleted: 'busy' as const }],
    find: (asked: string) => (asked === orphan ? orphan : undefined),
    withForeignWriter: async () => [orphan],
    keep: vi.fn(async () => ({ kept: true as const, path, gaps: ['links' as const] }))
  }
  const removal = {
    work: vi.fn(async () => ({ sessions: 1, terminals: 0 })),
    remove: vi.fn(async () => ({ deleted: true as const })),
    removing: () => [path],
    takeRefusal: vi.fn(() => 'busy' as const)
  }
  const stopMoving = vi.fn()
  const moving = () => ['Sandbox · A']
  const sandboxes = { create: async () => created, changesOf, orphans, moving, stopMoving, removal }
  const recentEnvironments = () => [
    { path, name: 'Sandbox', openedAt: 1, sandbox: true as const },
    { path: absolutePath('/projekt'), name: 'projekt', openedAt: 1 }
  ]
  const shown = new Map<unknown, { path: typeof path; name: string; sandbox?: true }>([
    [boxPage.id, { path: own, name: 'Sandbox', sandbox: true }],
    [projectPage.id, { path: absolutePath('/projekt'), name: 'projekt' }]
  ])
  const registry = {
    environmentOf: ({ id }: { id: unknown }) => shown.get(id) ?? null,
    startPage: () => page
  }
  const opener = { openEnvironment, recentEnvironments }
  const harness = routeHarness((router) => routeSandbox(router, sandboxes, opener, registry))
  return { ...harness, openEnvironment, changesOf, orphans, removal, stopMoving }
}

it('öffnet die neue Sandbox wie einen Ordner; nur aus dem Umschalter bleibt das Fenster offen', async () => {
  const { call, openEnvironment } = routes({ path })
  expect(await call(sandbox.create, undefined, page)).toEqual({ created: true })
  expect(openEnvironment).toHaveBeenLastCalledWith(path, page, { keepOrigin: false })
  expect(await call(sandbox.createBeside, undefined, page)).toEqual({ created: true })
  expect(openEnvironment).toHaveBeenLastCalledWith(path, page, { keepOrigin: true })
})

it('gibt die Änderungen einer Sandbox der Liste weiter und liest keinen anderen Ordner', async () => {
  const { call, changesOf } = routes({ path })
  expect(await call(sandbox.changes, path, page)).toMatchObject({ commits: 1, files: 2, total: 3 })
  for (const other of ['/projekt', '/fremd'])
    expect(await call(sandbox.changes, other, page)).toEqual({ reason: 'unknown' })
  expect(changesOf).toHaveBeenCalledExactlyOnceWith(path)
})

it('hält den Umzug auf Wunsch an', async () => {
  const { call, stopMoving } = routes({ path })
  await call(sandbox.stopMoving, undefined, page)
  expect(stopMoving).toHaveBeenCalledOnce()
})

it('nennt einem Fenster, das erst währenddessen entsteht, was gerade umzieht', async () => {
  expect(await routes({ path }).call(sandbox.moving, undefined, page)).toEqual(['Sandbox · A'])
})

it.each(SANDBOX_FAILURES)('gibt den Grund %s weiter und öffnet nichts', async (reason) => {
  const { call, openEnvironment } = routes({ reason })
  expect(await call(sandbox.create, undefined, page)).toEqual({ reason })
  expect(openEnvironment).not.toHaveBeenCalled()
})

it('reicht verwaiste mit ihren Änderungen durch, auch ohne Eintrag in „Zuletzt geöffnet“', async () => {
  const { call, orphans, changesOf, removal } = routes({ path })
  expect(await call(sandbox.orphans, undefined, page)).toEqual(orphans.list())
  expect(await call(sandbox.changes, orphan, page)).toMatchObject({ total: 3 })
  expect(changesOf).toHaveBeenCalledExactlyOnceWith(orphan)
  expect(await call(sandbox.foreignWriters, undefined, page)).toEqual([orphan])
  expect(await call(sandbox.keepOrphan, orphan, page)).toEqual({ kept: true, path, gaps: ['links'] })
  expect(orphans.keep).toHaveBeenCalledExactlyOnceWith(orphan, page)
  expect(await call(sandbox.remove, orphan, page)).toEqual({ deleted: true })
  expect(removal.remove).toHaveBeenCalledExactlyOnceWith(orphan, page)
  expect(await call(sandbox.remove, orphan, projectPage)).toEqual({ reason: 'not-sandbox' })
})

it.each(KEEP_REFUSALS)('gibt beim Behalten den Grund %s weiter', async (reason) => {
  const { call, orphans } = routes({ path })
  orphans.keep.mockResolvedValueOnce({ reason } as never)
  expect(await call(sandbox.keepOrphan, orphan, page)).toEqual({ reason })
})

it.each(DELETION_REFUSALS)('gibt beim Löschen den Grund %s weiter', async (reason) => {
  const { call, removal } = routes({ path })
  removal.remove.mockResolvedValueOnce({ reason } as never)
  expect(await call(sandbox.remove, orphan, page)).toEqual({ reason })
})

describe('Sandbox löschen … (sandbox-projekt/08)', () => {
  it('nimmt von der Startseite eine Sandbox der Liste und von einem Fenster nur seine eigene', async () => {
    const { call, removal } = routes({ path })
    expect(await call(sandbox.work, path, page)).toEqual({ sessions: 1, terminals: 0 })
    expect(await call(sandbox.remove, path, page)).toEqual({ deleted: true })
    expect(await call(sandbox.remove, own, boxPage)).toEqual({ deleted: true })
    expect(removal.remove.mock.calls).toEqual([
      [path, page],
      [own, boxPage]
    ])
    expect(await call(sandbox.changes, own, boxPage)).toMatchObject({ total: 3 })
  })

  it.each([
    ['/projekt', page],
    ['/fremd', page],
    [own, page],
    [path, boxPage],
    [path, projectPage],
    ['/projekt', projectPage]
  ])('löscht %s nicht, wenn das Fenster sie nicht nennen darf', async (asked, sender) => {
    const { call, removal } = routes({ path })
    expect(await call(sandbox.remove, asked, sender)).toEqual({ reason: 'not-sandbox' })
    expect(await call(sandbox.work, asked, sender)).toEqual({ reason: 'unknown' })
    expect(removal.remove).not.toHaveBeenCalled()
    expect(removal.work).not.toHaveBeenCalled()
  })

  it('nennt, was gerade gelöscht wird, und dem wieder geöffneten Fenster seinen Grund', async () => {
    const { call, removal } = routes({ path })
    expect(await call(sandbox.removing, undefined, page)).toEqual([path])
    expect(await call(sandbox.takeRefusal, undefined, boxPage)).toBe('busy')
    expect(removal.takeRefusal).toHaveBeenCalledExactlyOnceWith(own)
    expect(await call(sandbox.takeRefusal, undefined, page)).toBeNull()
  })
})
