import { contract } from '../../../src/shared/contract'
import { pullRequests } from '../../../src/shared/contract/pull-requests'
import type { FakeTransport } from '../../support/fake-transport'
import type { PluginSample } from '../plugin-samples'

// Ohne persönliches Projektziel steht der normale Umgebungsordner zur Verfügung.
function empty({ answer }: Pick<FakeTransport, 'answer'>) {
  if ('pullRequests' in contract) answer(pullRequests.personal, () => ({ reason: 'unsupported' }))
  if ('pullRequests' in contract) answer(pullRequests.claims, () => [])
  if ('pullRequests' in contract)
    answer(pullRequests.list, () => ({
      value: { items: [], invalid: 0, revision: 0, login: null, syncedAt: null }
    }))
}
export const sample: PluginSample = { plugin: 'pull-requests', sample: empty, defaults: empty }
