/**
 * Der Port `InteractionStore` als Ersatz im Speicher (agent-driven-interactions/06),
 * ohne Datei und ohne Quarantäne. Er besteht dieselbe Konformitätssuite wie der
 * Adapter (`tests/interaction-store/conformance.ts`). `memory` überlebt `restart`
 * wie die Datei das Beenden der App; `fail(true)` lässt jedes Schreiben mit
 * `unavailable` scheitern, ohne etwas zu ändern. Längst erledigte Einträge
 * fallen wie im Adapter nach `RETENTION_MS` weg.
 */
import type {
  AnswerWrite,
  CheckpointWrite,
  DeliveryJob,
  InteractionStore,
  PendingDelivery,
  Restored
} from '@src/main/ports/interaction-store'
import { settledLongAgo } from '@src/main/ports/interaction-store'
import { sameJson } from '@src/shared/interactions/canonical-json'
import { readCheckpointView, readStoredInteraction } from '@src/shared/interactions/checkpoint'
import { acknowledge } from '@src/shared/interactions/delivery'
import type { Interaction } from '@src/shared/interactions/interaction'
import { withVersion, type StoredVersion } from '@src/shared/interactions/versions'

type Committed = ReturnType<InteractionStore['commit']>

/** Der bekannte Stand vor dem ersten Schreiben. */
const NOTHING_KNOWN = { revision: 0, acknowledged: 0, events: [] }

/** Ein neuer Stand folgt dem bekannten: auf der Basis, Ereignisse nur angehängt, Bestätigung unverändert. */
function follows(
  known: Pick<Interaction, 'revision' | 'acknowledged' | 'events'>,
  interaction: Interaction,
  base: number
): boolean {
  if (known.revision !== base || interaction.revision < base) return false
  if (interaction.acknowledged !== known.acknowledged) return false
  return known.events.every((event, index) => sameJson(event, interaction.events[index]))
}

/** Der Zustellauftrag einer Antwort; `undefined`, wenn das Ereignis nicht das letzte ist oder der Empfänger nicht passt. */
function answerJob(write: AnswerWrite, storedAt: number): DeliveryJob | undefined {
  const recipient = write.recipient.length > 0 && write.recipient.length <= 200
  if (!recipient || !sameJson(write.interaction.events.at(-1), write.event)) return undefined
  const { interactionId, eventId, sequence } = write.event
  return { interactionId, eventId, sequence, recipient: write.recipient, state: 'stored', attempts: 0, storedAt }
}

interface Entry {
  restored: Restored
  jobs: DeliveryJob[]
  versions: StoredVersion[]
}

export interface InteractionStoreFake {
  store: InteractionStore
  /** Ein neuer Speicher über denselben Daten. */
  restart(): InteractionStore
  /** Lässt Schreiben scheitern (`true`) oder wieder gelingen. */
  fail(on: boolean): void
}

