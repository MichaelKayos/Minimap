/** Veröffentlichen bei Azure DevOps (azure-devops/11): Prüfungen vor dem Anlegen, kein zweiter und kein fremder PR. */
import { describe, expect, it } from 'vitest'
import { connection, environment, head, other, row, setup } from './pull-request-writing.testutil'

const published = { value: { platform: { kind: 'azure-devops', number: 12, draft: true, head } } }

describe('Veröffentlichen', () => {
  it('vergleicht Spitzen, sucht einen offenen PR, prüft zuletzt das Konto und legt dann an', async () => {
    const { azure, writes, order, publish } = setup()
    expect(await publish()).toMatchObject(published)
    expect(order).toEqual(['tip feature/csv', 'tip main', 'search', 'account', 'create'])
    const page = { status: 'active', skip: 0, between: { source: 'feature/csv', target: 'main' } }
    const signal = expect.any(AbortSignal)
    const at = { connection: { ...connection, repository: 'app' }, repository: 'app' }
    expect(azure.pullRequests).toHaveBeenCalledExactlyOnceWith(at.connection, 'app', page, signal)
    const input = { source: 'feature/csv', target: 'main', title: 'CSV', description: 'Text' }
    expect(writes.create).toHaveBeenCalledExactlyOnceWith(at, input, signal)
  })
  it('fragt den Dienst nicht bei fremdem Repository, ohne Konto, ohne Titel und mit zu langem Text', async () => {
    const { order, publish } = setup()
    expect(await publish({ repository: 'nordlicht/Nordlicht App/anderes' })).toEqual({ reason: 'forbidden' })
    expect(await publish({ account: '' })).toEqual({ reason: 'forbidden' })
    expect(await publish({ title: ' ' })).toEqual({ reason: 'invalid' })
    expect(await publish({ description: 'x'.repeat(4001) })).toEqual({ reason: 'too-long' })
    expect(await publish({ title: 'x'.repeat(401) })).toEqual({ reason: 'title-too-long' })
    expect(order).toEqual([])
    expect(await publish({ title: 'x'.repeat(400) })).toMatchObject(published)
  })
  it.each([
    ['ein anderer Commit am Branch', { 'feature/csv': other, main: row.head! }],
    ['ein weitergewandertes Ziel', { 'feature/csv': head, main: other }],
    ['ein Branch, der dort fehlt', { 'feature/csv': '', main: other }]
  ])('legt nichts an: %s', async (_name, tips) => {
    const { service, writes, publish } = setup()
    service.tips = tips
    expect(await publish()).toEqual({ reason: 'stale' })
    expect(writes.create).not.toHaveBeenCalled()
  })
  it('legt nichts an mit anderem Konto, ohne Verbindung oder nach einer gescheiterten Suche', async () => {
    const { azure, place, writes, publish } = setup()
    azure.pullRequests.mockResolvedValueOnce({ reason: 'timeout' })
    expect(await publish()).toEqual({ reason: 'timeout' })
    azure.pullRequests.mockResolvedValueOnce({ value: Array.from({ length: 100 }, () => row) })
    expect(await publish()).toEqual({ reason: 'unavailable' })
    azure.account.mockResolvedValueOnce({ value: { id: 'jemand', name: 'Kim' } })
    expect(await publish()).toEqual({ reason: 'forbidden' })
    place.confirmed = undefined
    expect(await publish()).toEqual({ reason: 'not-connected' })
    expect(writes.create).not.toHaveBeenCalled()
  })
})

