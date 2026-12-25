/** Die Plattform aus einer Erweiterung (azure-devops/06): Anbieter je Aufruf, Abbruch und Einzelheiten. */
import { expect, it, vi } from 'vitest'
import { sourcePlatform } from '@src/main/pull-requests'
import { absolutePath } from '@src/shared/brands'
import type { ImplOf } from '@src/shared/capabilities'
import type { PrInspection, PullRequest } from '@src/shared/pull-requests'

type Source = ImplOf<'pull-request-source', 'main'>
const root = absolutePath('/repo')
const repository = 'nordlicht/App/app'
const head = 'a'.repeat(40)
const base = 'b'.repeat(40)
const pr: PullRequest = {
  id: 'eins',
  title: 'CSV',
  description: 'Der volle Text',
  stage: null,
  assignees: [],
  branch: 'feature/csv',
  base: 'main',
  worktree: null,
  contextId: null,
  platform: { kind: 'azure-devops', number: 12, url: '', draft: false, head, labels: [], author: 'Alex', repository },
  merged: false,
  closed: false,
  blockers: [],
  tickets: [],
  favorite: false,
  notes: [],
  approval: null,
  local: false
}
const local: PrInspection = { head, base, dirty: true, diff: '+a', commits: ['a'], checks: [], comments: [] }

const passed = { name: 'Build', state: 'passed', required: true } as const
const checks = { items: [passed], complete: true }

function setup() {
  const provider = {
    list: vi.fn<Source['list']>(async () => ({ value: { items: [pr], login: null } })),
    inspect: vi.fn<Source['inspect']>(async () => ({
      value: { pr, base, messages: [{ author: 'Alex', body: 'Gut' }], login: 'Kim', checks }
    })),
    pair: vi.fn<Source['pair']>(async () => ({ value: pr })),
    interact: vi.fn<Source['interact']>(async () => ({ value: null })),
    account: vi.fn<Source['account']>(async () => ({ value: { login: 'Kim', account: 'ich' } })),
    publish: vi.fn<Source['publish']>(async () => ({ value: pr })),
    merge: vi.fn<Source['merge']>(async () => ({ value: null })),
    cancel: vi.fn<Source['cancel']>(async () => ({ value: undefined }))
  }
  const current: { source: Source | undefined } = { source: provider }
  return { provider, current, platform: sourcePlatform(() => current.source, root) }
}

