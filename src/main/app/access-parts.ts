/**
 * Das Register der Zugriffe im Zusammenbau (agenten-zugriff/17): eine Instanz je Start mit Uhr, Zeitgeber, Sink der
 * Ereignisse und den vorab erteilten Zugriffen aus der Einstellung `agentApiAccess`. Jede Änderung geht mit dem neuen Stand an
 * die Fenster der betroffenen Umgebung (`agent-access.changed`). Das Tor der Agenten-API (Ticket 14) bekommt
 * dieselbe Instanz (`access`).
 */
import { agentProfileDir } from '../../shared/agent-profiles/files'
import { profileIdOf } from '../../shared/agent-profiles/read'
import type { AccessLevel } from '../../shared/agent-api/access'
import { agentIdSchema, holderKey, type AccessHolder, type AgentId, type ClientId } from '../../shared/agent-api/caller'
import type { AbsolutePath } from '../../shared/brands'
import { agentAccess as contract } from '../../shared/contract/agent-access'
import { pathPlatformFor, sameFolder, type PathPlatform } from '../../shared/path-containment'
import type { HostPlatform } from '../ports/host-platform'
import * as v from 'valibot'
import { createAccessRegister, createWindowAccess, holderId, type AccessRegister } from '../agent-api'
import type { AgentAccessRouteParts } from '../ipc/routes/agent-access'
import { publish } from '../page/publish'
import type { Disposable } from '../ports/disposable'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { EventSink } from '../ports/event-sink'
import type { WindowRegistry } from '../ports/window-registry'
import type { Settings } from '../settings'

interface AccessSources {
  events: EventSink
  platform: HostPlatform['id']
  settings: Pick<Settings, 'get' | 'set' | 'onSet'>
  files: Pick<EnvironmentFiles, 'list'>
  registry: Pick<WindowRegistry, 'pages' | 'environmentOf'>
  own: <R extends Disposable>(resource: R) => R
  /** Der Name eines Halters; Ticket 15 setzt für Clients den Namen des Client-Tokens ein. Vorgabe: die Kennung. */
  nameOf?: ((holder: AccessHolder) => string) | undefined
  /** Die Clients mit Client-Token für eine Umgebung (Ticket 15): Sie stehen unter „Vorab erteilt“. */
  clientsIn?: ((environment: AbsolutePath) => readonly ClientId[]) | undefined
}

/** Zeitgeber, der das Beenden der App nicht aufhält. */
function timer(ms: number, done: () => void): Disposable {
  const handle = setTimeout(done, ms)
  handle.unref?.()
  return { dispose: () => clearTimeout(handle) }
}

/** Schreibt einen vorab erteilten Zugriff; der Ordner der Einstellung zählt nach denselben Regeln wie im Register. */
function preGrantWriter(settings: AccessSources['settings'], platform: PathPlatform) {
  return (environment: AbsolutePath, holder: AccessHolder, level: AccessLevel | undefined): void => {
    const all = settings.get('agentApiAccess')
    const folder = Object.keys(all).find((key) => sameFolder(key, environment, platform)) ?? environment
    const key = holderKey(holder)
    const others = Object.entries(all[folder] ?? {}).filter(([one]) => one !== key)
    const byHolder = Object.fromEntries(level === undefined ? others : [...others, [key, level]])
    const rest = Object.entries(all).filter(([one]) => one !== folder)
    settings.set(
      'agentApiAccess',
      Object.fromEntries(Object.keys(byHolder).length ? [...rest, [folder, byHolder]] : rest)
    )
  }
}

/** Die Minimap-Agenten der Umgebung: je gültigem Profil `.minimap/agents/<id>.md` einer. */
async function agentsIn(files: AccessSources['files'], environment: AbsolutePath): Promise<AgentId[]> {
  const entries = await files.list(environment, agentProfileDir)
  if ('reason' in entries) return []
  return entries.flatMap(({ name, kind }) => {
    if (kind !== 'file') return []
    const id = v.safeParse(agentIdSchema, profileIdOf(name))
    return id.success ? [id.output] : []
  })
}

/** Nimmt jeden vorab erteilten Zugriff eines Clients aus der Einstellung, in jedem Ordner (sein Client-Token ist widerrufen). */
function forgetClientIn(settings: AccessSources['settings'], clientId: ClientId): void {
  const key = holderKey({ kind: 'client', clientId })
  const all = settings.get('agentApiAccess')
  if (!Object.values(all).some((byHolder) => key in byHolder)) return
  const kept = Object.entries(all).flatMap(([folder, byHolder]) => {
    const rest = Object.entries(byHolder).filter(([one]) => one !== key)
    return rest.length ? [[folder, Object.fromEntries(rest)] as const] : []
  })
  settings.set('agentApiAccess', Object.fromEntries(kept))
}

export function composeAccess(sources: AccessSources): {
  access: AccessRegister
  agentAccess: AgentAccessRouteParts
  /** Schickt jedem Fenster den Stand seiner Umgebung neu, etwa nach einem neuen Client-Token. */
  refresh(): void
  /** Ein Client-Token ist widerrufen: Seine vorab erteilten Zugriffe fallen aus der Einstellung. */
  forgetClient(clientId: ClientId): void
} {
  const { settings, registry, own } = sources
  const platform = pathPlatformFor(sources.platform)
  const access = createAccessRegister({
    now: () => Date.now(),
    timer,
    events: sources.events,
    platform,
    preGranted: () => settings.get('agentApiAccess'),
    writePreGrant: preGrantWriter(settings, platform)
  })
  own(access)
  const window = createWindowAccess({
    register: access,
    nameOf: sources.nameOf ?? holderId,
    preGranted: () => settings.get('agentApiAccess'),
    agentsIn: (environment) => agentsIn(sources.files, environment),
    clientsIn: sources.clientsIn,
    platform
  })
  const refresh = (): void => {
    for (const page of registry.pages()) {
      const environment = registry.environmentOf(page)?.path
      if (environment) publish(page, contract.changed, window.list(environment))
    }
  }
  own(access.onChange(refresh))
  const stop = settings.onSet((key) => {
    if (key === 'agentApiAccess') access.preGrantsChanged()
  })
  own({ dispose: stop })
  return {
    access,
    agentAccess: { register: access, window },
    refresh,
    forgetClient: (clientId) => forgetClientIn(settings, clientId)
  }
}