describe('Ein PR zu denselben Branches', () => {
  const draft = { ...row, draft: true }
  it('ist der eigene Entwurf nach einer verlorenen Antwort: gekoppelt statt noch einmal angelegt', async () => {
    const { writes, service, publish } = setup()
    writes.create.mockImplementationOnce(async () => {
      service.open = [draft]
      return { reason: 'maybe-written' }
    })
    expect(await publish()).toEqual({ reason: 'maybe-written' })
    // Ein neuer Dienst nach einem Neustart weiß davon nichts und findet ihn trotzdem.
    const restarted = setup()
    restarted.service.open = service.open
    expect(await restarted.publish()).toMatchObject(published)
    expect(restarted.writes.create).not.toHaveBeenCalled()
  })
  it.each([
    ['von jemand anderem', { author: { id: 'jemand', name: 'Kim' } }],
    ['schon kein Entwurf mehr', { draft: false }],
    ['bei einem anderen Commit', { head: other }],
    ['mit anderem Titel', { title: 'CSV-Export' }],
    ['mit anderer Beschreibung', { description: 'Text ' }],
    ['ohne Beschreibung', { description: '' }]
  ])('wird nie übernommen: %s', async (_name, more) => {
    const { writes, service, publish } = setup()
    service.open = [{ ...draft, ...more }]
    expect(await publish()).toEqual({ reason: 'conflict' })
    expect(writes.create).not.toHaveBeenCalled()
  })
  it('wird an der ganzen Beschreibung erkannt: Die Suche nennt nur ihre ersten 400 Zeichen', async () => {
    const description = 'Zeile\r\n'.repeat(100)
    const listed = { ...draft, description: description.slice(0, 400) }
    for (const [text, expected] of [
      [description, published],
      [description + 'mehr', { reason: 'conflict' }]
    ] as const) {
      const { azure, writes, service, publish } = setup()
      service.open = [listed]
      azure.pullRequest.mockResolvedValue({ value: { ...listed, description: text } })
      expect(await publish({ description })).toMatchObject(expected)
      expect(writes.create).not.toHaveBeenCalled()
    }
    const empty = setup()
    empty.service.open = [{ ...draft, description: '' }]
    expect(await empty.publish({ description: '' })).toMatchObject(published)
  })
  it('wird nicht übernommen, wenn er sich nicht lesen lässt', async () => {
    const { azure, writes, service, publish } = setup()
    service.open = [draft]
    azure.pullRequest.mockResolvedValue({ reason: 'timeout' })
    expect(await publish()).toEqual({ reason: 'timeout' })
    expect(writes.create).not.toHaveBeenCalled()
  })
  it('zählt nicht aus einem Fork, einem anderen Repository oder zwischen anderen Branches', async () => {
    const { writes, service, publish } = setup()
    service.open = [
      { ...draft, fork: true },
      { ...draft, repository: 'anderes' },
      { ...draft, source: 'refs/heads/feature/csv-2' },
      { ...draft, target: 'refs/heads/release' }
    ]
    expect(await publish()).toMatchObject(published)
    expect(writes.create).toHaveBeenCalledOnce()
  })
  it('entsteht zwischen Suche und Anlegen: nachgelesen nach derselben Regel', async () => {
    for (const [author, expected] of [
      ['ich', published],
      ['jemand', { reason: 'conflict' }]
    ] as const) {
      const { writes, service, publish } = setup()
      writes.create.mockImplementationOnce(async () => {
        service.open = [{ ...draft, author: { id: author, name: 'Kim' } }]
        return { reason: 'exists' }
      })
      expect(await publish()).toMatchObject(expected)
      expect(writes.create).toHaveBeenCalledOnce()
    }
    const { writes, publish } = setup()
    writes.create.mockResolvedValueOnce({ reason: 'exists' })
    expect(await publish()).toEqual({ reason: 'conflict' })
  })
})

describe('Ausgang des Anlegens', () => {
  it('ist unbekannt, wenn der Aufruf wirft oder die Antwort einen anderen PR nennt', async () => {
    const { writes, publish } = setup()
    writes.create.mockRejectedValueOnce(new Error('weg'))
    expect(await publish()).toEqual({ reason: 'maybe-written' })
    writes.create.mockResolvedValueOnce({ value: { ...row, draft: true, target: 'refs/heads/release' } })
    expect(await publish()).toEqual({ reason: 'maybe-written' })
  })
  it('gibt eine sichere Ablehnung weiter', async () => {
    const { writes, publish } = setup()
    writes.create.mockResolvedValueOnce({ reason: 'not-found-or-denied' })
    expect(await publish()).toEqual({ reason: 'not-found-or-denied' })
  })
})

it('nennt das Konto mit Kennung für die Rückfrage, ohne Mailadresse', async () => {
  const { azure, place, source } = setup()
  const account = () => source.account({ environment, call: 'c' })
  expect(await account()).toEqual({ value: { login: 'Kim', account: 'ich' } })
  azure.account.mockResolvedValueOnce({ value: { id: '0123456789', name: 'kim@example.invalid' } })
  expect(await account()).toEqual({ value: { login: '01234567…', account: '0123456789' } })
  azure.account.mockResolvedValueOnce({ reason: 'signed-out' })
  expect(await account()).toEqual({ reason: 'signed-out' })
  place.confirmed = undefined
  expect(await account()).toEqual({ reason: 'not-connected' })
})
