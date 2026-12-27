import * as v from 'valibot'
import { providerQuota, quotaRequest } from '../provider-quota'
import { offerRequest, providerOffer } from '../sessions/provider-offer'
import { instanceId, providerTarget } from '../sessions/provider-target'
import { none, request } from './define'
import { preferencesReply, savePreferences, executableAction, executableReply } from '../provider-settings'

export const providers = {
  quotaIds: request('providers.quota-ids', { in: none, out: v.array(instanceId), reads: true }),
  quota: request('providers.quota', { in: quotaRequest, out: providerQuota, reads: true }),
  preferences: request('providers.preferences', { in: none, out: preferencesReply, reads: true }),
  savePreferences: request('providers.save-preferences', { in: savePreferences, out: preferencesReply }),
  remember: request('providers.remember', { in: providerTarget, out: preferencesReply }),
  executable: request('providers.executable', { in: executableAction, out: executableReply }),
  targets: request('providers.targets', {
    in: v.optional(v.literal('all')),
    out: v.array(providerTarget),
    reads: true
  }),
  offer: request('providers.offer', { in: offerRequest, out: providerOffer, reads: true })
}