it('fragt den Anbieter bei jedem Aufruf neu; ist die Erweiterung aus, steht das als Grund da', async () => {
  const { provider, current, platform } = setup()
  expect(await platform.list(repository)).toEqual({ value: { items: [pr], login: null } })
  current.source = undefined
  expect(await platform.list(repository)).toEqual({ reason: 'switched-off' })
  expect(await platform.inspect(repository, pr)).toEqual({ reason: 'switched-off' })
  expect(provider.list).toHaveBeenCalledOnce()
  expect(provider.inspect).not.toHaveBeenCalled()
})
it('erkennt nur ein Repository von Azure DevOps', () => {
  const { platform } = setup()
  expect(platform.repositoryOf('https://dev.azure.com/nordlicht/App/_git/app')).toBe(repository)
  expect(platform.repositoryOf('https://github.com/nordlicht/app')).toBeUndefined()
})
it('beendet beim Anbieter genau den eigenen Aufruf', async () => {
  const { provider, platform } = setup()
  provider.list.mockImplementation(() => new Promise(() => {}))
  const stop = new AbortController()
  void platform.list(repository, stop.signal, [7])
  const call = provider.list.mock.calls[0]?.[0]
  expect(call).toMatchObject({ environment: root, numbers: [7] })
  stop.abort()
  expect(provider.cancel).toHaveBeenCalledExactlyOnceWith({ call: call?.call })
  expect(await platform.list(repository, stop.signal)).toEqual({ reason: 'cancelled' })
  expect(provider.list).toHaveBeenCalledOnce()
})
it('nennt ohne lokale Commits den fehlenden Diff und bringt die volle Beschreibung', async () => {
  const { platform } = setup()
  expect(await platform.inspect(repository, pr)).toMatchObject({
    value: { head, base, description: 'Der volle Text', comments: ['Alex · Gut'], diff: '', diffMissing: true }
  })
})
it('behält den lokalen Vergleich und nennt den Grund, wenn die Plattform fehlt; ein Abbruch bleibt einer', async () => {
  const { provider, current, platform } = setup()
  provider.inspect.mockResolvedValueOnce({ reason: 'signed-out' })
  expect(await platform.inspect(repository, pr, local)).toEqual({ value: { ...local, remoteProblem: 'signed-out' } })
  provider.inspect.mockResolvedValueOnce({ reason: 'cancelled' })
  expect(await platform.inspect(repository, pr, local)).toEqual({ reason: 'cancelled' })
  current.source = undefined
  expect(await platform.inspect(repository, pr, local)).toEqual({ value: { ...local, remoteProblem: 'switched-off' } })
})
it('ergänzt den lokalen Vergleich nur beim selben Stand', async () => {
  const { platform } = setup()
  const same = await platform.inspect(repository, pr, local)
  expect(same).toMatchObject({ value: { dirty: true, diff: '+a', comments: ['Alex · Gut'], login: 'Kim' } })
  expect(same).not.toHaveProperty('value.diffMissing')
  const moved = { ...local, head: 'c'.repeat(40) }
  expect(await platform.inspect(repository, pr, moved)).toEqual({ value: { ...moved, remoteProblem: 'differs' } })
})
it('nennt Checks und ob sie bestanden sind; unvollständig gelesen ist das unbekannt', async () => {
  const { provider, platform } = setup()
  expect(await platform.inspect(repository, pr)).toMatchObject({ value: { checks: [passed], checksPassed: true } })
  const answer = { pr, base, messages: [], login: null }
  provider.inspect.mockResolvedValueOnce({ value: { ...answer, checks: { items: [passed], complete: false } } })
  const partial = await platform.inspect(repository, pr)
  expect(partial).toMatchObject({ value: { checks: [passed] } })
  expect(partial).not.toHaveProperty('value.checksPassed')
  provider.inspect.mockResolvedValueOnce({ value: { ...answer, checks: { items: [], complete: true } } })
  expect(await platform.inspect(repository, pr)).toMatchObject({ value: { checks: [], checksPassed: false } })
})
it('fragt nichts für einen PR eines anderen Repositorys', async () => {
  const { provider, platform } = setup()
  expect(await platform.inspect('anders/App/app', pr)).toEqual({ reason: 'stale' })
  expect(provider.inspect).not.toHaveBeenCalled()
})
it('gibt offene Threads und den Stand der Checks für die Liste mit', async () => {
  const { provider, platform } = setup()
  const signals = { ci: 'unknown', requested: false, changesRequested: false, unresolved: 2, partial: false } as const
  const known = { ...pr, platform: { ...pr.platform!, signals } }
  const failed = { ...passed, state: 'failed' } as const
  for (const [given, ci] of [
    [checks, 'passed'],
    [{ items: [failed], complete: false }, 'failed'],
    [{ items: [{ ...passed, state: 'running' as const }], complete: true }, 'pending'],
    [{ items: [passed], complete: false }, 'unknown'],
    [{ items: [], complete: true }, 'unknown']
  ] as const) {
    const answer = { pr: known, base, messages: [], login: null, checks: { ...given, items: [...given.items] } }
    provider.inspect.mockResolvedValueOnce({ value: answer })
    expect(await platform.inspect(repository, pr)).toMatchObject({ value: { signals: { unresolved: 2, ci } } })
  }
})
const version = { repository, number: 12, login: 'Kim', account: 'ich', head }
const comment = { ...version, op: 'comment', body: 'Hallo', reply: null } as const
const push = { ...version, op: 'push', previous: 'Fern', local: pr.description } as const
it('nennt das Repository der Rückfrage wie origin, auch wenn die Verbindung es anders schreibt', async () => {
  const { provider, platform } = setup()
  const { login, account } = version
  const discussion = { ...version, login, account, repository: 'Nordlicht/app/app', description: '', threads: [] }
  provider.inspect.mockResolvedValueOnce({ value: { pr, base, messages: [], login: 'Kim', checks, discussion } })
  expect(await platform.inspect(repository, pr)).toMatchObject({
    value: { discussion: { repository, account: 'ich' } }
  })
})
it('koppelt mit Branch und Ziel des lokalen PRs und behält dessen Angaben', async () => {
  const { provider, platform } = setup()
  const own = { ...pr, id: 'lokal', title: 'Eigener', assignees: ['Kim'], platform: null, local: true, approval: 'x' }
  const request = { op: 'pair', repository, number: 12, head, base } as const
  expect(await platform.pair(own, request)).toEqual({ value: { ...own, platform: pr.platform, approval: null } })
  expect(provider.pair.mock.calls[0]?.[0]).toMatchObject({
    environment: root,
    request,
    branch: pr.branch,
    base: 'main'
  })
  provider.pair.mockResolvedValueOnce({ reason: 'forbidden' })
  expect(await platform.pair(own, request)).toEqual({ reason: 'forbidden' })
  expect(await platform.pair({ ...own, base: null }, request)).toEqual({ reason: 'invalid' })
})
it('überträgt die Beschreibung nur beim bestätigten lokalen Text', async () => {
  const { provider, platform } = setup()
  const own = { ...pr, local: true, approval: 'x' }
  expect(await platform.interact(pr, push)).toEqual({ reason: 'stale' })
  expect(await platform.interact(own, { ...push, local: 'älter' })).toEqual({ reason: 'stale' })
  expect(provider.interact).not.toHaveBeenCalled()
  expect(await platform.interact(own, push)).toEqual({ value: own })
  expect(await platform.interact(own, { ...push, op: 'pull' })).toEqual({
    value: { ...own, description: 'Fern', approval: null }
  })
  expect(await platform.interact(pr, comment)).toEqual({ value: pr })
})
it('nennt den Ausgang unbekannt, wenn der Anbieter beim Schreiben wirft oder ihn so nennt', async () => {
  const { provider, current, platform } = setup()
  const own = { ...pr, local: true }
  provider.interact.mockResolvedValueOnce({ reason: 'maybe-written' })
  expect(await platform.interact(pr, comment)).toEqual({ reason: 'maybe-written' })
  provider.interact.mockRejectedValue(new Error('weg'))
  expect(await platform.interact(pr, comment)).toEqual({ reason: 'maybe-written' })
  expect(await platform.interact(own, push)).toEqual({ reason: 'maybe-written' })
  expect(await platform.interact(own, { ...push, op: 'pull' })).toEqual({ reason: 'unavailable' })
  current.source = undefined
  expect(await platform.interact(pr, comment)).toEqual({ reason: 'switched-off' })
})
it('behält die Antwort, wenn die Erweiterung während des Schreibens ausgeht', async () => {
  const { provider, current, platform } = setup()
  provider.interact.mockImplementationOnce(async () => {
    current.source = undefined
    return { reason: 'maybe-written' }
  })
  expect(await platform.interact(pr, comment)).toEqual({ reason: 'maybe-written' })
})
const confirmed = { id: 'eins', head, base, repository, login: 'Kim', account: 'ich' }
const publish = { ...confirmed, kind: 'publish' } as const
const merge = { ...confirmed, kind: 'merge', strategy: 'merge' } as const
const own = { ...pr, id: 'lokal', platform: null, local: true, assignees: ['Kim'], approval: 'x' }

