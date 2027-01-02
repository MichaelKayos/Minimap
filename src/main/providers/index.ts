import * as v from 'valibot'
import { CODEX_ACCOUNT } from '../../shared/accounts/account'
import type { AccountQuota } from '../ports/account-quota'
import { createQuotaService } from './quota'
export { createProviderPreferences, type ProviderPreferencesPort, type CodexProgram } from './preferences'
export { createAccounts, type AccountRegister } from './accounts'
export { accountTurns } from './account-turns'
export { createUnattendedAccount } from './unattended-account'
export { createAccountStates } from './account-states'
export { createAccountLogins, type AccountLogins, type LoginTerminal } from './account-login'
export { createProviderPolicy, type ProviderPolicy } from './policy'
import { nativeCapabilities, permittedNativeProfiles } from '../../shared/sessions/native-provider'
import {
  acceptsOptions,
  providerOffer,
  terminalModels,
  terminalSources,
  type OfferRequest,
  type ProviderOffer
} from '../../shared/sessions/provider-offer'
import { instanceId, type ProviderTarget } from '../../shared/sessions/provider-target'
import type { ProviderInstance } from '../ports/provider-instance'
import type { NativeAgentProvider } from '../ports/native-agent-provider'
export { createSessionOwnership, type SessionOwnership, type WriterLease } from './ownership'

async function nativeOptions(native: NativeAgentProvider) {
  const reply = await native.capabilities()
  if ('reason' in reply) return reply
  const parsed = v.safeParse(nativeCapabilities, reply.value)
  if (!parsed.success) return { reason: 'invalid-result' } as const
  const { models } = parsed.output
  if (!models.length) return { reason: 'unsupported' } as const
  const allowed = permittedNativeProfiles(parsed.output)
  return allowed.length ? { models, profiles: allowed } : ({ reason: 'unsupported' } as const)
}

async function terminalOptions(terminal: NonNullable<ProviderInstance['terminal']>) {
  const reply = await terminal.availability()
  if ('reason' in reply) return reply
  const parsed = v.safeParse(terminalSources, reply.value)
  return parsed.success
    ? { models: terminalModels(parsed.output), profiles: [] }
    : ({ reason: 'invalid-result' } as const)
}

async function probe(input: OfferRequest, instance: ProviderInstance): Promise<ProviderOffer> {
  const { instanceId, kind } = input
  const options = kind === 'native' ? await nativeOptions(instance.native!) : await terminalOptions(instance.terminal!)
  if ('reason' in options) return { reason: options.reason }
  if (!acceptsOptions(input, options)) return { reason: 'invalid-options' }
  return { value: { target: { instanceId, kind }, state: 'ready', actions: ['start'], options } }
}

// Ein langsamer Anbieter hält weder die Zielliste noch eine andere Probe auf.
async function bounded(read: () => Promise<ProviderOffer>): Promise<ProviderOffer> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<ProviderOffer>((resolve) => {
    timer = setTimeout(() => resolve({ reason: 'timeout' }), 30000)
  })
  try {
    const result = v.safeParse(providerOffer, await Promise.race([read(), timeout]))
    return result.success ? result.output : { reason: 'invalid-result' }
  } catch {
    return { reason: 'unavailable' }
  } finally {
    clearTimeout(timer)
  }
}

export function createProviderRegistry(
  active: (id: string) => boolean = () => true,
  sources: readonly AccountQuota[] = []
) {
  const instances = new Map<ProviderTarget['instanceId'], ProviderInstance>()
  function register(instance: ProviderInstance) {
    const parsed = v.safeParse(instanceId, instance.instanceId)
    if (!parsed.success) return { reason: 'invalid-instance' } as const
    if (instances.has(parsed.output)) return { reason: 'duplicate-instance' } as const
    instances.set(parsed.output, { ...instance })
    return { value: true } as const
  }
  /** Nimmt die Instanz eines entfernten Kontos heraus (mehrere-konten/04); die festen Instanzen bleiben immer. */
  function unregister(id: string) {
    const parsed = v.safeParse(instanceId, id)
    return parsed.success && instances.delete(parsed.output)
  }
  /** Nur intern im Hauptprozess. Bereits laufende Arbeit bleibt auch nach Deaktivierung steuerbar. */
  function resolve(id: string, purpose: 'start' | 'existing' = 'start') {
    const parsed = v.safeParse(instanceId, id)
    if (!parsed.success || (purpose === 'start' && !active(id))) return undefined
    return instances.get(parsed.output)
  }
  function targets(purpose: 'start' | 'all' = 'start') {
    const all: ProviderTarget[] = []
    for (const [instanceId, instance] of instances) {
      if (purpose === 'start' && !active(instanceId)) continue
      if (instance.terminal) all.push({ instanceId, kind: 'terminal' })
      if (instance.native) all.push({ instanceId, kind: 'native' })
    }
    return all
  }
  async function offer(input: OfferRequest): Promise<ProviderOffer> {
    const instance = resolve(input.instanceId)
    if (!instance?.[input.kind]) return { reason: 'unknown-target' }
    const result = await bounded(() => probe(input, instance))
    return active(input.instanceId) ? result : { reason: 'unknown-target' }
  }
  function agent(id: string, purpose: 'start' | 'existing' = 'start') {
    const instance = resolve(id, purpose)
    if (!instance?.authStatus) return undefined
    return {
      id: instance.instanceId,
      authStatus: instance.authStatus,
      ...(instance.turns && { turns: instance.turns }),
      ...(instance.catalogue && { sessions: instance.catalogue })
    }
  }
  function agents() {
    return [...instances.keys()].flatMap((id) => agent(id, 'existing') ?? [])
  }
  const quota = createQuotaService(
    sources,
    active,
    () => targets().map((t) => t.instanceId),
    (id) => resolve(id)?.native?.quota?.() ?? [],
    (id) => resolve(id)?.native?.limit?.(),
    (id) => id === CODEX_ACCOUNT.id
  )
  return { register, unregister, targets, offer, resolve, agent, agents, quota }
}
export type ProviderRegistry = ReturnType<typeof createProviderRegistry>
export { readRoutineReply, readOnlyReply, replyRefusal, type ReplyPorts } from './read-only-reply'
