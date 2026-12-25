import { createActivityLedger } from '../../shared/registration'
import { randomUUID } from 'node:crypto'
import type { AbsolutePath } from '../../shared/brands'
import type { ProvidersCheckStatus } from '../../shared/agent-provider'
import { targets } from '../../shared/provider-settings'
import type { WatchInventory } from '../ports/file-watcher'
import type { LocalEvents } from '../page/local-events'

export interface InventoryRoutes {
  trackActivity?: ReturnType<typeof createRuntimeInventory>['trackActivity']
  studioInventory?: ReturnType<typeof createRuntimeInventory>['read']
}

type Kind = 'terminal' | 'host' | 'session' | 'workflow' | 'turn'
type Outcome = 'ended' | 'unknown'
type Availability = 'registered' | 'unavailable' | 'ready' | 'signed-out' | 'checking'
interface Instance {
  instance: string
  kind: Kind
  owner: string
  environment: AbsolutePath | undefined
  state: 'running' | 'waiting' | Outcome
}

// Nur der aktuelle Start je fachlichem Schlüssel. Späte Endmeldungen eines
// Vorgängers dürfen einen neu gestarteten Prozess nicht mehr erreichen.
function instances() {
  const active = new Map<string, Instance>()
  const recent = new Map<string, Instance>()
  let closed = false

  function finish(key: string, outcome: Outcome, expected?: Instance) {
    const row = active.get(key)
    if (!row || (expected && row !== expected)) return
    active.delete(key)
    recent.set(key, { ...row, state: outcome })
    if (recent.size > 256) recent.delete(recent.keys().next().value ?? '')
  }

  function start(key: string, kind: Kind, owner: string, environment?: AbsolutePath) {
    if (closed) return () => {}
    recent.delete(key)
    const row: Instance = { instance: randomUUID(), kind, owner, environment, state: 'running' }
    active.set(key, row)
    return (outcome: Outcome) => finish(key, outcome, row)
  }

  // Nach einem Neustart kennen wir unter Umständen nur die Laufkennung.
  // Ohne bestätigten Start darf daraus keine aktive Umgebung entstehen.
  function reconcile(key: string, outcome: Outcome) {
    if (active.has(key)) return finish(key, outcome)
    const previous = recent.get(key)
    if (previous) {
      if (previous.state === 'unknown') previous.state = outcome
    } else if (outcome === 'unknown') start(key, 'workflow', 'unknown')('unknown')
  }

  function resume(key: string) {
    const row = active.get(key)
    if (row) row.state = 'running'
    else {
      const previous = recent.get(key)
      if (previous?.environment) start(key, previous.kind, previous.owner, previous.environment)
      else reconcile(key, 'unknown')
    }
  }

  return {
    active,
    start,
    finish,
    reconcile,
    resume,
    read(environment?: AbsolutePath) {
      return [...active.values(), ...recent.values()]
        .filter((row) => row.environment === environment)
        .map((row) => ({
          ...row,
          scope: row.environment ? 'environment' : row.kind === 'host' ? 'process' : 'unknown'
        }))
    },
    close() {
      closed = true
      active.clear()
      recent.clear()
    }
  }
}

function followSessions(events: Pick<LocalEvents, 'on'>, store: ReturnType<typeof instances>) {
  const keyOf = (p: { kind: string; sessionId: string }) => `session:${p.kind}:${p.sessionId}`
  return [
    events.on('session.status-changed', ({ payload: p }) => {
      const key = keyOf(p)
      const current = store.active.get(key)
      if (current) current.environment = p.environment
      if (p.status === 'free') return store.finish(key, 'ended')
      if (!store.active.has(key))
        store.start(key, 'session', p.provider ?? (p.kind === 'cli' ? 'claude' : 'unknown'), p.environment)
      const row = store.active.get(key)
      if (row) {
        row.state = p.status === 'needs-you' ? 'waiting' : 'running'
      }
    }),
    events.on('session.run-finished', ({ payload }) => {
      const key = keyOf(payload)
      const row = store.active.get(key)
      if (row) row.environment = payload.environment
      store.finish(key, payload.result === 'unknown' ? 'unknown' : 'ended')
    }),
    events.on('session.ended', ({ payload }) => store.finish(keyOf(payload), 'ended'))
  ]
}

