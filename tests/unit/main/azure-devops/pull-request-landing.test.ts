/** Veröffentlichen und Merge bei Azure DevOps durch alle Schichten (azure-devops/11): Dienst, echtes Git, Datensatz. */
import { describe, expect, it, vi } from 'vitest'
import { createPullRequests } from '@src/main/pull-requests'
import { ok } from '../pull-requests/repo'
import { REPOSITORY, setup } from './pull-request-layers.testutil'

vi.setConfig({ testTimeout: 120_000, hookTimeout: 60_000 })
const account = { repository: REPOSITORY, login: 'Kim', account: 'ich' }
type Setting = Awaited<ReturnType<typeof setup>>

async function rowOf({ azure }: Setting) {
  const answer = await azure.pullRequest({} as never, 12, new AbortController().signal)
  if ('reason' in answer) throw Error(answer.reason)
  return { ...answer.value, mergeStatus: 'succeeded' }
}

describe('Merge eines gekoppelten PRs', () => {
  /** Gekoppelt, beim Dienst auf demselben Commit, Checks bestanden, freigegeben. */
  async function approved() {
    const setting = await setup()
    const { azure, change, remote, commit, pair, id, git, record } = setting
    ok(await remote(pair))
    const head = await commit()
    const row = { ...(await rowOf(setting)), head }
    azure.pullRequest.mockResolvedValue({ value: row })
    azure.pullRequestPolicies.mockResolvedValue({ value: [{ name: 'Build', status: 'approved', required: true }] })
    azure.pullRequestRuns.mockResolvedValue({ value: [] })
    azure.pullRequestStatuses.mockResolvedValue({ value: [] })
    azure.branchTip.mockImplementation(async (_at, _repository, branch) => ({
      value: branch === 'main' ? pair.base : head
    }))
    ok(await change({ kind: 'approve', id, head, base: pair.base }))
    const merge = { kind: 'merge', id, head, base: pair.base, strategy: 'merge', ...account } as const
    const [main, before] = [await git('rev-parse', 'main'), await record()]
    return { ...setting, row, merge, main, before }
  }

  it('gilt erst mit „completed“ und steht dann mit Zeit im Datensatz; lokal ändert sich main nicht', async () => {
    const { azure, writes, row, merge, change, item, record, git, main, before } = await approved()
    const accepted = { ...row, mergeStatus: 'queued' }
    writes.complete.mockImplementation(async () => {
      azure.pullRequest.mockResolvedValue({ value: accepted })
      return { value: accepted }
    })
    expect(await change(merge)).toEqual({ reason: 'merge-pending' })
    expect(await record()).toBe(before)
    expect((await item())?.merged).toBe(false)
    azure.pullRequest.mockResolvedValue({ value: { ...row, status: 'completed' } })
    ok(await change(merge))
    expect(writes.complete).toHaveBeenCalledOnce()
    expect(await item()).toMatchObject({ merged: true, closed: true })
    expect(await record()).toMatch(/schema_version: 4[^]*state: merged[^]*merged_at: 20/)
    expect(await git('rev-parse', 'main')).toBe(main)
  })
  it('speichert nach einem unbekannten Ausgang nichts und liest nach einem Neustart zuerst nach', async () => {
    const { azure, writes, open, root, row, merge, change, record, before } = await approved()
    writes.complete.mockResolvedValueOnce({ reason: 'maybe-written' })
    expect(await change(merge)).toEqual({ reason: 'maybe-written' })
    expect(await record()).toBe(before)
    azure.pullRequest.mockResolvedValue({ value: { ...row, status: 'completed' } })
    const restarted = open()
    const { revision } = ok(await restarted.list(root))
    expect(ok(await restarted.change(root, revision, merge)).items[0]).toMatchObject({ merged: true })
    expect(writes.complete).toHaveBeenCalledOnce()
  })
  it('klingt nicht wie „nicht gemergt“, wenn danach das Profil scheitert', async () => {
    const { parts, writes, row, merge, change } = await approved()
    writes.complete.mockImplementationOnce(async () => {
      vi.spyOn(parts.prProfile.records, 'change').mockImplementationOnce(() => {
        throw Error('Platte voll')
      })
      return { value: { ...row, status: 'completed' } }
    })
    expect(await change(merge)).toEqual({ reason: 'maybe-written' })
  })
  const cases: [string, (setting: Awaited<ReturnType<typeof approved>>) => unknown, string][] = [
    ['bei abgeschalteter Erweiterung', ({ place }) => (place.off = true), 'switched-off'],
    ['ohne Verbindung', ({ place }) => (place.connection = undefined), 'not-connected'],
    ['bei anderem origin', ({ git }) => git('remote', 'set-url', 'origin', 'https://github.com/x/y.git'), 'forbidden'],
    ['ohne origin', ({ git }) => git('remote', 'remove', 'origin'), 'forbidden'],
    [
      'bei einem Konflikt',
      ({ azure, row }) => azure.pullRequest.mockResolvedValue({ value: { ...row, mergeStatus: 'conflicts' } }),
      'conflict'
    ],
    ['nach einer Ablehnung', ({ writes }) => writes.complete.mockResolvedValue({ reason: 'blocked' }), 'blocked'],
    ['wenn der Dienst fehlt', ({ azure }) => azure.pullRequest.mockResolvedValue({ reason: 'timeout' }), 'timeout'],
    ['wenn das Lesen wirft', ({ azure }) => azure.pullRequest.mockRejectedValue(new Error('weg')), 'unavailable'],
    ['wenn das Schreiben wirft', ({ writes }) => writes.complete.mockRejectedValue(new Error('weg')), 'maybe-written']
  ]
  it.each(cases)('geht nie ersatzweise lokal: %s', async (_name, arrange, reason) => {
    const setting = await approved()
    await arrange(setting)
    const { change, merge, git, main, record, before, item } = setting
    expect(await change(merge)).toEqual({ reason })
    expect(await change({ kind: 'integrated', id: merge.id, head: merge.head, base: merge.base })).toEqual({
      reason: 'blocked'
    })
    expect(await git('rev-parse', 'main')).toBe(main)
    expect(await record()).toBe(before)
    expect(await item()).toMatchObject({ merged: false, platform: { kind: 'azure-devops' } })
  })
})

