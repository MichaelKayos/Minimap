/** Koppeln, Kommentieren und Beschreibung bei Azure DevOps (azure-devops/10): Prüfungen vor dem Schreiben und Ausgang. */
import { describe, expect, it } from 'vitest'
import { createAzurePullRequests } from '@src/main/azure-devops'
import type { AzurePullRequest, AzureThread } from '@src/main/ports/azure-devops'
import { absolutePath } from '@src/shared/brands'
import type { PrInteraction, PrPairing } from '@src/shared/pr-remote'
import { fakeAzureDevOps, fakeAzureWrites } from '@tests/fakes/azure-devops'

const environment = absolutePath('/repo')
const connection = { organization: 'nordlicht', project: 'Nordlicht App' }
const ORIGIN = 'https://dev.azure.com/nordlicht/Nordlicht%20App/_git/app'
const head = 'a'.repeat(40)
const base = 'b'.repeat(40)
const row: AzurePullRequest = {
  number: 12,
  title: 'CSV',
  description: 'Alt',
  status: 'active',
  draft: false,
  source: 'refs/heads/feature/csv',
  target: 'refs/heads/main',
  head,
  author: { id: 'andere', name: 'Alex Süd' },
  reviewers: [],
  labels: [],
  repository: 'app',
  project: 'Nordlicht App',
  fork: false
}
const version = { repository: 'nordlicht/Nordlicht App/app', number: 12, login: 'Kim', account: 'ich', head }
const comment = { ...version, op: 'comment', body: 'Bitte prüfen', reply: null } as const
const reply = { ...comment, reply: 5 } as const
const push = { ...version, op: 'push', previous: 'Alt', local: 'Neu' } as const
const pull = { ...push, op: 'pull' } as const
const pair: PrPairing = { op: 'pair', repository: version.repository, number: 12, head, base }
const said = (id: number, author: string, text: string) => ({ id, author: { id: author, name: 'Kim' }, text })
/** Der erste Kommentar ist der Anfang. */
const thread = (id: number, ...comments: AzureThread['comments']): AzureThread => ({
  id,
  open: true,
  root: comments[0]!.id,
  comments
})

function setup(more: Partial<AzurePullRequest> = {}, threads: AzureThread[] = [thread(5, said(3, 'andere', 'Frage'))]) {
  const azure = fakeAzureDevOps()
  const writes = fakeAzureWrites()
  const order: string[] = []
  const answering =
    <T>(name: string, value: T) =>
    async () => {
      order.push(name)
      return { value }
    }
  azure.pullRequest.mockImplementation(answering('pr', { ...row, ...more }))
  azure.pullRequestThreads.mockImplementation(answering('threads', threads))
  azure.branchTip.mockImplementation(answering('tip', base))
  azure.account.mockImplementation(answering('account', { id: 'ich', name: 'Kim' }))
  writes.comment.mockImplementation(async (_at, text) => {
    order.push('comment')
    return { value: { author: 'ich', text } }
  })
  writes.reply.mockImplementation(async (_at, _to, text) => {
    order.push('reply')
    return { value: { author: 'ich', text } }
  })
  writes.describe.mockImplementation(async (_at, text) => {
    order.push('describe')
    return { value: text }
  })
  const place: { origin: string; confirmed: typeof connection | undefined } = { origin: ORIGIN, confirmed: connection }
  const source = createAzurePullRequests({
    azure,
    writes,
    readOrigin: async () => place.origin,
    confirmed: async () => place.confirmed && { connection: place.confirmed }
  })
  const send = (request: PrInteraction) => source.interact({ environment, call: 'c', request })
  const link = (request = pair, branch = 'feature/csv', target = 'main') =>
    source.pair({ environment, call: 'c', request, branch, base: target })
  const written = () => order.filter((name) => ['comment', 'reply', 'describe'].includes(name))
  return { azure, writes, order, place, source, send, link, written }
}
const done = { value: null }

