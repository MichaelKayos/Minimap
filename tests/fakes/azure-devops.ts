/** Die Ports `AzureDevOps` und `AzurePullRequestWrites` für Unit-Tests. */
import { vi } from 'vitest'
import type { AzureDevOps } from '@src/main/ports/azure-devops'
import type { AzurePullRequestWrites } from '@src/main/ports/azure-pull-request-writes'

/** Ohne eigene Antwort fehlt `az`. */
export function fakeAzureDevOps() {
  const missing = async () => ({ reason: 'program-missing' }) as const
  return {
    project: vi.fn<AzureDevOps['project']>(missing),
    workItemTypes: vi.fn<AzureDevOps['workItemTypes']>(missing),
    openWorkItemIds: vi.fn<AzureDevOps['openWorkItemIds']>(missing),
    workItemTextFields: vi.fn<AzureDevOps['workItemTextFields']>(missing),
    workItems: vi.fn<AzureDevOps['workItems']>(missing),
    workItemStandings: vi.fn<AzureDevOps['workItemStandings']>(missing),
    teams: vi.fn<AzureDevOps['teams']>(missing),
    teamScope: vi.fn<AzureDevOps['teamScope']>(missing),
    pullRequests: vi.fn<AzureDevOps['pullRequests']>(missing),
    pullRequest: vi.fn<AzureDevOps['pullRequest']>(missing),
    pullRequestThreads: vi.fn<AzureDevOps['pullRequestThreads']>(missing),
    pullRequestPolicies: vi.fn<AzureDevOps['pullRequestPolicies']>(missing),
    pullRequestRuns: vi.fn<AzureDevOps['pullRequestRuns']>(missing),
    pullRequestStatuses: vi.fn<AzureDevOps['pullRequestStatuses']>(missing),
    pullRequestIteration: vi.fn<AzureDevOps['pullRequestIteration']>(missing),
    branchTip: vi.fn<AzureDevOps['branchTip']>(missing),
    account: vi.fn<AzureDevOps['account']>(missing)
  } satisfies AzureDevOps
}

/** Ohne eigene Antwort fehlt `az`: nichts geschrieben. */
export function fakeAzureWrites() {
  const missing = async () => ({ reason: 'program-missing' }) as const
  return {
    comment: vi.fn<AzurePullRequestWrites['comment']>(missing),
    reply: vi.fn<AzurePullRequestWrites['reply']>(missing),
    describe: vi.fn<AzurePullRequestWrites['describe']>(missing),
    create: vi.fn<AzurePullRequestWrites['create']>(missing),
    complete: vi.fn<AzurePullRequestWrites['complete']>(missing)
  } satisfies AzurePullRequestWrites
}
