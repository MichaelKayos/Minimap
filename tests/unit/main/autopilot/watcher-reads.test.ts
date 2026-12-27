import { describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { fakePage } from '@tests/fakes/connection'
import { session } from '../../builders'
import { ENV, path, settled, started, ticket, world } from './watcher-world'

/** Seltener neu lesen (always-on-agents/12, Q47). */

describe('Ausgeschaltet und ohne offenen Dialog (Q47)', () => {
  it('liest nicht: weder beim Öffnen des Fensters noch bei Board, Worktrees oder Sessions', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.open()
    await settled()
    w.open()
    w.refresh()
    w.sessions.push(session({ id: 'neu', status: 'running', location: 'background' }))
    await w.listed()
    await settled()
    expect(w.reads()).toBe(0)
    expect(w.autopilot.stateOf(ENV)).toMatchObject({ on: false })
  })

  it('liest sofort, sobald der Dialog aufgeht, und folgt den Änderungen, solange er offen ist', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.open()
    await settled()
    w.dialog(true)
    await settled()
    expect(w.reads()).toBe(1)
    expect(w.published.at(-1)).toMatchObject({ known: true, on: false, pickable: [{ ticket: path('01') }] })
    w.sessions.push(session({ id: 'neu', status: 'running', location: 'background' }))
    await w.listed()
    await settled()
    expect(w.reads()).toBe(2)
    w.dialog(false)
    w.sessions[0]!.status = 'free'
    await w.listed()
    w.refresh()
    await settled()
    expect(w.reads()).toBe(2)
  })

  it('vergisst den Dialog eines Fensters, das schließt', async () => {
    const w = world()
    w.open(1)
    w.open(2)
    w.dialog(true, 1)
    await settled()
    const before = w.reads()
    w.close(1)
    w.refresh()
    await settled()
    expect(w.reads()).toBe(before)
  })

  it('startet ohne Einschalten nichts, auch wenn der Dialog offen ist', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.open()
    w.dialog(true)
    await settled()
    expect(w.start).not.toHaveBeenCalled()
  })
})

describe('Einschalten und Ausschalten (Q47)', () => {
  it('liest beim Einschalten sofort und holt', async () => {
    const w = world()
    w.board.tickets = [ticket('01')]
    w.open()
    await settled()
    expect(w.reads()).toBe(0)
    w.configure({ on: true })
    await settled()
    expect(started(w.start)).toEqual([path('01')])
  })

  it('meldet „aus“ sofort, auch ohne Dialog, und liest danach nicht mehr', async () => {
    const w = world()
    w.configure({ on: true })
    w.open()
    await settled()
    w.configure({ on: false })
    await settled()
    expect(w.published.at(-1)).toMatchObject({ on: false })
    const before = w.reads()
    w.refresh()
    await settled()
    expect(w.reads()).toBe(before)
  })
})

describe('Nur bei echter Änderung der Sessions (Q47)', () => {
  async function running() {
    const w = world()
    w.sessions.push(session({ id: 'a', status: 'running', location: 'background', cwd: '/repo' }))
    w.configure({ on: true })
    w.open()
    await settled()
    return w
  }

  it('liest bei einem Transkript-Zuwachs nicht', async () => {
    const w = await running()
    const before = w.reads()
    w.sessions[0] = { ...w.sessions[0]!, lastActivity: 5, lastMessage: 'weiter', recentMessages: ['weiter'] }
    await w.listed()
    await w.listed()
    await settled()
    expect(w.reads()).toBe(before)
  })

  it('liest, wenn sich Liste, Status oder Ort ändern', async () => {
    const w = await running()
    const before = w.reads()
    w.sessions[0]!.status = 'needs-you'
    await w.listed()
    await settled()
    expect(w.reads()).toBe(before + 1)
    w.sessions[0]!.cwd = '/repo/sub'
    await w.listed()
    await settled()
    expect(w.reads()).toBe(before + 2)
    w.sessions.push(session({ id: 'b', status: 'free' }))
    await w.listed()
    await settled()
    expect(w.reads()).toBe(before + 3)
  })

  it('liest, sobald der Status der Sessions bekannt wird, auch wenn keine läuft', async () => {
    const w = world()
    w.known.sessions = false
    w.board.tickets = [ticket('01')]
    w.configure({ on: true })
    w.open()
    await settled()
    expect(w.start).not.toHaveBeenCalled()
    w.known.sessions = true
    await w.listed()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
  })

  it('liest mit einem Problem des Boards nicht bei jeder Meldung der Sessions neu, erst beim nächsten Stand des Boards', async () => {
    const w = await running()
    w.broken.board = true
    w.refresh()
    await settled()
    const before = w.reads()
    await w.listed()
    await w.listed()
    await settled()
    expect(w.reads()).toBe(before)
    w.broken.board = false
    w.refresh()
    await settled()
    expect(w.reads()).toBe(before + 1)
    expect(w.published.at(-1)).toMatchObject({ known: true })
  })

  it('nennt eine scheiternde Lesung einmal im Protokoll, bis eine gelingt', async () => {
    const w = await running()
    w.broken.sessions = true
    await w.listed()
    await settled()
    await w.listed()
    await settled()
    w.refresh()
    await settled()
    expect(w.log.error).toHaveBeenCalledTimes(1)
    w.broken.sessions = false
    await w.listed()
    await settled()
    w.broken.sessions = true
    await w.listed()
    await settled()
    expect(w.log.error).toHaveBeenCalledTimes(2)
  })

  it('meldet eine scheiternde Abfrage der Sessions wie eine scheiternde Lesung', async () => {
    const w = await running()
    w.broken.sessions = true
    await w.listed()
    await settled()
    expect(w.log.error).toHaveBeenCalledWith(`Autopilot in ${ENV}`, expect.any(Error))
    w.broken.sessions = false
    const before = w.reads()
    await w.listed()
    await settled()
    expect(w.reads()).toBe(before + 1)
  })

  it('vergisst den Dialog auch, wenn das Fenster inzwischen einen anderen Ordner zeigt', async () => {
    const w = world()
    w.open()
    w.dialog(true)
    await settled()
    w.autopilot.dialog(absolutePath('/anders'), fakePage(1), false)
    const before = w.reads()
    w.refresh()
    await settled()
    expect(w.reads()).toBe(before)
  })

  it('liest bei einem neuen Stand des Boards, solange er an ist', async () => {
    const w = await running()
    w.board.tickets = [ticket('01')]
    w.open()
    await settled()
    expect(started(w.start)).toEqual([path('01')])
  })
})
