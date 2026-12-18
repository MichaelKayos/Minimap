import * as v from 'valibot'
import { offerRequest, providerOffer, providerTarget } from '../sessions/provider-offer'
import { none, request } from './define'
import { preferencesReply, savePreferences, executableAction, executableReply } from '../provider-settings'

export const providers = {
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
