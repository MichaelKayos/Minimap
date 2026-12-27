import { describe, expect, it } from 'vitest'
import { sid } from '@tests/fakes/session-id'
import { session } from '../../builders'
import { ENV, path, settled, started, ticket, world, worktreeOf } from './watcher-world'

/** Befunde der Review (always-on-agents/16): Plätze, Fehlstarts mit laufender Session, „Erneut starten“. */

describe('Ein Start, der das Ticket in der Auslöserspalte lässt (Q76)', () => {
  it('zählt als Fehlstart, und nach dem Ende der Session startet nichts von selbst', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    // Die Session läuft im Worktree, aber stage und sessions: stehen nicht im Ticket.
    w.worktrees.push(worktreeOf('01'))
    const own = session({ id: 's-01', status: 'running', location: 'background', worktree: '/wt/f-01' })
    w.sessions.push(own)
    w.pending.pop()!.finish({ reason: 'link-failed', sessionId: sid('s-01'), worktree: '/wt/f-01', launched: true })
    await settled()
    expect(w.published.at(-1)!.stuck).toEqual([
      expect.objectContaining({ ticket: path('01'), failed: expect.objectContaining({ reason: 'link-failed' }) })
    ])
    own.status = 'ended'
    w.tick(1_000)
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
    expect(w.published.at(-1)!.stuck).toEqual([expect.objectContaining({ ticket: path('01') })])
    expect(w.published.at(-1)!.runs.at(-1)).toMatchObject({ result: 'start-failed', reason: 'link-failed' })
    // Er zählt mit: Zwei weitere Fehlstarts halten den Autopiloten an.
    w.board.tickets = [ticket('01'), ticket('02'), ticket('03')]
    w.refresh()
    for (const number of ['02', '03']) {
      await settled()
      w.fail(number)
    }
    await settled()
    expect(w.published.at(-1)).toMatchObject({ paused: { reason: 'start-failures' } })
  })
})

describe('Ein Start, dessen Vorlage das Ticket nicht weiterrückt (Q76)', () => {
  const noMove = (w: ReturnType<typeof world>, number: string) =>
    w.pending
      .splice(
        w.pending.findIndex((one) => one.ticket === path(number)),
        1
      )[0]!
      .finish({ reason: 'no-move' })

  it('holt das Ticket nicht wieder, auch lange danach, zählt zu den 3 Fehlstarts und übersteht einen Neustart', async () => {
    const w = world()
    w.board.tickets = ['01', '02', '03', '04'].map((number) => ticket(number))
    w.configure({ on: true })
    w.open()
    for (const number of ['01', '02', '03']) {
      await settled()
      noMove(w, number)
    }
    await settled()
    w.tick(60 * 60_000)
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01'), path('02'), path('03')])
    expect(w.published.at(-1)).toMatchObject({ paused: { reason: 'start-failures' } })
    expect(w.published.at(-1)!.stuck.map(({ ticket }) => ticket)).toEqual([path('01'), path('02'), path('03')])
    w.close()

    const after = world(w.appData)
    after.board.tickets = w.board.tickets
    after.open()
    await settled()
    after.autopilot.resume(ENV)
    await settled()
    expect(started(after.start)).toEqual([path('04')])
    expect(after.published.at(-1)!.stuck).toEqual([
      expect.objectContaining({ failed: expect.objectContaining({ reason: 'no-move' }) }),
      expect.objectContaining({ failed: expect.objectContaining({ reason: 'no-move' }) }),
      expect.objectContaining({ failed: expect.objectContaining({ reason: 'no-move' }) })
    ])
    expect(after.published.at(-1)!.runs.map(({ reason }) => reason)).toEqual(['no-move', 'no-move', 'no-move'])
  })
})

