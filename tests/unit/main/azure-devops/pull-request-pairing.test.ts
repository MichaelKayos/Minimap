/** Koppeln mit Azure DevOps durch alle Schichten (azure-devops/10): Dienst, echtes Git, Datensatz; `az` ist gefälscht. */
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { ok } from '../pull-requests/repo'
import { AZURE, REPOSITORY, setup, testFolder } from './pull-request-layers.testutil'

vi.setConfig({ testTimeout: 120_000, hookTimeout: 60_000 })

it('koppelt und löst wieder; lokale Zuweisungen bleiben, und im Datensatz steht kein Name vom Dienst', async () => {
  const { remote, record, item, pair } = await setup()
  ok(await remote(pair))
  const text = await record()
  expect(text).toContain('schema_version: 4')
  expect(text).toMatch(/azure_devops:\n {2}repository: Nordlicht\/app\/app\n {2}number: 12\n {2}state: open/)
  expect(text).not.toMatch(/Alex|dev\.azure\.com|\bich\b/)
  expect(await item()).toMatchObject({
    assignees: ['Kim', 'Rae'],
    platform: { kind: 'azure-devops', number: 12, url: 'https://dev.azure.com/Nordlicht/app/_git/app/pullrequest/12' }
  })
  ok(await remote({ op: 'unpair', repository: REPOSITORY, number: 12 }))
  expect(await record()).toContain('schema_version: 3')
  expect(await record()).not.toContain('azure_devops')
  expect(await item()).toMatchObject({ assignees: ['Kim', 'Rae'], platform: null })
})
it('koppelt keinen Fork und keinen veralteten Stand; der Datensatz bleibt, wie er ist', async () => {
  const { azure, remote, record, pair } = await setup()
  const before = await record()
  expect(await remote({ ...pair, head: 'c'.repeat(40) })).toEqual({ reason: 'stale' })
  expect(azure.pullRequest).not.toHaveBeenCalled()
  const answer = await azure.pullRequest({} as never, 12, new AbortController().signal)
  if ('reason' in answer) throw Error(answer.reason)
  azure.pullRequest.mockResolvedValue({ value: { ...answer.value, fork: true } })
  expect(await remote(pair)).toEqual({ reason: 'forbidden' })
  expect(await record()).toBe(before)
})
it('kommentiert mit den Angaben der Rückfrage und holt die Beschreibung in den Datensatz', async () => {
  const { root, id, service, writes, remote, record, pair } = await setup()
  ok(await remote(pair))
  const { discussion } = ok(await service.inspect(root, id))
  expect(discussion).toMatchObject({ repository: REPOSITORY, login: 'Kim', account: 'ich', description: 'Fern' })
  const { description: previous, threads: _threads, ...version } = discussion!
  writes.comment.mockImplementation(async (_at, text) => ({ value: { author: 'ich', text } }))
  ok(await remote({ ...version, op: 'comment', body: 'Hallo', reply: null }))
  expect(writes.comment).toHaveBeenCalledOnce()
  expect(await remote({ ...version, op: 'push', previous, local: 'veraltet' })).toEqual({ reason: 'stale' })
  ok(await remote({ ...version, op: 'pull', previous, local: 'Lokal' }))
  expect(await record()).toContain('\nFern\n')
  expect(await record()).toContain('schema_version: 4')
})
it('gibt einen unbekannten Ausgang bis zum Aufrufer weiter', async () => {
  const { parts, writes, remote, pair, version } = await setup()
  ok(await remote(pair))
  const comment = { ...version, op: 'comment', body: 'Hallo', reply: null } as const
  writes.comment.mockResolvedValueOnce({ reason: 'maybe-written' })
  expect(await remote(comment)).toEqual({ reason: 'maybe-written' })
  writes.comment.mockRejectedValueOnce(new Error('weg'))
  expect(await remote(comment)).toEqual({ reason: 'maybe-written' })
  // Geschrieben, aber danach scheitert der eigene Stand.
  writes.comment.mockImplementationOnce(async (_at, text) => {
    vi.spyOn(parts.prProfile.records, 'change').mockImplementationOnce(() => {
      throw Error('Platte voll')
    })
    return { value: { author: 'ich', text } }
  })
  expect(await remote(comment)).toEqual({ reason: 'maybe-written' })
})