describe('Veröffentlichen eines lokalen PRs', () => {
  async function pushed() {
    const setting = await setup()
    const { azure, pair, id, record } = setting
    const { head, base } = pair
    const row = { ...(await rowOf(setting)), description: 'Lokal', draft: true, author: { id: 'ich', name: 'Kim' } }
    azure.branchTip.mockImplementation(async (_at, _repository, branch) => ({ value: branch === 'main' ? base : head }))
    azure.pullRequests.mockResolvedValue({ value: [] })
    return {
      ...setting,
      row,
      publish: { kind: 'publish', id, head, base, ...account } as const,
      before: await record()
    }
  }

  it('nennt vorher Konto und Kennung und koppelt danach den Entwurf', async () => {
    const { root, id, service, writes, change, record, item, row, publish } = await pushed()
    expect(ok(await service.inspect(root, id))).toMatchObject(account)
    writes.create.mockResolvedValue({ value: row })
    ok(await change(publish))
    expect(writes.create.mock.calls[0]?.[1]).toMatchObject({ title: 'CSV', description: 'Lokal' })
    expect(await record()).toMatch(/schema_version: 4[^]*repository: nordlicht\/App\/app\n {2}number: 12/)
    expect(await item()).toMatchObject({ platform: { kind: 'azure-devops', number: 12, draft: true } })
  })
  it('legt nach einer verlorenen Antwort und einem Neustart keinen zweiten PR an', async () => {
    const { azure, writes, open, root, change, record, before, row, publish } = await pushed()
    writes.create.mockImplementationOnce(async () => {
      azure.pullRequests.mockResolvedValue({ value: [row] })
      azure.pullRequest.mockResolvedValue({ value: row })
      return { reason: 'maybe-written' }
    })
    expect(await change(publish)).toEqual({ reason: 'maybe-written' })
    expect(await record()).toBe(before)
    const restarted = open()
    const { revision } = ok(await restarted.list(root))
    ok(await restarted.change(root, revision, publish))
    expect(writes.create).toHaveBeenCalledOnce()
    expect(await record()).toContain('number: 12')
  })
  it('klingt nicht wie „nicht angelegt“, wenn danach der Datensatz nicht zu schreiben ist', async () => {
    const { parts, port, root, row, writes, publish } = await pushed()
    writes.create.mockResolvedValue({ value: row })
    const files = { ...parts.files, writeText: async () => ({ reason: 'locked' }) as never }
    const service = createPullRequests({ ...parts, files, ports: { pullRequestGit: port } })
    const { revision } = ok(await service.list(root))
    expect(await service.change(root, revision, publish)).toEqual({ reason: 'maybe-written' })
  })
})
