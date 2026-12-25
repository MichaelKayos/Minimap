/** Sessions, die das Handy nur liest (remote-control/09): voller Verlauf in fester Größe, und nur, solange es darf. */
import { describe, expect, it } from 'vitest'
import type { RemoteHistory } from '@src/shared/remote'
import type { HistoryEntry } from '@src/shared/session'
import { said } from '@tests/fakes/session-history'
import { computer, inTerminal, route } from './computer'

const question: HistoryEntry = {
  kind: 'tool',
  name: 'AskUserQuestion',
  subagent: false,
  questions: [{ question: 'Relativ oder absolut?', options: [{ label: 'Relativ' }] }]
}
const long = said(...Array.from({ length: 5000 }, (_, index) => `${index} ${'Text '.repeat(400)}`))

/** Ein Rechner mit einer Session in einem fremden Terminal des Projekts `/other`. */
async function outside(history: HistoryEntry[], open = true) {
  const parts = await computer()
  const { rows, transcripts, windows, other, chat } = parts
  rows.push(
    inTerminal('a', { location: 'terminal', hostApp: 'vscode', status: 'needs-you', waitingFor: 'input needed' })
  )
  transcripts.set('a', history)
  if (!open) windows.splice(windows.indexOf(other), 1)
  const { id } = (await chat.list()).find((row) => row.kind === 'terminal')!
  return { ...parts, id }
}

describe.each([
  ['einem offenen Projekt', true],
  ['einem geschlossenen Projekt', false]
])('aus %s', (_name, open) => {
  it('liefert Nachrichten, Werkzeuge, die offene Frage, Ort und Grund', async () => {
    const read: HistoryEntry = { kind: 'tool', name: 'Read', subagent: false, target: '/home/ich/projekt/a.ts' }
    const { chat, id } = await outside([...said('**Fertig**'), read, question], open)
    const view = await chat.read(id)
    expect(view).toMatchObject({ status: 'needs-you', place: 'vscode', waitingFor: 'input needed', writable: false })
    expect(view?.closed).toBe(open ? undefined : true)
    expect(view?.history).toEqual({
      from: 0,
      entries: [...said('**Fertig**'), { ...read, target: '…/a.ts' }, question]
    })
    expect(JSON.stringify(view)).not.toContain('/home/')
  })

  it('bleibt lesbar, wenn die Regeln den Anbieter sperren, und nimmt dann nichts an', async () => {
    const { chat, id, sources } = await outside(said('Eins'), open)
    sources.permitted = () => false
    expect(await chat.read(id)).toMatchObject({ writable: false, history: { entries: said('Eins') } })
    expect(await chat.send(id, 'Weiter', 0)).toEqual({ reason: open ? 'changed' : 'closed' })
  })

  it('schickt von einem sehr langen Verlauf nur das Ende, Älteres auf Nachfrage', async () => {
    const { chat } = await outside(long, open)
    const phone = await route(chat)
    const { id } = (await phone.rows()).find((row) => row.kind === 'terminal')!
    const { data } = await phone.get('/chat/' + id)
    expect(data.length).toBeLessThan(65_000)
    const { from, entries } = JSON.parse(data).history as RemoteHistory
    expect(from + entries.length).toBe(long.length)
    const page = await phone.get(`/history/${id}/${from}`)
    expect(page.data.length).toBeLessThan(65_000)
    const earlier = JSON.parse(page.data) as RemoteHistory
    expect(earlier.from + earlier.entries.length).toBe(from)
    expect(earlier.entries).toEqual(long.slice(earlier.from, from))
    for (const before of ['', 'x', '-1', '1/2']) expect((await phone.get(`/history/${id}/${before}`)).status).toBe(400)
  })

  it.each(['archiviert', 'ausgeblendet', 'beendet'])('liefert nichts mehr, wenn sie %s ist', async (how) => {
    const { chat, id, rows, sessionHistory } = await outside(said('Geheim'), open)
    expect(await chat.earlier(id, 1)).toMatchObject({ entries: said('Geheim') })
    if (how === 'archiviert') rows[0]!.archived = true
    if (how === 'ausgeblendet') rows.length = 0
    if (how === 'beendet') rows[0]!.status = 'ended'
    sessionHistory.mockClear()
    // Beide Wege, bevor eine neue Liste die Kennung entfernt.
    expect(await chat.earlier(id, 1)).toBeUndefined()
    expect(await chat.read(id)).toBeUndefined()
    expect(sessionHistory).not.toHaveBeenCalled()
  })

  it('liefert nichts, wenn die Freigabe endet, während es liest', async () => {
    const { chat, id, shares, sessionHistory } = await outside(said('Geheim'), open)
    for (const read of [() => chat.read(id), () => chat.earlier(id, 1)]) {
      sessionHistory.mockImplementationOnce(async () => {
        await shares.change({ enabled: false })
        return { value: said('Geheim') }
      })
      expect(await read()).toBeUndefined()
    }
  })

  it('verweigert den Verlauf nach dem Entzug des Zugangs, auch mitten im Lesen', async () => {
    const { chat, sessionHistory } = await outside(said('Geheim'), open)
    const phone = await route(chat)
    const { id } = (await phone.rows()).find((row) => row.kind === 'terminal')!
    const paths = [`/history/${id}/1`, '/chat/' + id]
    expect((await phone.get(paths[0]!)).data).toContain('Geheim')
    sessionHistory.mockImplementationOnce(async () => {
      await phone.remove()
      return { value: said('Geheim') }
    })
    for (const path of [...paths, paths[0]!]) expect(await phone.get(path)).toEqual({ status: 401, data: '' })
  })
})

