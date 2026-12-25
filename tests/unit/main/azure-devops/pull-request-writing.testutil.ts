/** Aufbau für Veröffentlichen und Merge bei Azure DevOps (azure-devops/11): der Dienst als Speicher, Aufrufe in Folge. */
import { vi } from 'vitest'
import { createAzurePullRequests } from '@src/main/azure-devops'
import type { AzurePullRequest } from '@src/main/ports/azure-devops'
import { absolutePath } from '@src/shared/brands'
import { fakeAzureDevOps, fakeAzureWrites } from '@tests/fakes/azure-devops'

export const environment = absolutePath('/repo')
export const connection = { organization: 'nordlicht', project: 'Nordlicht App' }
export const head = 'a'.repeat(40)
export const base = 'b'.repeat(40)
export const other = 'c'.repeat(40)
const ORIGIN = 'https://dev.azure.com/nordlicht/Nordlicht%20App/_git/app'
const REPOSITORY = 'nordlicht/Nordlicht App/app'
export const row: AzurePullRequest = {
  number: 12,
  title: 'CSV',
  description: 'Text',
  status: 'active',
  draft: false,
  source: 'refs/heads/feature/csv',
  target: 'refs/heads/main',
  head,
  mergeCommit: 'd'.repeat(40),
  mergeStatus: 'succeeded',
  author: { id: 'ich', name: 'Kim' },
  reviewers: [],
  labels: [],
  repository: 'app',
  project: 'Nordlicht App',
  fork: false
}
const at = { repository: REPOSITORY, head, base, branch: 'feature/csv', target: 'main', account: 'ich' }
export const publishing = { ...at, title: 'CSV', description: 'Text' }
export const merging = { ...at, number: 12, strategy: 'squash' as const }

export function setup(more: Partial<AzurePullRequest> = {}) {
  const azure = fakeAzureDevOps()
  const writes = fakeAzureWrites()
  /** Was der Dienst gerade hat; `open` ist die Antwort der Suche nach den Branches. */
  const service = {
    row: { ...row, ...more },
    open: [] as AzurePullRequest[],
    tips: { 'feature/csv': head, main: base }
  }
  const order: string[] = []
  const pause = vi.fn(async () => undefined)
  /** Die Uhr des Nachlesens; nur Warten und langsame Abrufe rücken sie vor. */
  const clock = { now: 0 }
  const log = (name: string) => void order.push(name)
  azure.pullRequest.mockImplementation(async (_at, number) => {
    log('pr')
    return { value: { ...(service.open.find((one) => one.number === number) ?? service.row) } }
  })
  azure.pullRequests.mockImplementation(async () => (log('search'), { value: service.open }))
  azure.branchTip.mockImplementation(async (_at, _repository, branch) => {
    log('tip ' + branch)
    return { value: Object.entries(service.tips).find(([name]) => name === branch)?.[1] ?? null }
  })
  azure.account.mockImplementation(async () => (log('account'), { value: { id: 'ich', name: 'Kim' } }))
  azure.pullRequestPolicies.mockImplementation(async () => {
    log('checks')
    return { value: [{ name: 'Build', status: 'approved', required: true }] }
  })
  azure.pullRequestRuns.mockResolvedValue({ value: [] })
  azure.pullRequestStatuses.mockResolvedValue({ value: [] })
  writes.create.mockImplementation(async (_at, { title }) => {
    log('create')
    service.open = [{ ...row, draft: true, title }]
    return { value: service.open[0]! }
  })
  writes.complete.mockImplementation(async () => {
    log('complete')
    service.row = { ...service.row, status: 'completed' }
    return { value: { ...service.row, status: 'active', mergeStatus: 'queued' } }
  })
  const place: { origin: string; confirmed: typeof connection | undefined } = { origin: ORIGIN, confirmed: connection }
  const source = createAzurePullRequests({
    azure,
    writes,
    pause: async (ms) => {
      clock.now += ms
      await pause()
    },
    now: () => clock.now,
    readOrigin: async () => place.origin,
    confirmed: async () => place.confirmed && { connection: place.confirmed }
  })
  const publish = (input: Partial<typeof publishing> = {}) =>
    source.publish({ environment, call: 'c', request: { ...publishing, ...input } })
  const merge = (input: Partial<typeof merging> = {}) =>
    source.merge({ environment, call: 'c', request: { ...merging, ...input } })
  return { azure, writes, service, order, pause, clock, place, source, publish, merge }
}