it('veröffentlicht mit den bestätigten Angaben und nennt das Repository wie origin', async () => {
  const { provider, platform } = setup()
  const shown = { ...pr, platform: { ...pr.platform!, repository: 'Nordlicht/app/app', draft: true } }
  provider.publish.mockResolvedValueOnce({ value: shown })
  expect(await platform.publish(repository, own, publish)).toEqual({
    value: { ...own, platform: { ...pr.platform, draft: true } }
  })
  const at = { repository, head, base, branch: pr.branch, target: 'main', account: 'ich' }
  const request = { ...at, title: 'CSV', description: own.description }
  expect(provider.publish).toHaveBeenCalledExactlyOnceWith({ environment: root, call: expect.any(String), request })
  expect(await platform.publish(repository, pr, publish)).toEqual({ reason: 'invalid' })
  const { account: _account, ...unnamed } = publish
  expect(await platform.publish(repository, own, unnamed)).toEqual({ reason: 'forbidden' })
  expect(provider.publish).toHaveBeenCalledOnce()
})
it('mergt nur den gekoppelten PR dieses Repositorys und gilt erst mit einem Wert als gemergt', async () => {
  const { provider, platform } = setup()
  expect(await platform.merge(repository, pr, merge)).toEqual({ value: { ...pr, merged: true, closed: true } })
  const at = { repository, head, base, branch: pr.branch, target: 'main', account: 'ich' }
  const request = { ...at, number: 12, strategy: 'merge' }
  expect(provider.merge).toHaveBeenCalledExactlyOnceWith({ environment: root, call: expect.any(String), request })
  provider.merge.mockResolvedValueOnce({ reason: 'merge-pending' })
  const { strategy: _strategy, ...plain } = merge
  expect(await platform.merge(repository, pr, plain)).toEqual({ reason: 'merge-pending' })
  expect(provider.merge.mock.calls[1]?.[0].request.strategy).toBe('squash')
  expect(await platform.merge('anders/App/app', pr, merge)).toEqual({ reason: 'stale' })
  expect(await platform.merge(repository, own, merge)).toEqual({ reason: 'stale' })
  expect(provider.merge).toHaveBeenCalledTimes(2)
})
it('nennt den Ausgang auch beim Veröffentlichen und beim Merge unbekannt, wenn der Anbieter wirft', async () => {
  const { provider, current, platform } = setup()
  provider.publish.mockRejectedValue(new Error('weg'))
  provider.merge.mockRejectedValue(new Error('weg'))
  expect(await platform.publish(repository, own, publish)).toEqual({ reason: 'maybe-written' })
  expect(await platform.merge(repository, pr, merge)).toEqual({ reason: 'maybe-written' })
  current.source = undefined
  expect(await platform.publish(repository, own, publish)).toEqual({ reason: 'switched-off' })
  expect(await platform.merge(repository, pr, merge)).toEqual({ reason: 'switched-off' })
  expect(await platform.account()).toEqual({ reason: 'switched-off' })
})
it('nennt Konto und Kennung, auch in den Einzelheiten eines gekoppelten PRs', async () => {
  const { provider, platform } = setup()
  expect(await platform.account()).toEqual({ value: { login: 'Kim', account: 'ich' } })
  const discussion = { ...version, login: '0123…', description: '', threads: [] }
  provider.inspect.mockResolvedValueOnce({ value: { pr, base, messages: [], login: '–', checks, discussion } })
  expect(await platform.inspect(repository, pr)).toMatchObject({ value: { login: '0123…', account: 'ich' } })
})
