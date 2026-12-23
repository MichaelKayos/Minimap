/**
 * Der Interaktionsspeicher über den App-Daten (agent-driven-interactions/06):
 * eine Datei `interactions.json`, je Umgebung ein Eintrag (Aufbau in
 * `interaction-records.ts`). Jede Änderung ist ein Aufruf von `AppData.update`:
 * Lesen, Prüfen am Stand der Datei und Schreiben (Entwurf, dann Ersetzen) in
 * einem Zug. Scheitert er, bleibt der vorige Stand, wie er war.
 *
 * Eine ganz unlesbare Datei sichert `AppData.update` vor dem Schreiben als
 * `.corrupt-<Zeit>`; der neue Inhalt nennt dann den Verlust (`fileLosses`).
 * Lesen ändert nichts: Isoliert wird erst beim nächsten Schreiben.
 *
 * Je Interaktion merkt der Speicher ihre Fassungen (Ticket 17, `versions.ts`); eine Datei des Formats 1
 * liest er weiter und schreibt sie beim nächsten Schreiben als Format 2 (`interaction-records.ts`).
 *
 * Eine Umgebung findet ihren Eintrag auch in anderer Schreibung desselben
 * Ordners (`sameEnvironment`, im Zusammenbau `sameFolder` wie im Fenster);
 * geschrieben wird dann unter dem vorhandenen Schlüssel, nie unter einem zweiten.
 */
import * as v from 'valibot'
import type { Refused } from '../../../shared/file-problem'
import { sameJson } from '../../../shared/interactions/canonical-json'
import { readCheckpointView, readStoredInteraction } from '../../../shared/interactions/checkpoint'
import { acknowledge } from '../../../shared/interactions/delivery'
import type { InteractionEvent } from '../../../shared/interactions/events'
import type { Interaction } from '../../../shared/interactions/interaction'
import { withVersion } from '../../../shared/interactions/versions'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type {
  AnswerWrite,
  CheckpointWrite,
  DeliveryJob,
  InteractionStore,
  InteractionStoreReason,
  Restored
} from '../../ports/interaction-store'
import {
  boundedFileLosses,
  FORMAT,
  lossesOf,
  pendingOf,
  readDocument,
  readEnvironment,
  recipientSchema,
  writeEnvironment,
  type EnvironmentState,
  type StoreDocument,
  type StoredRecord
} from './interaction-records'

type Reason = InteractionStoreReason
type ReadReason = 'unavailable' | 'corrupt' | 'unsupported-version'

/** Ein Schritt am Stand der Datei: das Ergebnis und, wenn sich etwas ändert, der neue Stand der Umgebung. */
type Step<T> = { result: T; next?: EnvironmentState } | Refused<Reason>

const refuse = <R extends Reason>(reason: R): Refused<R> => ({ reason })

/** Werden alle bekannten Ereignisse unverändert übernommen? Ereignisse werden nur angehängt. */
const keepsEvents = (known: readonly InteractionEvent[], next: readonly InteractionEvent[]): boolean =>
  known.length <= next.length && known.every((event, index) => sameJson(event, next[index]))

/** Der Zustand mit einem geänderten Eintrag. */
const withRecord = (state: EnvironmentState, key: string, record: StoredRecord): EnvironmentState => ({
  ...state,
  records: new Map(state.records).set(key, record)
})

interface Checked {
  entry: Omit<Restored, 'savedAt'>
  record: StoredRecord | undefined
}

/** Ein übergebener Stand: gültig, auf der gespeicherten Basis, ohne entfernte oder geänderte Ereignisse. */
function checkWrite(state: EnvironmentState, write: CheckpointWrite): Checked | Refused<Reason> {
  const interaction = readStoredInteraction(write.interaction)
  const view = readCheckpointView(write.view)
  if (!interaction || !view) return refuse('invalid')
  const record = state.records.get(interaction.id)
  const known = record?.revisions.at(-1)?.interaction
  if ((known?.revision ?? 0) !== write.base || interaction.revision < write.base) return refuse('conflict')
  if (!keepsEvents(known?.events ?? [], interaction.events)) return refuse('conflict')
  // Die Bestätigung setzt nur `acknowledge`, sonst stünde ein Auftrag aus, dessen Ereignis als empfangen gilt.
  if (interaction.acknowledged !== (known?.acknowledged ?? 0)) return refuse('conflict')
  return { entry: { interaction, view }, record }
}