it('liest das Transkript nur für die geöffnete Session und bei dichten Meldungen nicht jedes Mal', async () => {
  const { chat, id, sessionHistory, clock } = await outside(said('Eins'))
  for (let round = 0; round < 5; round++) await chat.list()
  expect(sessionHistory).not.toHaveBeenCalled()
  await chat.read(id)
  await chat.read(id)
  expect(clock.waits).toEqual([1_000])
  expect(sessionHistory).toHaveBeenCalledTimes(2)
})

describe('gleichzeitige Abrufe derselben Session', () => {
  /** Hält das nächste Lesen an, bis `release` kommt. */
  function held({ sessionHistory }: Awaited<ReturnType<typeof outside>>, text: string) {
    let release = () => {}
    const waiting = new Promise<void>((resolve) => (release = resolve))
    sessionHistory.mockImplementationOnce(async () => {
      await waiting
      return { value: said(text) }
    })
    return () => release()
  }

  it('teilen sich ein laufendes Lesen, auch für Älteres', async () => {
    const parts = await outside(said('Eins'))
    const { chat, id, sessionHistory } = parts
    const release = held(parts, 'Eins')
    const all = Promise.all([chat.read(id), chat.read(id), chat.earlier(id, 1)])
    await expect.poll(() => sessionHistory.mock.calls.length).toBe(1)
    release()
    const [first, second, earlier] = await all
    expect(sessionHistory).toHaveBeenCalledTimes(1)
    expect(second).toEqual(first)
    expect(earlier?.entries).toEqual(said('Eins'))
  })

  it('lesen neu, wenn die Session seit dem Beginn weiterschrieb', async () => {
    const parts = await outside(said('Eins', 'Zwei'))
    const { chat, id, rows, sessionHistory } = parts
    const release = held(parts, 'Eins')
    const first = chat.read(id)
    await expect.poll(() => sessionHistory.mock.calls.length).toBe(1)
    rows[0] = { ...rows[0]!, lastActivity: 2 }
    expect((await chat.read(id))?.history?.entries).toEqual(said('Eins', 'Zwei'))
    release()
    expect((await first)?.history?.entries).toEqual(said('Eins'))
  })

  it('geben einem inzwischen entfernten Gerät trotzdem nichts', async () => {
    const parts = await outside(said('Geheim'))
    const [one, two] = [await route(parts.chat), await route(parts.chat)]
    const { id } = (await one.rows()).find((row) => row.kind === 'terminal')!
    const release = held(parts, 'Geheim')
    const answers = Promise.all([one.get('/chat/' + id), two.get('/chat/' + id)])
    await expect.poll(() => parts.sessionHistory.mock.calls.length).toBe(1)
    await one.remove()
    release()
    const [removed, kept] = await answers
    expect(removed).toEqual({ status: 401, data: '' })
    expect(kept.data).toContain('Geheim')
  })
})

it('liest einmal neu, wenn die Datei beim Lesen wuchs, und sagt sonst, dass der Verlauf gerade unbekannt ist', async () => {
  const { chat, id, sessionHistory } = await outside(said('Eins'))
  sessionHistory.mockResolvedValueOnce({ reason: 'changed' })
  expect((await chat.read(id))?.history?.entries).toEqual(said('Eins'))
  for (const reason of ['missing', 'unreadable', 'denied'] as const) {
    sessionHistory.mockClear()
    sessionHistory.mockResolvedValueOnce({ reason })
    expect(await chat.read(id)).not.toHaveProperty('history')
    expect(sessionHistory).toHaveBeenCalledTimes(1)
  }
  sessionHistory.mockResolvedValue({ reason: 'changed' })
  expect(await chat.read(id)).not.toHaveProperty('history')
})
