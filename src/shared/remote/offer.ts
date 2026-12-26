/** Was von einem Anbieter fürs Handy zur Wahl steht (remote-control/10): Modelle, Aufwand und die Berechtigungen, die engste zuerst. */
import { askingProfile, permittedNativeProfiles, type NativeCapabilities } from '../sessions/native-provider'
import type { RemoteAttached } from './images'
import type { RemoteProvider } from './index'

/** Was ein Start wählt; geprüft gegen das Angebot. */
export interface RemoteChoice extends RemoteAttached {
  model: string
  effort: string | null
  profile: RemoteProvider['profiles'][number]
}

export const notOffered = (id: string, state: 'signed-out' | 'unavailable'): RemoteProvider => ({
  id,
  state,
  models: [],
  profiles: []
})

/** Das Angebot aus dem, was die Regeln des Ordners vom Anbieter übrig lassen. */
export function offerOf(id: string, permitted: NativeCapabilities): RemoteProvider {
  const possible = permittedNativeProfiles(permitted)
  const profiles: RemoteProvider['profiles'] = []
  if (possible.includes('read-only')) profiles.push('read-only')
  if (possible.includes('approval'))
    profiles.push(...(askingProfile(permitted).shell ? (['ask-first', 'allow-all'] as const) : (['approval'] as const)))
  if (!profiles.length || !permitted.models.length) return notOffered(id, 'unavailable')
  const attaches = permitted.features.attachments === 'confirmed'
  const models = permitted.models.map(({ id: model, efforts, defaultEffort, images }) => ({
    id: model,
    efforts: [...efforts],
    defaultEffort,
    ...(images && attaches && { images: true as const })
  }))
  return { id, state: 'ready', models, profiles }
}

/** Das Recht des Laufs hinter der Wahl des Handys. */
export function runProfile(profile: RemoteChoice['profile']) {
  if (profile === 'ask-first' || profile === 'allow-all') return { profile: 'approval', shell: true } as const
  return { profile }
}

/** Ob die Wahl im Angebot steht, mit Bildern nur bei einem Modell, das sie liest. Ohne Aufwand gilt der des Anbieters. */
export function offers(
  { models, profiles }: RemoteProvider,
  { model, effort, profile, images }: RemoteChoice
): boolean {
  const chosen = models.find(({ id }) => id === model)
  if (images && !chosen?.images) return false
  return !!chosen && profiles.includes(profile) && (effort === null || chosen.efforts.includes(effort))
}