function followWorkflows(events: Pick<LocalEvents, 'on'>, store: ReturnType<typeof instances>) {
  // Wie im Laufjournal gilt die Kennung nur innerhalb der Umgebung.
  // Alte Folgeereignisse ohne Umgebung lassen sich nicht sicher zuordnen.
  const keyOf = (environment: AbsolutePath, run: string) => 'workflow:' + JSON.stringify([environment, run])
  return [
    events.on('workflow.run-started', ({ payload }) => {
      const key = keyOf(payload.environment, payload.run)
      if (!store.active.has(key)) store.start(key, 'workflow', payload.workflow, payload.environment)
    }),
    events.on('workflow.run-waiting', ({ payload }) => {
      if (!payload.environment) return
      const row = store.active.get(keyOf(payload.environment, payload.run))
      if (row) row.state = 'waiting'
    }),
    events.on('workflow.run-resumed', ({ payload }) => {
      if (payload.environment) store.resume(keyOf(payload.environment, payload.run))
    }),
    events.on('workflow.run-ended', ({ payload }) => {
      if (payload.environment && payload.outcome !== 'rejected')
        store.reconcile(keyOf(payload.environment, payload.run), payload.outcome === 'unknown' ? 'unknown' : 'ended')
    })
  ]
}

/** Eine Sicht je App-Start. Ohne Umgebung sind nur prozessweite und nicht zugeordnete Einträge sichtbar.
 * Die Registrierung eines Anbieters belegt weder seine Anmeldung noch einen Lauf. */
export function createRuntimeInventory(
  events: Pick<LocalEvents, 'on'>,
  registered: readonly string[],
  host: boolean,
  watchers?: WatchInventory
) {
  const providers = new Map<string, Availability>()
  for (const { instanceId } of Object.values(targets)) providers.set(instanceId, 'unavailable')
  for (const id of registered) providers.set(id, 'registered')
  const activity = createActivityLedger()
  const store = instances()
  const stops = [...followSessions(events, store), ...followWorkflows(events, store)]
  const observer = (kind: 'terminal' | 'host' | 'turn') => (id: string, environment?: AbsolutePath, owner?: string) =>
    store.start(`${kind}:${id}`, kind, owner ?? kind, environment)
  return {
    trackActivity: activity.start,
    turn: observer('turn'),
    terminal: observer('terminal'),
    host: observer('host'),
    /** Wie viele Turns der Instanz gerade laufen, über alle Umgebungen. */
    turnsOf: (owner: string) =>
      [...store.active.values()].filter((row) => row.kind === 'turn' && row.owner === owner).length,
    checked(status: ProvidersCheckStatus) {
      for (const { id, state } of status.providers) if (providers.has(id)) providers.set(id, state)
    },
    read(environment?: AbsolutePath) {
      return {
        providers: Array.from(providers, ([id, availability]) => ({ id, availability })),
        host,
        registrations: environment ? activity.read(environment) : [],
        watchers: watchers?.(environment) ?? [],
        instances: store.read(environment)
      }
    },
    dispose() {
      for (const stop of stops.splice(0)) stop()
      watchers = undefined
      providers.clear()
      activity.clear()
      store.close()
    }
  }
}

// Nur die Spalten der Inventaransicht. Die Regeln, Ordner, Laufnamen und
// Verbindungsdaten bleiben beim fachlichen Eigentümer.
export function publicInventory(snapshot: ReturnType<ReturnType<typeof createRuntimeInventory>['read']>) {
  const { providers, host, instances, watchers } = snapshot
  return {
    providers,
    host,
    registrations: snapshot.registrations,
    instances: instances.map(({ instance, kind, state, owner }) => ({
      instance,
      kind,
      state,
      owner: providers.some((p) => p.id === owner) ? owner : kind
    })),
    watchers: watchers.map(({ id, owner, hub, started, ended, last, rule }) => ({
      id,
      owner,
      hub,
      started,
      ended,
      last,
      keep: rule?.keep?.length,
      skip: rule?.skip?.length,
      depth: rule?.depth
    }))
  }
}
