import { describe, expect, it } from 'vitest'
import { azureDevOpsPlugin } from '@src/shared/plugins/azure-devops'
import { azureDevOpsWithContract } from '@src/shared/plugins/azure-devops/contract'
import { RIBBON_AREAS, pluginRibbonAreas } from '@src/shared/ribbon-areas'

describe('Daten der Kern-Erweiterung Azure DevOps (azure-devops/02)', () => {
  it('steht mit eigener Seite im Ribbon neben den Pull Requests', () => {
    const area = pluginRibbonAreas.find(({ id }) => id === 'azure-devops')
    expect(area).toMatchObject({ page: 'azureDevOps', overview: true })
    // Als Text: Die Probe „Entfernen“ prüft die Typen auch ohne die Erweiterung der Pull Requests.
    const order: readonly string[] = RIBBON_AREAS
    expect(order.indexOf('azure-devops')).toBe(order.indexOf('pull-requests') + 1)
  })

  it('hat feste Kanäle und nur lesende oder eigene Vorgänge', () => {
    const channels = Object.values(azureDevOpsWithContract.contract.azureDevOps).map(({ channel }) => channel)
    expect(channels).toEqual([
      'azure-devops.state',
      'azure-devops.connect',
      'azure-devops.cancel',
      'azure-devops.disconnect',
      'azure-devops.backlog',
      'azure-devops.items',
      'azure-devops.teams',
      'azure-devops.choose-team',
      'azure-devops.watch',
      'azure-devops.unwatch',
      'azure-devops.fetch',
      'azure-devops.answer-overwrite',
      'azure-devops.cancel-fetch',
      'azure-devops.backlog-changed'
    ])
    expect(azureDevOpsPlugin.events).toEqual([])
  })
})