describe('Die Session nach launched belegt ihren Platz (Integration P1, Q43)', () => {
  it('auch unter Windows, wenn Start und Git den Worktree verschieden schreiben', async () => {
    const w = world(undefined, 'win32')
    w.board.tickets = [ticket('01'), ticket('02')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.worktrees.push(worktreeOf('01'))
    w.pending.pop()!.finish({ reason: 'start-failed', worktree: '\\wt\\f-01', launched: true })
    await settled()
    // Bis die Session auftaucht, hält er ihr den Platz frei.
    expect(started(w.start)).toEqual([path('01')])
    w.sessions.push(session({ id: 'gefunden', status: 'running', location: 'background', worktree: '/wt/f-01' }))
    w.tick(1_000)
    await w.listed()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
    expect(w.markAutomatic).toHaveBeenCalledWith(sid('gefunden'))
    expect(w.published.at(-1)).toMatchObject({ running: 1 })
  })

  it('eine spätere eigene Session des Nutzers in diesem Worktree belegt keinen Platz (Q8)', async () => {
    const w = world()
    w.board.tickets = [ticket('01', { stage: 'build' }), ticket('02')]
    w.worktrees.push(worktreeOf('01'))
    w.open()
    await settled()
    void w.autopilot.retry(ENV, path('01'))
    await settled()
    w.pending.pop()!.finish({ reason: 'start-failed', worktree: '/wt/f-01', launched: true })
    await settled()
    w.tick(10 * 60_000)
    w.sessions.push(session({ id: 'eigene', status: 'running', location: 'background', worktree: '/wt/f-01' }))
    w.configure({ on: true })
    await settled()
    expect(started(w.start)).toEqual([path('01'), path('02')])
  })
})

describe('Gerade gestartet bis zur gelisteten Session (Integration P2-1)', () => {
  it('schreibt den Lauf nicht als hängengeblieben, wenn das Board das Ticket vor der Session-Liste beansprucht sieht', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.worktrees.push(worktreeOf('01'))
    // Eine ältere Session arbeitet im Worktree: Das Board sieht das Ticket beansprucht, die neue ist noch nicht gelistet.
    w.sessions.push(session({ id: 'alt', status: 'running', location: 'background', worktree: '/wt/f-01' }))
    w.board.tickets = [ticket('01', { stage: 'build', sessions: [sid('neu')] })]
    w.pending.pop()!.finish({ sessionId: sid('neu'), worktree: '/wt/f-01' })
    await settled()
    w.tick(1_000)
    w.refresh()
    await settled()
    expect(w.published.at(-1)!.runs.at(-1)).toMatchObject({ result: 'running' })
    expect(w.published.at(-1)!.runs.at(-1)!.end).toBeUndefined()
  })
})

describe('Gerade gestartet, und die Session verschwindet wieder', () => {
  it('holt das Ticket wieder ab, sobald die einmal gelistete Session nicht mehr gelistet ist, nicht erst nach der Frist', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    w.pending.pop()!.finish({ sessionId: sid('neu'), worktree: '/wt/f-01' })
    await settled()
    // Die Liste nennt die Session erst, als das Ticket schon vom Board verschwunden ist.
    w.board.tickets = []
    w.sessions.push(session({ id: 'neu', location: 'background', worktree: '/wt/f-01', automatic: true }))
    await w.listed()
    await settled()
    // Danach ist sie weg, und das Ticket steht wieder abholbar in „Bereit“.
    w.sessions.length = 0
    w.board.tickets = [ticket('01')]
    w.tick(1_000)
    await w.listed()
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01'), path('01')])
  })
})

describe('Gerade gestartet, und der Worktree ist aufgeräumt, bevor die Liste die Session nennt', () => {
  it('holt das Ticket wieder ab, sobald Git den Worktree frisch nicht mehr kennt, nicht erst nach der Frist', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    // Gelungen; das Board sieht die Kopie im Worktree, die Liste nennt die Session noch nicht.
    w.worktrees.push(worktreeOf('01'))
    w.board.tickets = [ticket('01', { stage: 'build', sessions: [sid('neu')] })]
    w.pending.pop()!.finish({ sessionId: sid('neu'), worktree: '/wt/f-01' })
    await settled()
    // Aufgeräumt: kein Worktree mehr, das Ticket steht wieder in „Bereit“, die Session war nie gelistet.
    w.worktrees.length = 0
    w.board.tickets = [ticket('01')]
    w.tick(1_000)
    w.refresh()
    await settled()
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('01'), path('01')])
  })
})

describe('„Erneut starten“ bei unbekanntem Stand (Q75) und fehlendem Ordner (Q77)', () => {
  it('lehnt ab, solange der Status der Sessions unbekannt ist', async () => {
    const w = world()
    w.known.sessions = false
    w.board.tickets = [ticket('01')]
    w.open()
    expect(await w.autopilot.retry(ENV, path('01'))).toEqual({ reason: 'unknown' })
    expect(w.start).not.toHaveBeenCalled()
  })

  it('lehnt ab, solange die Worktrees nicht gemeldet sind', async () => {
    const w = world()
    w.known.worktrees = false
    w.open()
    expect(await w.autopilot.retry(ENV, path('01'))).toEqual({ reason: 'unknown' })
  })

  it('lehnt mit „Worktree fehlt“ ab, wenn der Ordner des Worktrees fehlt', async () => {
    const w = world()
    w.board.tickets = [ticket('01', { stage: 'build' })]
    w.worktrees.push({ ...worktreeOf('01'), state: { kind: 'missing' } })
    w.open()
    expect(await w.autopilot.retry(ENV, path('01'))).toEqual({ reason: 'worktree-missing' })
    expect(w.start).not.toHaveBeenCalled()
  })
})