function saveStep(state: EnvironmentState, write: CheckpointWrite, at: number): Step<{ savedAt: number }> {
  const checked = checkWrite(state, write)
  if ('reason' in checked) return checked
  const { entry, record } = checked
  const revision = { ...entry, savedAt: at }
  // Nur die Ansicht oder die Bestätigung geändert: Der Stand derselben Revision wird ersetzt.
  const same = record !== undefined && entry.interaction.revision === write.base
  const revisions = [...(same ? record.revisions.slice(0, -1) : (record?.revisions ?? [])), revision]
  const versions = withVersion(record?.versions ?? [], entry.interaction, at)
  const next = withRecord(state, entry.interaction.id, { revisions, versions, outbox: record?.outbox ?? [] })
  return { result: { savedAt: at }, next }
}

function commitStep(
  state: EnvironmentState,
  write: AnswerWrite,
  at: number
): Step<{ job: DeliveryJob; repeated: boolean }> {
  const { event } = write
  const record = state.records.get(event.interactionId)
  const known = record?.revisions.at(-1)?.interaction.events.find((item) => item.eventId === event.eventId)
  const stored = record?.outbox.find((job) => job.eventId === event.eventId)
  if (known) return stored && sameJson(known, event) ? { result: { job: stored, repeated: true } } : refuse('conflict')
  const checked = checkWrite(state, write)
  if ('reason' in checked) return checked
  const { entry } = checked
  if (!sameJson(entry.interaction.events.at(-1), event) || !v.is(recipientSchema, write.recipient))
    return refuse('invalid')
  const job: DeliveryJob = {
    interactionId: event.interactionId,
    eventId: event.eventId,
    sequence: event.sequence,
    recipient: write.recipient,
    state: 'stored',
    attempts: 0,
    storedAt: at
  }
  const revisions = [...(checked.record?.revisions ?? []), { ...entry, savedAt: at }]
  const versions = withVersion(checked.record?.versions ?? [], entry.interaction, at)
  const outbox = [...(checked.record?.outbox ?? []), job]
  const next = withRecord(state, entry.interaction.id, { revisions, versions, outbox })
  return { result: { job, repeated: false }, next }
}

function attemptStep(state: EnvironmentState, id: string, eventId: string, at: number): Step<DeliveryJob> {
  const record = state.records.get(id)
  const job = record?.outbox.find((item) => item.eventId === eventId)
  if (!record || !job) return refuse('missing')
  if (job.state === 'delivered') return { result: job }
  const counted: DeliveryJob = { ...job, attempts: job.attempts + 1, lastAttemptAt: at }
  const outbox = record.outbox.map((item) => (item === job ? counted : item))
  return { result: counted, next: withRecord(state, id, { ...record, outbox }) }
}

function acknowledgeStep(
  state: EnvironmentState,
  id: string,
  through: number,
  at: number
): Step<{ delivered: DeliveryJob[]; interaction: Interaction }> {
  const record = state.records.get(id)
  const latest = record?.revisions.at(-1)
  if (!record || !latest) return refuse('missing')
  const acked = acknowledge(latest.interaction, through)
  if ('reason' in acked) return refuse(acked.reason === 'conflict' ? 'conflict' : 'invalid')
  const due = (job: DeliveryJob) => job.state === 'stored' && job.sequence <= through
  const delivered = record.outbox
    .filter(due)
    .map((job): DeliveryJob => ({ ...job, state: 'delivered', deliveredAt: at }))
  if (delivered.length === 0 && acked === latest.interaction) return { result: { delivered, interaction: acked } }
  const outbox = record.outbox.map((job) => delivered.find((done) => done.eventId === job.eventId) ?? job)
  const revisions = [...record.revisions.slice(0, -1), { ...latest, interaction: acked }]
  return { result: { delivered, interaction: acked }, next: withRecord(state, id, { ...record, revisions, outbox }) }
}

