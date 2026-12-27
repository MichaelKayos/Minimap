import { describe, it, expect, vi } from 'vitest'
import { createAutopilot } from '@src/main/autopilot/watcher'
import { ENV, ticket, path, world, settled, started } from './watcher-world'
const binding = { id: 'pr1', contextId: 'work', head: 'abcd', branch: 'feature' }
const scope = { binding, paths: [path('02'), path('03')], verify: async () => true }
const check = async () => scope
const selection = (number: string) => ({ path: path(number), hash: 'hash' + number })
const batch = { binding, tickets: [selection('02')] }
function setup() {
  const w = world()
  w.board.tickets = ['01', '02', '03'].map((n) =>
    ticket(n, { status: 'ready-for-agent', type: 'task', hash: 'hash' + n })
  )
  w.open(1)
  return w
}
describe('Aufträge aus einem Pull Request', () => {
  it('beachtet den fensterlosen Wächter und reserviert den Ordner bis zur Übergabe', async () => {
    const w = setup()
    const locks = { busy: vi.fn(() => true), acquire: vi.fn(() => false), release: vi.fn(), dispose: vi.fn() }
    const pilot = createAutopilot({ ...w.deps, locks })
    expect(await pilot.selectPr(ENV, check)).toEqual({ reason: 'headless' })
    locks.busy.mockReturnValue(false)
    expect(await pilot.selectPr(ENV, check, batch)).toEqual({ reason: 'headless' })
    expect(w.start).not.toHaveBeenCalled()
    locks.acquire.mockReturnValue(true)
    const link = vi.fn(async () => false)
    const pending = pilot.selectPr(ENV, async () => ({ ...scope, link }), batch)
    await settled()
    expect(started(w.start)).toEqual([path('02')])
    expect(locks.release).not.toHaveBeenCalled()
    w.succeed('02')
    expect(await pending).toMatchObject({ started: [path('02')], unlinked: [path('02')] })
    expect(link).toHaveBeenCalledTimes(1)
    expect(locks.release).toHaveBeenCalledWith(ENV)
    pilot.dispose()
  })
  it('beschränkt Startfenster und Anzahl der bestätigten Starts zusätzlich zum Projektlimit', async () => {
    const w = setup()
    w.configure({ concurrency: 2 })
    const select = w.autopilot.selectPr
    expect(await select(ENV, check, { ...batch, parallel: 1, tickets: [selection('02'), selection('03')] })).toEqual({
      reason: 'capacity'
    })
    expect(
      await select(
        ENV,
        async () => {
          w.tick(60001)
          return scope
        },
        { ...batch, startMinutes: 1 }
      )
    ).toEqual({ reason: 'expired' })
    expect(w.start).not.toHaveBeenCalled()
    const pending = select(ENV, check, { ...batch, startMinutes: 1 })
    await settled()
    w.tick(60001)
    expect(await w.start.mock.calls[0]?.[2].selection?.eligible()).toBe(false)
    w.fail('02')
    await pending
  })
  it('startet bei fehlender Freigabe am Feature auch bestätigte Tickets nicht', async () => {
    const w = setup()
    w.board.autopilot = false
    expect(await w.autopilot.selectPr(ENV, check, batch)).toEqual({ reason: 'stale' })
    expect(w.start).not.toHaveBeenCalled()
  })
  it('startet nur das bestätigte Ticket und bindet PR, Arbeitsstand und Commit an den Lauf', async () => {
    const w = setup()
    const preview = await w.autopilot.selectPr(ENV, check)
    expect(preview).toMatchObject({
      free: 1,
      tickets: [
        { ...selection('02'), eligible: true },
        { ...selection('03'), eligible: true }
      ]
    })
    const pending = w.autopilot.selectPr(ENV, check, batch)
    await settled()
    expect(started(w.start)).toEqual([path('02')])
    const settings = w.start.mock.calls[0]?.[2]
    expect(settings?.pullRequest).toEqual(binding)
    expect(await settings?.selection?.eligible()).toBe(true)
    expect(await w.autopilot.selectPr(ENV, check, batch)).toMatchObject({ reason: 'capacity' })
    w.succeed('02')
    expect(await pending).toEqual({ started: [path('02')], failed: [] })
    await settled()
    expect(w.autopilot.stateOf(ENV).runs[0]?.pullRequest).toEqual(binding)
    expect(w.autopilot.configOf(ENV).on).toBe(false)
  })
  it('weist fremde Tickets, überschrittene Kapazität und geänderte Bindung vor jedem Start ab', async () => {
    const w = setup()
    const select = w.autopilot.selectPr
    expect(await select(ENV, check, { binding, tickets: [selection('01')] })).toEqual({ reason: 'stale' })
    expect(await select(ENV, check, { binding, tickets: scope.paths.map((_, i) => selection('0' + (i + 2))) })).toEqual(
      { reason: 'capacity' }
    )
    expect(await select(ENV, check, { ...batch, binding: { ...binding, head: 'neu' } })).toEqual({ reason: 'stale' })
    expect(await select(ENV, async () => ({ ...scope, verify: async () => false }), batch)).toEqual({ reason: 'stale' })
    expect(await select(ENV, async () => ({ reason: 'inactive' }), batch)).toEqual({ reason: 'inactive' })
    expect(w.start).not.toHaveBeenCalled()
  })
  it.each([
    ['held', 'workflow'],
    ['journal', 'journal']
  ] as const)('meldet ein nicht reserviertes Ticket (%s) nicht als Fehlstart', async (claim, reason) => {
    const w = setup()
    w.deps.claimTicket = () => ({ reason: claim })
    expect(await w.autopilot.selectPr(ENV, check, batch)).toEqual({
      started: [],
      failed: [],
      held: [{ path: path('02'), reason }]
    })
    expect(w.start).not.toHaveBeenCalled()
  })
  it('prüft eine Pause vor dem Aufruf des Agenten erneut', async () => {
    const w = setup()
    let paused = false
    const pending = w.autopilot.selectPr(ENV, async () => (paused ? { reason: 'inactive' } : scope), batch)
    await settled()
    paused = true
    expect(await w.start.mock.calls[0]?.[2]?.selection?.eligible()).toBe(false)
    w.fail('02')
    expect(await pending).toMatchObject({ failed: [path('02')] })
  })
})
