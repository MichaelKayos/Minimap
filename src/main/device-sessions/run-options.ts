/**
 * Womit der nächste Lauf eines nativen Chats vom Handy beginnt: wie der letzte, nur nie unbeaufsichtigt und nie mit mehr
 * Zugriff, als am Rechner im Chatfeld gewählt ist (remote-control/545).
 */
import { askingProfile } from '../../shared/sessions/native-provider'
import { isUnattended, narrowerAccess } from '../../shared/sessions/native-values'
import { ownerOptions, type NativeSessions } from '../sessions'
import type { NativeItem } from './sources'

/** Im Lauf ohne Freigaben des Anbieters gibt es keine: Daran lässt sich vom Handy nichts anschließen. */
export async function optionsFor(item: NativeItem, sessions: NativeSessions) {
  const state = item.snapshot
  const config = state.phase === 'active' ? state.config : ownerOptions(item.entry)
  if (config) {
    if (isUnattended(config.profile)) {
      if (state.phase === 'active') return
      return { model: config.model, effort: config.effort, profile: 'read-only' as const }
    }
    const { model, effort, profile, shell } = config
    return {
      model,
      effort,
      ...(state.phase === 'active' ? { profile, ...(shell && { shell }) } : chosenAccess(item, config))
    }
  }
  return initialOptions(item, sessions)
}
/** Der Zugriff, höchstens so weit, wie er am Rechner im Chatfeld gewählt ist. */
const chosenAccess = ({ entry }: NativeItem, access: Parameters<typeof narrowerAccess>[0]) =>
  narrowerAccess(access, entry.draft?.options ?? access)

async function initialOptions(item: NativeItem, sessions: NativeSessions) {
  const state = item.snapshot
  const root = item.entry.environment
  const provider = sessions.providerFor(state.providerId)
  if (!provider || !sessions.canProbe(root, state.providerId)) return
  const reply = await provider.capabilities()
  if ('reason' in reply) return
  const permitted = sessions.permittedOptions(root, state.providerId, reply.value)
  const model = permitted.models[0]
  if (!model || !permitted.profiles.includes('read-only')) return
  return { model: model.id, effort: null, ...chosenAccess(item, askingProfile(permitted)) }
}
