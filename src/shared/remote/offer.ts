/** Was von einem Anbieter fürs Handy zur Wahl steht (remote-control/10): Modelle, Aufwand und zwei Berechtigungen. */
import { permittedNativeProfiles, type NativeCapabilities } from '../sessions/native-provider'
import { remoteProfiles, type RemoteProvider } from './index'

/** Was ein Start wählt; geprüft gegen das Angebot. */
export interface RemoteChoice {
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
  const profiles = remoteProfiles.filter((profile) => possible.includes(profile))
  if (!profiles.length || !permitted.models.length) return notOffered(id, 'unavailable')
  const models = permitted.models.map(({ id: model, efforts, defaultEffort }) => ({
    id: model,
    efforts: [...efforts],
    defaultEffort
  }))
  return { id, state: 'ready', models, profiles }
}

/** Ob die Wahl im Angebot steht. Ohne Aufwand gilt der des Anbieters. */
export function offers({ models, profiles }: RemoteProvider, { model, effort, profile }: RemoteChoice): boolean {
  const chosen = models.find(({ id }) => id === model)
  return !!chosen && profiles.includes(profile) && (effort === null || chosen.efforts.includes(effort))
}