describe('Kommentar, Antwort und Beschreibung', () => {
  it('prüft PR und Threads, zuletzt das Konto, und schreibt dann', async () => {
    const at = { connection: { ...connection, repository: 'app' }, repository: 'app', number: 12 }
    const { writes, order, send } = setup()
    expect(await send(comment)).toEqual(done)
    expect(await send(reply)).toEqual(done)
    expect(await send(push)).toEqual(done)
    const before = ['pr', 'threads', 'account']
    expect(order).toEqual([...before, 'comment', ...before, 'reply', 'pr', 'account', 'describe'])
    const signal = expect.any(AbortSignal)
    expect(writes.comment).toHaveBeenCalledExactlyOnceWith(at, 'Bitte prüfen', signal)
    expect(writes.reply).toHaveBeenCalledExactlyOnceWith(at, { thread: 5, parent: 3 }, 'Bitte prüfen', signal)
    expect(writes.describe).toHaveBeenCalledExactlyOnceWith(at, 'Neu', signal)
  })
  it.each([comment, reply, push, pull])('lehnt ein anderes Konto mit demselben Namen ab ($op)', async (request) => {
    const { azure, send, written } = setup()
    azure.account.mockResolvedValue({ value: { id: 'jemand', name: 'Kim' } })
    expect(await send(request)).toEqual({ reason: 'forbidden' })
    azure.account.mockResolvedValue({ reason: 'signed-out' })
    expect(await send(request)).toEqual({ reason: 'signed-out' })
    expect(written()).toEqual([])
  })
  it('fragt ohne Kennung des Kontos und für ein anderes Repository den Dienst nicht', async () => {
    const { order, send } = setup()
    const { account: _account, ...unnamed } = comment
    expect(await send(unnamed)).toEqual({ reason: 'forbidden' })
    expect(await send({ ...comment, repository: 'nordlicht/Nordlicht App/anderes' })).toEqual({ reason: 'forbidden' })
    expect(await send({ ...comment, body: ' \n' })).toEqual({ reason: 'invalid' })
    expect(order).toEqual([])
  })
  it.each([comment, reply, push, pull])('schreibt nichts nach einem neuen Commit ($op)', async (request) => {
    const { send, written } = setup({ head: 'c'.repeat(40) })
    expect(await send(request)).toEqual({ reason: 'stale' })
    expect(written()).toEqual([])
  })
  it('schreibt nichts nach einer neuen Beschreibung und überschreibt auch beim Holen nichts', async () => {
    const { send, written } = setup({ description: 'Inzwischen anders' })
    expect(await send(push)).toEqual({ reason: 'conflict' })
    expect(await send(pull)).toEqual({ reason: 'conflict' })
    expect(written()).toEqual([])
  })
  it('hält einen neuen Kommentar nur am Anfang eines allgemeinen Threads für zugestellt', async () => {
    const own = said(4, 'ich', 'Bitte prüfen')
    const rootless = { ...thread(6, own), root: 1 }
    const onFile = { ...thread(7, own), place: 'src/a.ts:3' }
    const { send, written } = setup({}, [rootless, onFile])
    expect(await send(comment)).toEqual(done)
    expect(written()).toEqual(['comment'])
  })
  it('erkennt die eigene Antwort und antwortet auf den Anfang, auch wenn er gelöscht ist', async () => {
    const rootless = (...comments: AzureThread['comments']) => [{ ...thread(5, ...comments), root: 1 }]
    const there = setup({}, rootless(said(2, 'ich', 'Bitte prüfen')))
    expect(await there.send(reply)).toEqual(done)
    expect(there.written()).toEqual([])
    const { writes, send } = setup({}, rootless(said(2, 'andere', 'Bitte prüfen')))
    expect(await send(reply)).toEqual(done)
    expect(writes.reply.mock.calls[0]?.[1]).toEqual({ thread: 5, parent: 1 })
  })
  it('vergleicht die Beschreibung so, wie sie gezeigt wurde', async () => {
    const { source, send, written } = setup({ description: 'Zeile\r\nzwei\u200B' })
    const shown = await source.inspect({ environment, call: 'c', number: 12 })
    const previous = 'value' in shown ? shown.value.discussion?.description : undefined
    expect(previous).toBe('Zeile\nzwei')
    expect(await send({ ...push, previous: previous ?? '' })).toEqual(done)
    expect(written()).toEqual(['describe'])
  })
  it('nennt eine Beschreibung über 4000 Zeichen, bevor etwas hinausgeht; genau 4000 gehen', async () => {
    const { order, send, written } = setup()
    expect(await send({ ...push, local: 'ä'.repeat(4001) })).toEqual({ reason: 'too-long' })
    // Ein Zeichen aus zwei UTF-16-Einheiten zählt doppelt.
    expect(await send({ ...push, local: 'x'.repeat(3999) + '🙂' })).toEqual({ reason: 'too-long' })
    expect(order).toEqual([])
    expect(await send({ ...push, local: 'ä'.repeat(4000) })).toEqual(done)
    expect(written()).toEqual(['describe'])
  })
  it('nennt einen PR eines anderen Repositorys, einen fehlenden Thread und einen gescheiterten Abruf', async () => {
    const other = setup({ repository: 'anderes' })
    expect(await other.send(comment)).toEqual({ reason: 'not-found-or-denied' })
    const { azure, send, written } = setup()
    expect(await send({ ...reply, reply: 6 })).toEqual({ reason: 'missing' })
    azure.pullRequestThreads.mockResolvedValue({ reason: 'timeout' })
    expect(await send(comment)).toEqual({ reason: 'timeout' })
    azure.pullRequest.mockResolvedValue({ reason: 'timeout' })
    expect(await send(push)).toEqual({ reason: 'timeout' })
    expect([...written(), ...other.written()]).toEqual([])
  })
})

