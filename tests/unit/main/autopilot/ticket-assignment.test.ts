import { expect, it, vi } from 'vitest'
import { session } from '../../builders'
import { ENV, path, settled, started, ticket, world } from './watcher-world'

it.each(['native', 'terminal'] as const)(
  'IR-07: hält aktive, freie und ungewisse Sessions (%s) bis zum Ende',
  async (kind) => {
    const w = world()
    w.board.tickets = [ticket('01', { sessions: ['chat'] }), ticket('02')]
    const chat = session({ kind, id: 'chat', location: 'app', status: 'running' })
    w.sessions.push(chat)
    w.configure({ on: true, concurrency: 2 })
    w.open()
    w.open(2)
    await settled()
    expect(started(w.start)).toEqual([path('02')])
    for (const status of ['free', 'needs-you', undefined] as const) {
      chat.status = status
      chat.location = status ? 'app' : undefined
      await w.listed()
      await settled()
      expect(started(w.start)).toEqual([path('02')])
      expect(w.published.at(-1)?.held[0]?.ticket).toBe(path('01'))
    }
    chat.status = 'ended'
    chat.location = 'nowhere'
    await w.listed()
    w.refresh()
    await settled()
    expect(started(w.start)).toEqual([path('02'), path('01')])
  }
)

it('prüft bei einer neuen Verknüpfung im Hauptordner die Auswahl erneut', async () => {
  const w = world()
  w.board.tickets = [ticket('01')]
  w.configure({ on: true })
  w.open()
  await settled()
  const choice = w.pending[0]!.settings.selection!
  expect(await choice.eligible()).toBe(true)
  w.board.tickets = [ticket('01', { sessions: ['chat'] })]
  w.sessions.push(session({ id: 'chat', kind: 'native', cwd: ENV }))
  expect(await choice.eligible()).toBe(false)
})

it('lässt auch Erneut starten keine freie verknüpfte Session übergehen', async () => {
  const w = world()
  w.board.tickets = [ticket('01', { sessions: ['chat'] })]
  w.sessions.push(session({ id: 'chat', kind: 'native', status: 'free', location: 'app' }))
  w.open()
  const done = vi.fn()
  void w.autopilot.retry(ENV, path('01')).then(done)
  await settled()
  expect(w.start).not.toHaveBeenCalled()
  expect(done).toHaveBeenCalledWith({ reason: 'working' })
})
