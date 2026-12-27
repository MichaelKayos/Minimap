/** Pull Requests aus Azure DevOps (azure-devops/06): Felder nach der Tabelle im Plan, und wann kein Aufruf hinausgeht. */
import { describe, expect, it } from 'vitest'
import { createAzurePullRequests } from '@src/main/azure-devops'
import type { AzureDevOps, AzurePullRequest } from '@src/main/ports/azure-devops'
import { absolutePath } from '@src/shared/brands'
import { fakeAzureDevOps, fakeAzureWrites } from '@tests/fakes/azure-devops'

const environment = absolutePath('/repo')
const connection = { organization: 'nordlicht', project: 'Nordlicht App' }
const URL = 'https://dev.azure.com/nordlicht/Nordlicht%20App/_git/app'
const me = { id: 'ich', name: 'Kim Nord' }
const row = (number: number, more: Partial<AzurePullRequest> = {}): AzurePullRequest => ({
  number,
  title: 'CSV',
  description: 'Kurz',
  status: 'active',
  draft: false,
  source: 'refs/heads/feature/csv',
  target: 'refs/heads/main',
  head: 'a'.repeat(40),
  author: { id: 'andere', name: 'Alex Süd' },
  reviewers: [],
  labels: [],
  repository: 'app',
  project: 'Nordlicht App',
  fork: false,
  ...more
})

function setup(rows: AzurePullRequest[] = [], origin: string | undefined = URL, confirmed = true) {
  const azure = fakeAzureDevOps()
  azure.pullRequests.mockImplementation(async (_connection, _repository, { status, skip }) => ({
    value: rows.filter((one) => one.status === status).slice(skip, skip + 100)
  }))
  azure.pullRequest.mockImplementation(async (_connection, number) => {
    const found = rows.find((one) => one.number === number)
    return found ? { value: found } : { reason: 'not-found-or-denied' }
  })
  azure.pullRequestThreads.mockResolvedValue({ value: [] })
  azure.branchTip.mockResolvedValue({ value: 'b'.repeat(40) })
  azure.account.mockResolvedValue({ value: me })
  const source = createAzurePullRequests({
    azure,
    writes: fakeAzureWrites(),
    readOrigin: async () => origin,
    confirmed: async () => (confirmed ? { connection } : undefined)
  })
  const list = async (numbers: number[] = []) => {
    const answer = await source.list({ environment, call: 'c', numbers })
    if ('reason' in answer) throw Error(answer.reason)
    return answer.value
  }
  const inspect = async (number: number) => {
    const answer = await source.inspect({ environment, call: 'c', number })
    if ('reason' in answer) throw Error(answer.reason)
    return answer.value
  }
  return { azure, source, list, inspect }
}
const said = (open: boolean, name: string, text: string) => ({
  id: 1,
  open,
  root: 1,
  comments: [{ id: 1, author: { id: name, name }, text }]
})
const called = (azure: AzureDevOps) =>
  Object.values(azure).some((method) => (method as unknown as { mock: { calls: unknown[] } }).mock.calls.length > 0)