describe('Schon zugestellt', () => {
  const mine = 'Zeile\r\nzwei'
  const text = { body: 'Zeile\nzwei' }
  it('schreibt keinen zweiten Kommentar und keine zweite Antwort, auch bei anderen Zeilenenden', async () => {
    const { send, written } = setup({}, [
      thread(5, said(3, 'andere', 'Frage'), said(4, 'ich', mine)),
      thread(7, said(8, 'ich', mine))
    ])
    expect(await send({ ...comment, ...text })).toEqual(done)
    expect(await send({ ...reply, ...text })).toEqual(done)
    expect(written()).toEqual([])
  })
  it('zählt nur dasselbe Konto am selben Ort', async () => {
    const { send, written } = setup({}, [
      thread(5, said(3, 'ich', mine)),
      thread(6, said(9, 'andere', 'Frage'), said(10, 'ich', mine), said(11, 'andere', mine))
    ])
    expect(await send({ ...reply, ...text })).toEqual(done)
    const only = setup({}, [thread(6, said(9, 'andere', mine), said(10, 'ich', mine))])
    expect(await only.send({ ...comment, ...text })).toEqual(done)
    expect([...written(), ...only.written()]).toEqual(['reply', 'comment'])
  })
  it('sendet die Beschreibung nicht noch einmal, auch wenn die bestätigte alte nicht mehr dasteht', async () => {
    const { send, written } = setup({ description: 'Neu\r\nzwei' })
    expect(await send({ ...push, local: 'Neu\nzwei' })).toEqual(done)
    expect(written()).toEqual([])
  })
  it('findet nach einem unbekannten Ausgang den Text und schreibt nicht doppelt, auch mit neuem Dienst', async () => {
    const first = setup()
    first.writes.comment.mockResolvedValue({ reason: 'maybe-written' })
    expect(await first.send(comment)).toEqual({ reason: 'maybe-written' })
    const again = setup({}, [thread(9, said(1, 'ich', comment.body))])
    expect(await again.send(comment)).toEqual(done)
    expect(again.written()).toEqual([])
  })
})

describe('Unbekannter Ausgang', () => {
  it('gilt, wenn der Aufruf wirft oder die Antwort etwas anderes nennt', async () => {
    const { writes, send } = setup()
    const unknown = { reason: 'maybe-written' }
    writes.comment.mockRejectedValueOnce(new Error('weg'))
    expect(await send(comment)).toEqual(unknown)
    writes.comment.mockResolvedValueOnce({ value: { author: 'jemand', text: comment.body } })
    expect(await send(comment)).toEqual(unknown)
    writes.reply.mockResolvedValueOnce({ value: { author: 'ich', text: 'anders' } })
    expect(await send(reply)).toEqual(unknown)
    writes.describe.mockResolvedValueOnce({ value: 'anders' })
    expect(await send(push)).toEqual(unknown)
  })
  it('bleibt es, wenn die Erweiterung mitten im Schreiben endet', async () => {
    const { writes, source, send } = setup()
    writes.comment.mockImplementation(
      (_at, _text, signal) =>
        new Promise((resolve) => signal.addEventListener('abort', () => resolve({ reason: 'maybe-written' })))
    )
    const running = send(comment)
    await expect.poll(() => writes.comment.mock.calls.length).toBe(1)
    source.dispose()
    expect(await running).toEqual({ reason: 'maybe-written' })
  })
  it('verschweigt ein geglücktes Schreiben nicht, wenn der Abbruch danach kam', async () => {
    const { writes, source, send } = setup()
    writes.comment.mockImplementation(async (_at, text) => {
      source.dispose()
      return { value: { author: 'ich', text } }
    })
    expect(await send(comment)).toEqual(done)
  })
  it('gibt eine sichere Ablehnung weiter; ein Fehler vor dem Schreiben ist kein unbekannter Ausgang', async () => {
    const { azure, writes, send } = setup()
    writes.comment.mockResolvedValueOnce({ reason: 'not-found-or-denied' })
    expect(await send(comment)).toEqual({ reason: 'not-found-or-denied' })
    azure.account.mockRejectedValueOnce(new Error('weg'))
    expect(await send(comment)).toEqual({ reason: 'unavailable' })
  })
})

