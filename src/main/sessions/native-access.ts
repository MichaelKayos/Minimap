/**
 * Was die Regeln einem Gespräch erlauben und warum nicht: Rechte der Umgebung und Kontoauswahl des Projekts
 * (mehrere-konten/19, D20). Dazu der Klick des Nutzers nach einer geänderten Anmeldung (mehrere-konten/20, D22).
 */
import type { SessionDecision, SessionService } from './session-service'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { ProjectStop } from '../../shared/cli-calls/types'
import type { NativeCapabilities } from '../../shared/sessions/native-provider'
import type { NativeSnapshot } from '../../shared/sessions/native-session'
import type { ProviderUse } from '../../shared/sessions/provider-policy'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import type { NativeConversation } from './native-conversation'
import type { NativeEntry } from './native-store'

type Id = NativeSnapshot['providerId']
type Options = Pick<ProviderUse, 'profile' | 'model' | 'existing'>

/** Die Regeln eines Anbieters oder Kontos. */
export interface NativeAccess {
  allows: (root: string, cwd: string, options?: Options) => boolean
  /** Der Grund, wenn `allows` ablehnt: Das Konto gilt im Projekt nicht, sonst das Recht. */
  refusal: (root: string, cwd: string) => { reason: ProjectStop | 'permission-required' }
}

/** Die Regeln aller Chats, je Anbieter oder Konto. */
export function nativeAccess(
  allows: ((root: string, use: ProviderUse, cwd?: string) => boolean) | undefined,
  accountStop: ((root: string, instanceId: string, cwd?: string) => ProjectStop | undefined) | undefined,
  disposed: () => boolean,
  providerFor: (id: Id) => NativeAgentProvider | undefined
) {
  function accessFor(instanceId: Id): NativeAccess['allows'] {
    return (root, cwd, options) =>
      !disposed() &&
      (!allows || allows(root, { instanceId, kind: 'native', preview: !options?.model, ...options }, cwd))
  }
  const refusalFor =
    (instanceId: Id): NativeAccess['refusal'] =>
    (root, cwd) => ({ reason: accountStop?.(root, instanceId, cwd) ?? 'permission-required' })
  function permittedOptions(root: AbsolutePath, id: Id, data: NativeCapabilities) {
    const permitted = accessFor(id)
    const models = data.models.filter(({ id: model }) => permitted(root, root, { model, profile: 'read-only' }))
    const profiles = data.profiles.filter((profile) =>
      models.some(({ id: model }) => permitted(root, root, { model, profile }))
    )
    return { ...data, models, profiles }
  }
  function gitAllowed(item: NativeConversation, writing: boolean) {
    const { environment, cwd } = item.entry
    const instanceId = item.snapshot.providerId
    if (disposed() || !providerFor(instanceId)) return false
    return (
      !allows ||
      allows(
        environment,
        // Git braucht das Konto nicht: Es geht auch in einem ausgeschalteten (D20).
        { instanceId, kind: 'native', git: true, profile: writing ? 'approval' : 'read-only', existing: true },
        cwd
      )
    )
  }
  return {
    gitAllowed,
    accessFor,
    refusalFor,
    accessOf: (id: Id): NativeAccess => ({ allows: accessFor(id), refusal: refusalFor(id) }),
    permittedOptions
  }
}

/** Der Grund, wenn die Regeln eines dieser Gespräche ablehnen: zuerst die Auswahl des Projekts, sonst das Recht. */
export function refusalOf(
  sessions: { refusal(root: AbsolutePath, id: Id, cwd: AbsolutePath): ReturnType<NativeAccess['refusal']> },
  ...items: readonly { entry: Pick<NativeEntry, 'environment' | 'cwd'>; snapshot: Pick<NativeSnapshot, 'providerId'> }[]
): ReturnType<NativeAccess['refusal']> {
  const found = items.map(({ entry, snapshot }) => sessions.refusal(entry.environment, snapshot.providerId, entry.cwd))
  return found.find(({ reason }) => reason !== 'permission-required') ?? { reason: 'permission-required' }
}

/** Dieselben Regeln, gebunden an ein Gespräch und seinen Ordner. */
export function conversationAccess({ environment, cwd }: NativeEntry, access: NativeAccess | undefined) {
  return {
    allowed: (options?: Options) => !access || access.allows(environment, cwd, options),
    denied: () => access?.refusal(environment, cwd) ?? ({ reason: 'permission-required' } as const)
  }
}

/** Nur das zuständige Fenster kann eine gescheiterte Freigabe beheben. Für andere bleibt der Chat belegt. */
export async function resumeRefusal(service: SessionService, id: SessionId, decision?: SessionDecision) {
  const state = await service.commands.settle(id, decision)
  if (state === 'storage' && decision?.current()) return { reason: 'storage', register: true } as const
  if (state !== 'clear') return { reason: 'busy' } as const
}

interface LoginChange<T> extends ReturnType<typeof conversationAccess> {
  provider: Pick<NativeAgentProvider, 'connection'>
  current: () => NativeSnapshot
  attached: () => boolean
  /** Kein Lauf, kein Binden, kein Schließen und keine Dateiänderung im Gang. */
  idling: () => boolean
  close: () => Promise<NativeReply<true>>
  resume: () => Promise<NativeReply<T>>
  refresh: (snapshot: NativeSnapshot) => void
}

/**
 * Der Nutzer setzt mit der Anmeldung fort, die das Konto jetzt hat. Die neue Kennung gilt erst, wenn der Anbieter den
 * Thread mit ihr fortsetzt; sonst fragt der Chat wieder. Sendet nichts.
 */
export async function acceptChangedLogin<T>(parts: LoginChange<T>): Promise<NativeReply<T>> {
  const { provider, current, refresh, resume } = parts
  if (!parts.allowed()) return parts.denied()
  const access = await provider.connection()
  if (access.state !== 'ready') return { reason: access.reason }
  if (!parts.idling()) return { reason: 'busy' }
  // Der Prozess der alten Anmeldung endet zuerst; seine Belegung gilt der alten Kennung.
  if (parts.attached()) {
    const closed = await parts.close()
    if ('reason' in closed) return closed
  }
  const { accountId } = current()
  refresh({ ...current(), accountId: access.accountId })
  const resumed = await resume()
  if ('reason' in resumed) refresh({ ...current(), accountId })
  return resumed
}