export function createInteractionStore(
  appData: AppData,
  now: () => number = Date.now,
  sameEnvironment: (stored: string, asked: string) => boolean = (stored, asked) => stored === asked
): InteractionStore {
  const file = APP_FILES.interactions

  /** Der Schlüssel der Umgebung in der Datei: genau, sonst derselbe Ordner in anderer Schreibung, sonst neu. */
  const keyIn = (document: StoreDocument, environment: string): string =>
    Object.hasOwn(document.environments, environment)
      ? environment
      : (Object.keys(document.environments).find((key) => sameEnvironment(key, environment)) ?? environment)

  function read(environment: string): { document: StoreDocument; state: EnvironmentState } | Refused<ReadReason> {
    try {
      const checked = appData.readChecked(file)
      if (!checked.ok) return refuse(checked.reason === 'io' ? 'unavailable' : checked.reason)
      const document = readDocument(checked.value)
      if (document === 'newer') return refuse('unsupported-version')
      return { document, state: readEnvironment(document, keyIn(document, environment), now()) }
    } catch {
      return refuse('unavailable')
    }
  }

  /** Führt `step` am Stand der Datei aus und schreibt dessen neuen Stand in einem Zug. */
  function transact<T>(
    environment: string,
    step: (state: EnvironmentState, at: number) => Step<T>
  ): T | Refused<Reason> {
    let outcome: T | Refused<Reason> = refuse('unsupported-version')
    try {
      const before = appData.readChecked(file)
      if (!before.ok && before.reason !== 'corrupt')
        return refuse(before.reason === 'io' ? 'unavailable' : before.reason)
      const fileLost = !before.ok
      appData.update(file, (current) => {
        const document = readDocument(current)
        if (document === 'newer') return undefined
        const at = now()
        const key = keyIn(document, environment)
        const state = readEnvironment(document, key, at)
        const done = step(state, at)
        outcome = 'reason' in done ? done : done.result
        const next = 'reason' in done ? undefined : done.next
        // Eine gesicherte, unlesbare Datei ist schon fort: Dann wird geschrieben, um den Verlust zu nennen.
        if (!next && !fileLost) return undefined
        const fileLosses = boundedFileLosses(fileLost ? [...document.fileLosses, at] : document.fileLosses)
        const environments = { ...document.environments, [key]: writeEnvironment(next ?? state) }
        return { format: FORMAT, ...(fileLosses.length > 0 && { fileLosses }), environments }
      })
      return outcome
    } catch {
      return refuse('unavailable')
    }
  }

  return {
    load(environment) {
      const found = read(environment)
      if ('reason' in found) return found
      const { document, state } = found
      const interactions = [...state.records.values()].flatMap(({ revisions }) => revisions.slice(-1))
      return { interactions, pending: pendingOf(state), losses: lossesOf(document, state) }
    },
    latest(environment, id) {
      const found = read(environment)
      if ('reason' in found) return found
      const latest = found.state.records.get(id)?.revisions.at(-1)
      if (!latest) return refuse('missing')
      const losses = lossesOf(found.document, found.state).filter(({ key }) => key === id || key === '')
      return { ...latest, losses }
    },
    versions(environment, id) {
      const found = read(environment)
      if ('reason' in found) return found
      return found.state.records.get(id)?.versions ?? refuse('missing')
    },
    pending(environment) {
      const found = read(environment)
      return 'reason' in found ? found : pendingOf(found.state)
    },
    save: (environment, write) => transact(environment, (state, at) => saveStep(state, write, at)),
    commit: (environment, write) => transact(environment, (state, at) => commitStep(state, write, at)),
    markAttempt: (environment, id, eventId) =>
      transact(environment, (state, at) => attemptStep(state, id, eventId, at)),
    acknowledge: (environment, id, through) =>
      transact(environment, (state, at) => acknowledgeStep(state, id, through, at))
  }
}