it('fragt bei fremdem origin oder unbestätigtem Projekt nichts, bleibt gekoppelt und mergt nicht lokal', async () => {
  const setting = await setup()
  const { port, root, id, git, service, place, change, remote, record, item, calls, pair, version, merge } = setting
  ok(await remote(pair))
  const [before, main, asked] = [await record(), await git('rev-parse', 'main'), calls()]
  for (const [origin, connection] of [
    ['https://dev.azure.com/nordlicht/App/_git/anderes', place.connection],
    ['https://github.com/x/y.git', place.connection],
    [AZURE, undefined]
  ] as const) {
    await git('remote', 'set-url', 'origin', origin)
    place.connection = connection
    await service.inspect(root, id)
    expect(await remote({ ...version, op: 'comment', body: 'Hallo', reply: null }), origin).toHaveProperty('reason')
    expect(await change(merge)).toEqual({ reason: 'unapproved' })
    // Auch am Dienst vorbei, also ohne die Prüfung der Freigabe.
    for (const repository of [REPOSITORY, 'x/y'])
      expect(await port.run(root, (await item())!, { ...merge, repository, login: 'Kim' })).toHaveProperty('reason')
    expect(await change({ ...merge, kind: 'integrated' })).toEqual({ reason: 'blocked' })
    expect((await item())?.platform?.kind).toBe('azure-devops')
  }
  expect(calls()).toBe(asked)
  expect(await git('rev-parse', 'main')).toBe(main)
  expect(await record()).toBe(before)
})
it('hält einen Datensatz mit bösartigen Angaben für ungültig: kein Aufruf, kein lokaler Merge', async () => {
  const { root, git, service, file, change, remote, record, calls, pair, merge } = await setup()
  ok(await remote(pair))
  const text = await record()
  const [main, asked] = [await git('rev-parse', 'main'), calls()]
  for (const [from, to] of [
    ['repository: Nordlicht/app/app', 'repository: "Nordlicht/app/@geheim.txt"'],
    ['repository: Nordlicht/app/app', 'repository: https://evil.example/app'],
    ['number: 12', 'number: --output=x']
  ] as const) {
    expect(text).toContain(from)
    await writeFile(file, text.replace(from, to))
    expect(ok(await service.list(root))).toMatchObject({ items: [], invalid: 1 })
    expect(await change(merge)).toEqual({ reason: 'missing' })
  }
  expect(await git('rev-parse', 'main')).toBe(main)
  expect(calls()).toBe(asked)
})
it.each(['älteren', 'unlesbaren'] as const)(
  'hält eine ältere Kopie neben einem unlesbaren Datensatz für einen Konflikt, geöffnet mit dem %s',
  async (opened) => {
    const { parts, git, service, remote, record, commit, pair, file, worktree, id } = await setup()
    const old = absolutePath(join(testFolder(), 'alt'))
    await git('worktree', 'add', '-q', '-b', 'alt', old, 'feature/csv')
    const list = parts.git.nativeFolders.list
    parts.git.nativeFolders.list = async (env) => {
      const known = await list(env)
      return 'value' in known ? { value: [...known.value, { key: old, path: old, busy: false }] } : known
    }
    ok(await remote(pair))
    await writeFile(file, (await record()).replace('schema_version: 4', 'schema_version: 5'))
    const version = { id, head: await commit(), base: pair.base }
    const main = await git('rev-parse', 'main')
    const at = opened === 'älteren' ? old : absolutePath(worktree)
    for (const kind of ['approve', 'merge', 'publish'] as const) {
      const { revision } = ok(await service.list(at))
      expect(await service.change(at, revision, { ...version, kind }), kind).toEqual({ reason: 'conflict' })
    }
    expect(await git('rev-parse', 'main')).toBe(main)
  }
)