describe('Pull Requests aus Azure DevOps', () => {
  it('liest offene und die letzten 200 abgeschlossenen, ohne PRs eines anderen Repositorys', async () => {
    const closed = Array.from({ length: 350 }, (_, index) =>
      row(1000 + index, {
        status: index % 2 ? 'completed' : 'abandoned',
        closedAt: new Date(index * 1000).toISOString()
      })
    )
    const { list } = setup([row(1), row(2, { repository: 'anderes' }), row(3, { project: 'Fremd' }), ...closed])
    const { items, login } = await list()
    expect(login).toBe('Kim Nord')
    expect(items.filter((pr) => !pr.closed).map((pr) => pr.platform?.number)).toEqual([1])
    const numbers = items.filter((pr) => pr.closed).map((pr) => pr.platform?.number ?? 0)
    expect(numbers).toHaveLength(200)
    expect(Math.min(...numbers)).toBe(1150)
    expect(items[0]).toMatchObject({
      branch: 'feature/csv',
      base: 'main',
      local: false,
      platform: {
        kind: 'azure-devops',
        repository: 'nordlicht/Nordlicht App/app',
        url: 'https://dev.azure.com/nordlicht/Nordlicht%20App/_git/app/pullrequest/1'
      }
    })
    expect(new Set(items.map((pr) => pr.id)).size).toBe(items.length)
  })

  it('liest einen gekoppelten PR einzeln nach, der in der Liste fehlt', async () => {
    const { azure, list } = setup([row(1)])
    azure.pullRequest.mockResolvedValue({ value: row(7, { status: 'completed' }) })
    const { items } = await list([1, 7])
    expect(azure.pullRequest.mock.calls.map(([, number]) => number)).toEqual([7])
    expect(items.map((pr) => [pr.platform?.number, pr.merged])).toEqual([
      [1, false],
      [7, true]
    ])
  })

  it('liest auch einen PR nach, der hinter den letzten 200 abgeschlossenen steht', async () => {
    const closedAt = (n: number) => new Date(2026, 0, 1, 0, n).toISOString()
    const rows = Array.from({ length: 230 }, (_, n) =>
      row(n + 1, { status: 'completed', closedAt: closedAt(n) })
    ).reverse()
    const { azure, list } = setup(rows)
    expect((await list()).items).toHaveLength(200)
    const { items } = await list([3])
    expect(items.map((pr) => pr.platform?.number)).toContain(3)
    expect(azure.pullRequest).toHaveBeenCalledOnce()
  })
  it('nennt die Zeit nur bei einem Merge, und nur eine lesbare', async () => {
    const closedAt = '2026-12-24T10:00:00.1234567Z'
    const { list } = setup([
      row(1, { status: 'completed', closedAt }),
      row(2, { status: 'abandoned', closedAt }),
      row(3, { status: 'completed', closedAt: 'gestern' }),
      row(4, { status: 'completed' })
    ])
    const { items } = await list()
    const times = Object.fromEntries(items.map((pr) => [pr.platform?.number, pr.mergedAt]))
    expect(times).toEqual({ 1: '2026-12-24T10:00:00.123Z', 2: undefined, 3: undefined, 4: undefined })
  })
  it('meldet den Grund, wenn das Nachlesen scheitert; ein gelöschter PR fehlt nur', async () => {
    const { azure, source, list } = setup([row(1)])
    expect((await list([7])).items).toHaveLength(1)
    azure.pullRequest.mockResolvedValue({ reason: 'timeout' })
    expect(await source.list({ environment, call: 'c', numbers: [7] })).toEqual({ reason: 'timeout' })
  })
  it('zeigt Namen, wie sie sind, und einen Strich statt einer Mailadresse', async () => {
    const { azure, inspect } = setup([row(1, { author: { id: 'x', name: 'Kim Nord [Contoso] <Extern>' } })])
    const comment = (name: string) => said(true, name, 'Hallo')
    azure.pullRequestThreads.mockResolvedValue({ value: [comment('Jo [Contoso]'), comment('jo@example.invalid')] })
    const { pr, messages } = await inspect(1)
    expect(pr.platform?.author).toBe('Kim Nord [Contoso] <Extern>')
    expect(messages).toEqual([
      { author: 'Jo [Contoso]', body: 'Hallo' },
      { author: '–', body: 'Hallo' }
    ])
  })

  it('nennt zu einem Kommentar an einer Datei die Stelle', async () => {
    const { azure, inspect } = setup([row(1)])
    azure.pullRequestThreads.mockResolvedValue({ value: [{ ...said(true, 'Kim', 'Hier'), place: 'src/a.ts:7' }] })
    expect((await inspect(1)).messages).toEqual([{ author: 'Kim', body: 'Hier', place: 'src/a.ts:7' }])
  })
  it('nennt in der Rückfrage ein Konto ohne brauchbaren Namen mit dem Anfang seiner Kennung', async () => {
    const { azure, inspect, list } = setup([row(1, { head: 'a'.repeat(40), author: { id: 'x', name: 'Alex' } })])
    const id = '1a2b3c4d-0000-4000-8000-000000000000'
    azure.account.mockResolvedValue({ value: { id, name: 'kim@example.invalid' } })
    const { pr, login, discussion } = await inspect(1)
    expect(discussion).toMatchObject({ login: '1a2b3c4d…', account: id })
    expect([login, pr.platform?.own, (await list()).login]).toEqual(['–', false, '–'])
    azure.account.mockResolvedValue({ value: { id: 'kimnordlicht@example.invalid', name: '' } })
    expect((await inspect(1)).discussion?.login).toBe('–')
  })

  it('übersetzt Zustand, Labels, Stimmen und Threads nach der Tabelle „Felder“', async () => {
    const labels = ['stage:design', 'blocked']
    const reviewers = [
      { id: 'ich', vote: 0 },
      { id: 'x', vote: -5 }
    ]
    const { azure, list, inspect } = setup([
      row(1, { labels, reviewers, draft: true }),
      row(2, { status: 'completed', author: me }),
      row(3, { status: 'abandoned' })
    ])
    const { items } = await list()
    const [open, completed, abandoned] = [1, 2, 3].map((n) => items.find((pr) => pr.platform?.number === n)!)
    const signals = { ci: 'unknown', requested: true, changesRequested: true, unresolved: 0, partial: true }
    expect(open).toMatchObject({ stage: 'design', blockers: ['blocked'], assignees: [], merged: false, closed: false })
    expect(open?.platform).toMatchObject({ draft: true, labels, own: false, signals })
    expect(completed).toMatchObject({ merged: true, closed: true, platform: { own: true } })
    expect(completed?.platform).not.toHaveProperty('signals')
    expect(abandoned).toMatchObject({ merged: false, closed: true })
    azure.pullRequestThreads.mockResolvedValue({
      value: [said(true, 'Alex Süd', 'Bitte ändern'), said(false, 'Kim Nord', 'Erledigt')]
    })
    const details = await inspect(1)
    expect(details.pr.platform?.signals).toMatchObject({ unresolved: 1, partial: false })
    expect(details.messages).toEqual([
      { author: 'Alex Süd', body: 'Bitte ändern' },
      { author: 'Kim Nord', body: 'Erledigt' }
    ])
  })

  it('nimmt als Basis die Spitze des Ziels, bei abgeschlossenen den Stand beim Abschluss', async () => {
    const { azure, inspect } = setup([row(1), row(2, { status: 'completed', mergedInto: 'c'.repeat(40) })])
    expect((await inspect(1)).base).toBe('b'.repeat(40))
    expect(azure.branchTip.mock.calls[0]?.[2]).toBe('main')
    expect((await inspect(2)).base).toBe('c'.repeat(40))
    expect(azure.branchTip).toHaveBeenCalledOnce()
  })

  it.each([
    ['ohne bestätigte Verbindung', URL, false, 'not-connected'],
    ['bei einem anderen Projekt', URL.replace('Nordlicht%20App', 'Fremd'), true, 'other-project'],
    ['bei GitHub', 'https://github.com/nordlicht/app.git', true, 'other-project'],
    ['ohne origin', '', true, 'other-project'],
    ['mit @ am Anfang des Repositorys', URL.replace('_git/app', '_git/%40geheim.txt'), true, 'other-project'],
    ['mit / im Repository', URL.replace('_git/app', '_git/a%2Fb'), true, 'other-project'],
    ['mit einem Steuerzeichen im Repository', URL.replace('_git/app', '_git/a%0Ab'), true, 'other-project']
  ])('ruft %s nichts ab und nennt den Grund', async (_name, origin, confirmed, reason) => {
    const { azure, source } = setup([row(1)], origin, confirmed)
    expect(await source.list({ environment, call: 'c', numbers: [1] })).toEqual({ reason })
    expect(await source.inspect({ environment, call: 'c', number: 1 })).toEqual({ reason })
    expect(called(azure)).toBe(false)
  })

  it('zeigt keine Mailadresse, auch wenn sie als Name kommt', async () => {
    const mail = 'alex@example.invalid'
    const { azure, source } = setup([row(1, { author: { id: 'x', name: mail } })])
    azure.account.mockResolvedValue({ value: { id: 'ich', name: mail } })
    azure.pullRequestThreads.mockResolvedValue({ value: [said(true, mail, 'Hallo')] })
    const answers = [
      await source.list({ environment, call: 'c', numbers: [] }),
      await source.inspect({ environment, call: 'c', number: 1 })
    ]
    expect(answers.every((answer) => 'value' in answer)).toBe(true)
    expect(JSON.stringify(answers)).not.toContain('example.invalid')
  })

  it('ohne ermitteltes Konto bleibt die Liste, und das Konto fehlt', async () => {
    const { azure, list } = setup([row(1)])
    azure.account.mockResolvedValue({ reason: 'unavailable' })
    const { items, login } = await list()
    expect(login).toBeNull()
    expect(items[0]?.platform).not.toHaveProperty('own')
  })

  it('gibt den Grund eines Abrufs weiter', async () => {
    const { azure, source } = setup([row(1)])
    azure.pullRequests.mockResolvedValue({ reason: 'signed-out' })
    expect(await source.list({ environment, call: 'c', numbers: [] })).toEqual({ reason: 'signed-out' })
    azure.pullRequestThreads.mockResolvedValue({ reason: 'timeout' })
    expect(await source.inspect({ environment, call: 'c', number: 1 })).toEqual({ reason: 'timeout' })
  })

  it('beendet nur den genannten Aufruf, mit der Erweiterung alle', async () => {
    const { azure, source } = setup([row(1)])
    azure.pullRequest.mockImplementation(
      (_connection, _number, signal) =>
        new Promise((resolve) => signal.addEventListener('abort', () => resolve({ reason: 'cancelled' })))
    )
    const first = source.inspect({ environment, call: 'eins', number: 1 })
    const second = source.inspect({ environment, call: 'zwei', number: 1 })
    await expect.poll(() => azure.pullRequest.mock.calls.length).toBe(2)
    await source.cancel({ call: 'eins' })
    expect(await first).toEqual({ reason: 'cancelled' })
    expect(azure.pullRequest.mock.calls[1]?.[2].aborted).toBe(false)
    source.dispose()
    expect(await second).toEqual({ reason: 'cancelled' })
  })
})
