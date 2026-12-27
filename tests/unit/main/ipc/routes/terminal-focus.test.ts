import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { terminal } from '@src/shared/contract/terminal'
import { fakePage } from '@tests/fakes/connection'
import { aid as id, sid as session } from '@tests/fakes/session-id'
import { deferred } from '@tests/support/deferred'
import { world } from './terminal-route-harness'

let pageId = 0
const window = () => fakePage(++pageId)
const attached = { ok: true, attached: true }

describe('Session in einem anderen Fenster zeigen', () => {
  it.each(['reload', 'close', 'elsewhere'] as const)(
    'holt nach einer überholten Freigabe kein früheres Fenster nach vorn (%s)',
    async (change) => {
      const app = world()
      const asking = window()
      const owner = window()
      const later = window()
      const firstSession = session('frueher')
      const nextSession = session('spaeter')
      app.sessions.listedNow.mockImplementation(async (sessionId) => ({
        attachId: id(sessionId === firstSession ? 'frueher' : 'spaeter')
      }))
      expect(await app.attach(firstSession, owner)).toEqual(attached)
      expect(await app.attach(nextSession, later)).toEqual(attached)
      app.scopes.scopeOf(asking)

      const allowed = deferred<boolean>()
      app.sessions.sessionInEnvironment.mockReturnValueOnce(allowed.promise)
      const opening = app.showElsewhere(firstSession, asking)
      if (change === 'elsewhere') expect(await app.showElsewhere(nextSession, asking)).toBe(true)
      else app.scopes.endScopeOf(asking, change === 'reload' ? 'reload' : undefined)
      allowed.resolve(true)

      expect(await opening).toBe(false)
      expect(app.registry.focusPage).not.toHaveBeenCalledWith(owner.id)
      expect(owner.send).not.toHaveBeenCalledWith(terminal.show.channel, firstSession)
    }
  )

  it('holt das andere Fenster nach vorn und lässt es die Session zeigen', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    const owner = window()
    const sessionId = session('dort')
    expect(await app.attach(sessionId, owner)).toEqual(attached)
    expect(await app.showElsewhere(sessionId, window())).toBe(true)
    expect(app.registry.focusPage).toHaveBeenCalledWith(owner.pageId)
    expect(owner.send).toHaveBeenCalledWith(terminal.show.channel, sessionId)
  })

  it('die Freigabe fokussiert nur im ursprünglichen Bereich und nur einmal', async () => {
    const app = world()
    const asking = window()
    const owner = window()
    const sessionId = session('freigabe')
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    expect(await app.attach(sessionId, owner)).toEqual(attached)

    const prepared = await app.prepareFocus(sessionId, asking)
    if (!prepared) throw new Error('Das andere Fenster wurde nicht gefunden.')
    expect(app.registry.focusPage).not.toHaveBeenCalled()
    expect(await app.commitFocus(prepared.permit, window())).toBe(false)
    expect(await app.commitFocus(prepared.permit, asking)).toBe(true)
    expect(await app.commitFocus(prepared.permit, asking)).toBe(false)
    expect(app.registry.focusPage).toHaveBeenCalledExactlyOnceWith(owner.pageId)
    expect(owner.send).toHaveBeenCalledExactlyOnceWith(terminal.show.channel, sessionId)
  })

  it.each(['Umgebung', 'Empfänger', 'Frist'] as const)(
    'verwirft eine erhaltene Freigabe nach Wechsel von %s',
    async (change) => {
      const app = world()
      const asking = window()
      const owner = window()
      const sessionId = session('nach-freigabe')
      app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
      expect(await app.attach(sessionId, owner)).toEqual(attached)

      const prepared = await app.prepareFocus(sessionId, asking)
      if (!prepared) throw new Error('Das andere Fenster wurde nicht gefunden.')
      if (change === 'Umgebung') app.registry.environmentOf.mockReturnValue({ path: absolutePath('/neu'), name: 'neu' })
      if (change === 'Empfänger') app.scopes.endScopeOf(owner, 'reload')
      const clock = change === 'Frist' ? vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 4_000) : undefined
      try {
        expect(await app.commitFocus(prepared.permit, asking)).toBe(false)
        expect(app.registry.focusPage).not.toHaveBeenCalled()
      } finally {
        clock?.mockRestore()
      }
    }
  )

  it('holt ein noch fortsetzendes Fenster nach vorn, ohne dort ein Terminal zu öffnen', async () => {
    const app = world()
    const asking = window()
    const owner = window()
    const sessionId = session('fortsetzen-dort')
    const resuming = app.resume(owner, sessionId)
    try {
      expect(await app.prepareFocus(sessionId, asking)).toBe(false)
      const prepared = await app.prepareFocus(sessionId, asking, true)
      if (!prepared) throw new Error('Das fortsetzende Fenster wurde nicht gefunden.')
      expect(await app.commitFocus(prepared.permit, asking)).toBe(true)
      expect(app.registry.focusPage).toHaveBeenCalledExactlyOnceWith(owner.pageId)
      expect(owner.send).not.toHaveBeenCalledWith(terminal.show.channel, sessionId)
    } finally {
      await resuming.found({ running: true, location: 'background' })
    }
  })

  it('tut nichts, wenn die Session nirgends oder im fragenden Fenster offen ist', async () => {
    const app = world()
    app.sessions.listedNow.mockResolvedValue({ attachId: id('kurz') })
    const asking = window()
    const sessionId = session('hier')
    expect(await app.showElsewhere(sessionId, asking)).toBe(false)
    expect(await app.attach(sessionId, asking)).toEqual(attached)
    expect(await app.showElsewhere(sessionId, asking)).toBe(false)
    expect(app.registry.focusPage).not.toHaveBeenCalled()
  })
})
