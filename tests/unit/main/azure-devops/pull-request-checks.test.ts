/** Checks eines Azure-PRs (azure-devops/07): jede Zeile der Tabelle im Plan, veraltete Läufe, unvollständige Antworten. */
import { describe, expect, it } from 'vitest'
import { readChecks } from '@src/main/azure-devops/pull-request-checks'
import type { AzurePolicy, AzurePullRequest, AzureRun, AzureStatus } from '@src/main/ports/azure-devops'
import { allPassed } from '@src/shared/pr-checks'
import { fakeAzureDevOps } from '@tests/fakes/azure-devops'

const NOW = 'm2'
const OLD = 'm1'
const pr: AzurePullRequest = {
  number: 12,
  title: 'CSV',
  description: '',
  status: 'active',
  draft: false,
  source: 'refs/heads/feature/csv',
  target: 'refs/heads/main',
  mergeCommit: NOW,
  author: { id: 'x', name: 'Alex' },
  reviewers: [],
  labels: [],
  repository: 'app',
  fork: false,
  repositoryId: 'r1'
}
const policy = (status: string, more: Partial<AzurePolicy> = {}): AzurePolicy => ({
  name: 'Policy',
  status,
  required: true,
  ...more
})
const run = (id: number, result: string | undefined, more: Partial<AzureRun> = {}): AzureRun => ({
  id,
  pipeline: { id: 1, name: 'Build' },
  status: 'completed',
  result,
  commit: NOW,
  ...more
})
const status = (id: number, state: string, more: Partial<AzureStatus> = {}): AzureStatus => ({
  id,
  name: 'sonar/gate',
  state,
  ...more
})

interface Given {
  policies?: AzurePolicy[]
  runs?: AzureRun[]
  statuses?: AzureStatus[]
  iteration?: number | null
}
function setup({ policies = [], runs = [], statuses = [], iteration = null }: Given) {
  const azure = fakeAzureDevOps()
  azure.pullRequestPolicies.mockResolvedValue({ value: policies })
  azure.pullRequestRuns.mockResolvedValue({ value: runs })
  azure.pullRequestStatuses.mockResolvedValue({ value: statuses })
  azure.pullRequestIteration.mockResolvedValue({ value: iteration })
  const read = (of = pr) =>
    readChecks(
      azure,
      { organization: 'nordlicht', project: 'App', repository: 'app' },
      of,
      new AbortController().signal
    )
  return { azure, read }
}
const states = async (given: Given, of = pr) => (await setup(given).read(of)).items.map(({ state }) => state)

describe('Checks eines Azure-PRs', () => {
  it.each([
    ['approved', 'passed'],
    ['rejected', 'failed'],
    ['broken', 'failed'],
    ['queued', 'running'],
    ['running', 'running'],
    ['notApplicable', 'not-applicable'],
    ['neu', 'unknown'],
    ['constructor', 'unknown'],
    ['', 'unknown']
  ])('Policy „%s“ ist „%s“', async (given, expected) => {
    expect(await states({ policies: [policy(given)] })).toEqual([expected])
  })
  it.each([
    ['completed', 'succeeded', 'passed'],
    ['completed', 'failed', 'failed'],
    ['completed', 'partiallySucceeded', 'failed'],
    ['completed', 'canceled', 'failed'],
    ['completed', 'none', 'unknown'],
    ['completed', undefined, 'unknown'],
    ['inProgress', undefined, 'running'],
    ['notStarted', undefined, 'running'],
    ['postponed', undefined, 'running'],
    ['cancelling', undefined, 'running'],
    ['none', 'succeeded', 'unknown']
  ])('Lauf „%s“ mit „%s“ ist „%s“', async (at, result, expected) => {
    expect(await states({ runs: [run(1, result, { status: at })] })).toEqual([expected])
  })
  it.each([
    ['succeeded', 'passed'],
    ['failed', 'failed'],
    ['error', 'failed'],
    ['pending', 'running'],
    ['notApplicable', 'not-applicable'],
    ['notSet', 'unknown']
  ])('externer Status „%s“ ist „%s“', async (given, expected) => {
    expect(await states({ statuses: [status(1, given)] })).toEqual([expected])
  })

  it('zählt je Pipeline nur den neuesten Lauf zum jetzigen Merge-Commit', async () => {
    const lint = { id: 2, name: 'Lint' }
    const runs = [
      run(5, 'failed', { commit: OLD }),
      run(4, 'succeeded'),
      run(3, 'failed'),
      run(9, 'succeeded', { pipeline: lint, commit: OLD })
    ]
    const { items } = await setup({ runs }).read()
    expect(items).toEqual([
      { name: 'Build', state: 'passed' },
      { name: 'Lint', state: 'stale' }
    ])
    expect(allPassed(items)).toBe(false)
    expect(await states({ runs: [run(1, 'succeeded')] }, { ...pr, mergeCommit: undefined })).toEqual(['unknown'])
  })
  it('zeigt Policy und Lauf desselben Builds einmal; bestanden nur, wenn beide es sind', async () => {
    const build = policy('approved', { name: 'Pflicht-Build', runId: 4 })
    const one = (runs: AzureRun[]) => setup({ policies: [build], runs }).read()
    expect((await one([run(4, 'succeeded')])).items).toEqual([
      { name: 'Pflicht-Build', state: 'passed', required: true }
    ])
    expect((await one([run(4, 'succeeded', { commit: OLD })])).items).toMatchObject([{ state: 'stale' }])
    expect((await one([run(5, 'failed'), run(4, 'succeeded')])).items).toMatchObject([{ state: 'failed' }])
    expect((await one([])).items).toMatchObject([{ state: 'passed' }])
  })
  it('lässt Läufe eines anderen Repositorys mit derselben Nummer weg', async () => {
    const runs = [run(1, 'failed', { repositoryId: 'fremd' }), run(2, 'succeeded', { repositoryId: 'r1' })]
    expect(await states({ runs })).toEqual(['passed'])
  })
  it('nimmt je externem Status die letzte Meldung, und nur für den letzten Push', async () => {
    const statuses = [status(1, 'failed', { iteration: 2 }), status(3, 'succeeded', { iteration: 2 })]
    expect(await states({ statuses, iteration: 2 })).toEqual(['passed'])
    expect(await states({ statuses, iteration: 3 })).toEqual(['stale'])
    const { azure, read } = setup({ statuses: [status(1, 'succeeded')] })
    expect((await read()).complete).toBe(true)
    expect(azure.pullRequestIteration).not.toHaveBeenCalled()
  })
  it('gilt nie als vollständig, wenn eine Antwort fehlt oder abgeschnitten ist', async () => {
    const given = { policies: [policy('approved')], statuses: [status(1, 'succeeded', { iteration: 1 })], iteration: 1 }
    expect(await setup(given).read()).toMatchObject({ complete: true })
    for (const method of [
      'pullRequestPolicies',
      'pullRequestRuns',
      'pullRequestStatuses',
      'pullRequestIteration'
    ] as const) {
      const { azure, read } = setup(given)
      azure[method].mockResolvedValue({ reason: 'timeout' })
      expect((await read()).complete, method).toBe(false)
    }
    const runs = (length: number) => Array.from({ length }, (_, index) => run(index, 'succeeded'))
    expect((await setup({ runs: runs(300) }).read()).complete).toBe(true)
    expect((await setup({ runs: runs(1000) }).read()).complete).toBe(false)
  })
})
