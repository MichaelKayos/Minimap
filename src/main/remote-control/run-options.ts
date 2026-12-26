/** Womit der nächste Lauf eines nativen Chats vom Handy beginnt: wie der letzte, nur nie unbeaufsichtigt. */
import { askingProfile } from '../../shared/sessions/native-provider'
import { isUnattended } from '../../shared/sessions/native-values'
import type { NativeSessions } from '../sessions'
import type { NativeItem } from './sources'

/** Im Lauf ohne Freigaben des Anbieters gibt es keine: Daran lässt sich vom Handy nichts anschließen. */
export async function optionsFor(item: NativeItem, sessions: NativeSessions) {
  const state = item.snapshot
  const config = state.phase === 'active' ? state.config : state.lastRun?.config
  if (config) {
    if (isUnattended(config.profile)) {
      if (state.phase === 'active') return
      return { model: config.model, effort: config.effort, profile: 'read-only' as const }
    }
    const { model, effort, profile, shell } = config
    return { model, effort, profile, ...(shell && { shell }) }
  }
  return initialOptions(item, sessions)
}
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
  return { model: model.id, effort: null, ...askingProfile(permitted) }
}
