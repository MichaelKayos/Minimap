import type { AgentProfile } from '../../../shared/agent-inbox/model'
import type { InboxThread } from './threads'
import { profileOf } from './threads'

export function activeRecipients(thread: InboxThread, profiles: readonly AgentProfile[]): string[] {
  return thread.participants.filter((id) => {
    const profile = profileOf(id, profiles)
    return profile !== undefined && profile.activation !== 'disabled'
  })
}

export function activationCount(to: string[], expectsResponse: boolean, profiles: readonly AgentProfile[]): number {
  return expectsResponse ? to.filter((id) => profileOf(id, profiles)?.activation === 'addressed').length : 0
}