export function memoryInteractionStore(now: () => number = Date.now): InteractionStoreFake {
  const memory = new Map<string, Map<string, Entry>>()
  let failing = false

  /** Die Einträge der Umgebung ohne die längst erledigten, wie der Adapter sie liest. */
  const entries = (environment: string): Map<string, Entry> => {
    const found = memory.get(environment)
    if (found) {
      for (const [id, { restored, jobs }] of found) if (settledLongAgo(restored, jobs, now())) found.delete(id)
      return found
    }
    const made = new Map<string, Entry>()
    memory.set(environment, made)
    return made
  }
  const copy = <T>(value: T): T => structuredClone(value)

  function pendingOf(environment: string): PendingDelivery[] {
    return [...entries(environment).values()].flatMap(({ restored, jobs }) =>
      jobs
        .filter((job) => job.state === 'stored')
        .flatMap((job) => {
          const event = restored.interaction.events[job.sequence - 1]
          return event ? [copy({ job, event })] : []
        })
    )
  }

  /** Prüft einen Stand wie der Adapter: gültig und dem bekannten folgend (`follows`). */
  function check(environment: string, write: CheckpointWrite): 'invalid' | 'conflict' | Entry | undefined {
    const interaction = readStoredInteraction(copy(write.interaction))
    if (!interaction || !readCheckpointView(copy(write.view))) return 'invalid'
    const entry = entries(environment).get(interaction.id)
    return follows(entry?.restored.interaction ?? NOTHING_KNOWN, interaction, write.base) ? entry : 'conflict'
  }

  /** Eine schon gespeicherte Antwort mit derselben eventId: Wiederholung oder Konflikt; sonst `undefined`. */
  function repeatOf(environment: string, write: AnswerWrite): Committed | undefined {
    const known = entries(environment).get(write.interaction.id)
    const earlier = known?.restored.interaction.events.find((event) => event.eventId === write.event.eventId)
    const job = known?.jobs.find((item) => item.eventId === write.event.eventId)
    if (!earlier || !job) return undefined
    return sameJson(earlier, write.event) ? { job: copy(job), repeated: true } : { reason: 'conflict' }
  }

  function put(environment: string, write: CheckpointWrite, jobs: DeliveryJob[]): number {
    const savedAt = now()
    const restored = { interaction: copy(write.interaction), view: copy(write.view), savedAt }
    const known = entries(environment).get(write.interaction.id)?.versions ?? []
    const versions = withVersion(known, restored.interaction, savedAt)
    entries(environment).set(write.interaction.id, { restored, jobs, versions })
    return savedAt
  }

  const store: InteractionStore = {
    load: (environment) => ({
      interactions: [...entries(environment).values()].map(({ restored }) => copy(restored)),
      pending: pendingOf(environment),
      losses: []
    }),
    latest(environment, id) {
      const entry = entries(environment).get(id)
      return entry ? { ...copy(entry.restored), losses: [] } : { reason: 'missing' }
    },
    versions(environment, id) {
      const entry = entries(environment).get(id)
      return entry ? copy(entry.versions) : { reason: 'missing' }
    },
    pending: pendingOf,
    save(environment, write) {
      if (failing) return { reason: 'unavailable' }
      const entry = check(environment, write)
      if (typeof entry === 'string') return { reason: entry }
      return { savedAt: put(environment, write, entry?.jobs ?? []) }
    },
    commit(environment, write: AnswerWrite) {
      if (failing) return { reason: 'unavailable' }
      const repeated = repeatOf(environment, write)
      if (repeated) return repeated
      const entry = check(environment, write)
      if (typeof entry === 'string') return { reason: entry }
      const made = answerJob(write, now())
      if (!made) return { reason: 'invalid' }
      put(environment, write, [...(entry?.jobs ?? []), made])
      return { job: copy(made), repeated: false }
    },
    markAttempt(environment, id, eventId) {
      const job = entries(environment)
        .get(id)
        ?.jobs.find((item) => item.eventId === eventId)
      if (!job) return { reason: 'missing' }
      if (failing) return { reason: 'unavailable' }
      if (job.state === 'stored') Object.assign(job, { attempts: job.attempts + 1, lastAttemptAt: now() })
      return copy(job)
    },
    acknowledge(environment, id, through) {
      const entry = entries(environment).get(id)
      if (!entry) return { reason: 'missing' }
      const acked = acknowledge(entry.restored.interaction, through)
      if ('reason' in acked) return { reason: acked.reason === 'conflict' ? 'conflict' : 'invalid' }
      if (failing) return { reason: 'unavailable' }
      const delivered = entry.jobs.filter((job) => job.state === 'stored' && job.sequence <= through)
      for (const job of delivered) Object.assign(job, { state: 'delivered', deliveredAt: now() })
      entry.restored = { ...entry.restored, interaction: acked }
      return { delivered: copy(delivered), interaction: copy(acked) }
    }
  }

  return { store, restart: () => store, fail: (on) => (failing = on) }
}