describe('Koppeln', () => {
  it('nennt den PR, wenn Branches und Commits passen', async () => {
    const { link, written } = setup()
    expect(await link()).toMatchObject({ value: { platform: { kind: 'azure-devops', number: 12, head } } })
    expect(written()).toEqual([])
  })
  it.each([
    ['aus einem Fork', { fork: true }, 'forbidden'],
    ['abgeschlossen', { status: 'completed' }, 'forbidden'],
    ['verworfen', { status: 'abandoned' }, 'forbidden'],
    ['mit anderem Commit', { head: 'c'.repeat(40) }, 'stale'],
    ['von einem anderen Branch', { source: 'refs/heads/anders' }, 'stale'],
    ['in ein anderes Ziel', { target: 'refs/heads/release' }, 'stale'],
    ['eines anderen Repositorys', { repository: 'anderes' }, 'not-found-or-denied']
  ] as const)('lehnt einen PR %s ab', async (_name, more, reason) => {
    expect(await setup(more).link()).toEqual({ reason })
  })
  it('lehnt ein weitergewandertes Ziel und ein anderes Repository ab', async () => {
    const { azure, order, link } = setup()
    expect(await link({ ...pair, repository: 'nordlicht/Nordlicht App/anderes' })).toEqual({ reason: 'forbidden' })
    expect(order).toEqual([])
    azure.branchTip.mockResolvedValue({ value: 'd'.repeat(40) })
    expect(await link()).toEqual({ reason: 'stale' })
  })
})

it('ruft ohne bestätigte Verbindung oder bei fremdem origin nichts auf', async () => {
  const { place, order, send, link } = setup()
  place.origin = ORIGIN.replace('Nordlicht%20App', 'Fremd')
  expect(await send(comment)).toEqual({ reason: 'other-project' })
  expect(await link()).toEqual({ reason: 'other-project' })
  place.confirmed = undefined
  expect(await send(push)).toEqual({ reason: 'not-connected' })
  expect(await link()).toEqual({ reason: 'not-connected' })
  expect(order).toEqual([])
})

describe('Was die Rückfrage nennt', () => {
  it('sind Konto mit Kennung, Commit, volle Beschreibung und die Threads', async () => {
    const { source } = setup({}, [thread(5, said(3, 'andere', 'Zeile\n**eins** ' + 'x'.repeat(200)))])
    const answer = await source.inspect({ environment, call: 'c', number: 12 })
    expect(answer).toMatchObject({
      value: { discussion: { ...version, description: 'Alt', threads: [{ id: 5 }] } }
    })
    const title = 'value' in answer ? answer.value.discussion?.threads[0]?.title : ''
    expect(title).toMatch(/^#5 · Kim · Zeile \*\*eins\*\* x+$/)
    expect(title?.length).toBe('#5 · Kim · '.length + 120)
  })
  it('fehlt, wenn eine Angabe die Grenzen verletzt; der PR bleibt lesbar', async () => {
    const { azure, source } = setup()
    azure.account.mockResolvedValue({ value: { id: 'ich', name: 'K'.repeat(600) } })
    const answer = await source.inspect({ environment, call: 'c', number: 12 })
    expect(answer).toHaveProperty('value.pr.title', 'CSV')
    expect(answer).not.toHaveProperty('value.discussion')
  })
  it('fehlt ohne ermitteltes Konto; ein Name, der eine Mailadresse ist, wird nicht gezeigt', async () => {
    const { azure, source } = setup()
    azure.account.mockResolvedValue({ value: { id: 'ich', name: 'kim@example.invalid' } })
    expect(await source.inspect({ environment, call: 'c', number: 12 })).toMatchObject({
      value: { discussion: { login: '–', account: 'ich' } }
    })
    azure.account.mockResolvedValue({ reason: 'unavailable' })
    expect(await source.inspect({ environment, call: 'c', number: 12 })).not.toHaveProperty('value.discussion')
  })
})
