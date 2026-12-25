/** Beide Ports von Azure DevOps aus einem Läufer (azure-devops/10): lesen und an Pull Requests schreiben. */
import type { AzureDevOps } from '../../ports/azure-devops'
import type { AzurePullRequestWrites } from '../../ports/azure-pull-request-writes'
import type { PlatformId } from '../../ports/host-platform'
import { azureCliWith } from './index'
import { azurePullRequestWrites } from './pull-request-writes'
import { createAzRunner, type AzRunner, type AzureCliOptions } from './runner'

interface PrivateFiles {
  file(name: string): string
}

export function azureCliPorts(system: PlatformId, options: Omit<AzureCliOptions, 'bodyFolder'>) {
  let runner: AzRunner | undefined
  const shared = (appFiles: PrivateFiles) =>
    (runner ??= createAzRunner(system, { ...options, bodyFolder: appFiles.file('azure-devops') }))
  return {
    azureDevOps: (appFiles: PrivateFiles): AzureDevOps => azureCliWith(shared(appFiles)),
    azurePullRequestWrites: (appFiles: PrivateFiles): AzurePullRequestWrites => azurePullRequestWrites(shared(appFiles))
  }
}
