/**
 * Die Auslöser einer Umgebung: ein- und ausschalten, Vorkommnisse übernehmen und dem Start geben (`start-run.ts`).
 */
import type { RunActivation, RunStart, CatchUp } from '../../../shared/contract/workflow-runs'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import { triggerOf } from '../../../shared/workflows/triggers'
import { takesExisting } from '../../../shared/workflows/autopilots/existing'
import { unwatchedPath } from '../../../shared/workflows/trigger-events'
import type { CoreEvent } from '../../../shared/contract/events'
import { sameJson } from '../../../shared/interactions/canonical-json'
import type { WorkflowProfile } from '../../ports/workflow-profile'
import type { EventSink } from '../../ports/event-sink'
import type { WindowConnection } from '../../ports/connection'
import type { createConsent, Refusal as Failure } from '../monitor/consent'
import { createCollector } from './collect'
import { queued, type Deferred } from './deferred'
import { valuesBefore } from './event-inputs'
import { existingPulls } from './existing-pulls'
import { createPullClaims } from './pull-claim'
import { createQueue } from './queue'
import { caughtUp, createCursors } from './replay'
import { createSignals } from './signals'
import { createStack } from './stack'
import { createStarts, type StartParts } from './start-run'
import { createTicketStarts } from './ticket-start'
import { createActivations, type Activation } from './storage'
import { createWaits } from './waits'
import { inputs } from '../monitor/inputs'
import { startsAlone } from '../with-calls'
import type { createFactsWait } from './facts-wait'
import type { DecisionSource } from './decision-wait'
import { baseline, observe, scheduled, type Found } from './events'
import { allOf, assigned, createVerifier, type Checks } from './verify'

type Outcome = { ok: true } | Failure
/** `late`: Gerade war etwas nicht lesbar; das Vorkommnis ist nicht verloren, der nächste Takt versucht es wieder. */
type Settled = Outcome | 'late'
/** So viele Anlässe merkt sich die Umgebung höchstens, während etwas nicht lesbar ist; bei mehr liest sie danach nach. */
const MOST_LATE = 500
interface Parts extends Checks, StartParts {
  data: WorkflowProfile
  ready?: Promise<void> | undefined
  approve: ReturnType<typeof createConsent>['approve']
  decisions: DecisionSource
  resumeFacts: ReturnType<typeof createFactsWait>['resume']
  events?: Pick<EventSink, 'publish'> | undefined
}

export function createTriggers(parts: Parts) {
  const { data, environment, source, runs } = parts
  const storage = createActivations(data, environment, parts.events)
  const verifier = createVerifier(parts, storage)
  const signals = createSignals()
  const tickets = createTicketStarts(parts)
  const claims = createPullClaims(parts)
  const collected = createCollector({ ...parts, now: () => source.now() })
  const waits = createWaits(parts)
  const cursors = createCursors(storage)
  const stack = createStack(parts)
  const { startOne } = createStarts(parts, { storage, verifier, signals, tickets, claims, stack, pause })

  function status() {
    const state = storage.identify()
    if (!state) return { reason: 'unavailable' } as const
    const entries = state.entries.map((row) => {
      const { file, id, version, status, reason, parallel, startsPerDay, existing, deferred, next, missed } = row
      return {
        file,
        id,
        version,
        status,
        ...(reason ? { reason } : {}),
        ...tickets.word(id),
        ...claims.word(row),
        parallel: parallel ?? 1,
        ...(startsPerDay && { startsPerDay }),
        ...(existing && { existing }),
        queued: deferred?.length ?? 0,
        next,
        missed
      }
    })
    return { actor: state.actor, entries }
  }

  async function approveActivation(input: RunStart, definition: WorkflowDefinition): Promise<Outcome> {
    const { id, version, file } = input.plan
    const live = await parts.preview({ id, version, file })
    if ('reason' in live) return live
    if (live.plan.file !== file) return { reason: 'changed' }
    if (!live.plan.permissions.length) return { reason: 'denied' }
    if (!live.plan.permissions.every((p) => input.keys.includes(p.key))) return { reason: 'denied' }

    if (!startsAlone(allOf(definition, live.calls), parts.unattended)) return { reason: 'unattended' }
    return parts.approve(live.plan, live.calls, input)
  }

  async function activate(input: RunActivation): Promise<Outcome> {
    await parts.ready
    const { id, version, file } = input.plan
    const state = storage.identify()
    if (!state) return { reason: 'unavailable' }
    const doc = await parts.library.version({ id, version })
    if ('reason' in doc || doc.file !== file || (await verifier.outdated({ id, version }))) return { reason: 'changed' }
    const trigger = triggerOf(doc.definition)
    if (!trigger || trigger.kind === 'manual' || unwatchedPath(trigger)) return { reason: 'invalidDefinition' }
    if (input.existing && !takesExisting(trigger)) return { reason: 'invalidDefinition' }
    if (!(await verifier.acyclic(doc.definition, state.entries))) return { reason: 'loop' }
    if (!assigned(doc.definition, state.actor)) return { reason: 'denied' }
    if (!valuesBefore(doc.definition) || Object.keys(input.values).length) return { reason: 'inputs' }
    const all = runs.list()
    if ('reason' in all) return all
    const initial = await baseline(trigger, source, all.runs)
    if (!initial) return { reason: 'unavailable' }
    const grant = await approveActivation(input, doc.definition)
    if ('reason' in grant) return grant
    const row: Activation = {
      id,
      version,
      file,
      actor: state.actor,
      keys: input.keys,
      environment,
      trigger,
      ...initial,
      missed: 0,
      status: 'active',
      unattended: true,
      since: source.now(),
      ...chosen(input, trigger, state.entries),
      ...carried(state.entries, doc.definition, trigger),
      nonce: crypto.randomUUID()
    }
    if (!storage.register(row, state.entries)) return { reason: 'conflict' }
    tickets.forget(id)
    parts.changed('')
    return { ok: true }
  }

  /** Was ein Mensch im Dialog wählt. Wer es nicht nennt (Editor), ändert es nicht. */
  function chosen(
    input: RunActivation,
    trigger: Activation['trigger'],
    rows: readonly Activation[]
  ): Pick<Activation, 'parallel' | 'startsPerDay' | 'existing'> {
    const before = rows.find((entry) => entry.id === input.plan.id)
    const { parallel = before?.parallel, startsPerDay = before?.startsPerDay } = input
    const existing = input.existing ?? (before?.existing && takesExisting(trigger))
    return {
      ...(parallel && { parallel }),
      ...(startsPerDay && { startsPerDay }),
      ...(existing && { existing: true as const })
    }
  }

  /**
   * Speichern und neu Einschalten, auch nach einer Pause, verlieren nicht, was schon wartet; das verwirft nur das
   * Ausschalten. Passt ein Wert nicht zu den Eingaben der neuen Fassung, fällt das Vorkommnis weg.
   */
  function carried(
    rows: readonly Activation[],
    definition: WorkflowDefinition,
    trigger: Activation['trigger']
  ): Pick<Activation, 'deferred'> {
    const before = rows.find((entry) => entry.id === definition.id)
    if (!before || !sameJson(before.trigger, trigger)) return {}
    const deferred = before.deferred?.filter(({ values }) => inputs(definition, values))
    return deferred?.length ? { deferred } : {}
  }

  /** Setzt aus, bis ein Mensch neu einschaltet, immer mit einem Grund. */
  function pause(row: Activation, reason: NonNullable<Activation['reason']>, patch: Partial<Activation> = {}): Failure {
    if (storage.replace(row, { ...patch, status: 'paused', reason })) parts.changed('')
    return { reason: 'changed' }
  }

  /** Seit dem letzten Durchgang hat eine Aktivierung etwas übernommen. */
  let taken = false

  /** Solange nur die Fastlane startet, merkt sich jedes neue Vorkommnis das: Es setzt nie etwas aus (workflows/88). */
  const arriving = (fresh: Deferred[]): Deferred[] =>
    parts.lane?.holds() ? fresh.map((one) => ({ ...one, held: true })) : fresh

  /**
   * Was `collect` für die Aktivierung fand, übernehmen; starten tut es `drain`. Die Werte brauchen nur die Definition; Fassung,
   * Rechte und Zuständigkeit prüft jeder Start selbst, und bis dahin steht das Vorkommnis schon in der Ablage.
   */
  async function settle(
    row: Activation,
    page: WindowConnection | undefined,
    collect: (all: WorkflowRun[]) => Promise<Found> | Found
  ): Promise<Settled> {
    const all = runs.list()
    if ('reason' in all) return 'late'
    const update = await collect(all.runs)
    if (update === 'unreadable') return 'late'
    if (!update) return { ok: true }
    const doc = update.events.length ? await verifier.read(row) : undefined
    // Ohne Fenster bleibt der Anlass: Cursor und Zustand rücken erst vor, wenn er übernommen ist.
    if ((doc && 'wait' in doc) || (parts.owns && !parts.owns(page))) return 'late'
    if (doc && 'paused' in doc) return pause(row, doc.paused)
    const fresh = doc ? collected(update.events, doc.definition, all.runs) : []
    if ('paused' in fresh) return pause(row, fresh.paused, update.patch)
    const deferred = queued(row, row.trigger, arriving(fresh))
    if (!deferred) return pause(row, 'backlog', update.patch)
    // Cursor und wartende Vorkommnisse in einem Zug: Danach ist jedes entweder hier oder gestartet.
    const reserved = storage.replace(row, fresh.length ? { ...update.patch, deferred } : update.patch)
    if (!reserved) return 'late'
    signals.keep(reserved, update.events)
    taken = true
    parts.changed('')
    return { ok: true }
  }

  /**
   * Startet, was wartet und jetzt darf, über alle Aktivierungen in der Reihenfolge des Stapels; der Rest bleibt für den
   * nächsten Takt und hält Spätere nicht auf. Gibt je Aktivierung den Grund, aus dem es bei ihr nicht weiterging.
   */
  async function drain(page?: WindowConnection): Promise<ReadonlyMap<string, Failure>> {
    taken = false
    const current = new Map(active(page)?.map((row) => [row.id, row]))
    const failures = new Map<string, Failure>()
    for (const { id, item } of stack.ordered([...current.values()])) {
      const row = current.get(id)
      if (!row) continue
      const next = await startOne(row, page, item)
      if ('row' in next) current.set(id, next.row)
      else current.delete(id)
      if ('reason' in next) failures.set(id, next)
    }
    const rows = storage.read()?.entries ?? []
    signals.prune(rows)
    claims.tell(rows)
    return failures
  }

  /** Aktive Aktivierungen, `undefined`, wenn die Ablage gerade nicht lesbar ist oder das Fenster fehlt; eine mit einem Pfad außerhalb des Wächters setzt aus, mit diesem Grund als Wort. */
  function active(page?: WindowConnection) {
    if (parts.owns && !parts.owns(page)) return undefined
    return storage.read()?.entries.filter((entry) => {
      if (entry.status !== 'active' || !unwatchedPath(entry.trigger)) return entry.status === 'active'
      if (storage.replace(entry, { status: 'paused', reason: 'unwatched-path' })) parts.changed('')
      return false
    })
  }

  /** Ereignisse und das Öffnen (`open`), die noch nicht jede Aktivierung übernehmen konnte, in ihrer Reihenfolge. */
  let late: Array<CoreEvent | 'open'> = []

  /**
   * Bietet jeder Aktivierung an, was noch offen ist, und nimmt danach auf, was schon passte. Konnte eine etwas nicht
   * übernehmen, bekommt sie auch das Spätere erst beim nächsten Mal: Ihr Cursor darf das Frühere nicht überspringen.
   * Für die übrigen ist es dann schon bekannt.
   */
  async function settleLate(page?: WindowConnection) {
    if (late.length) await offerLate(page)
    if (late.length) return
    for (const row of active(page) ?? [])
      if (row.existing) await settle(row, page, (all) => existingPulls(row, environment, parts.facts?.(), source, all))
  }

  async function offerLate(page?: WindowConnection) {
    const behind = new Set<string>()
    const kept: typeof late = []
    for (const cause of late) {
      const rows = active(page)
      for (const row of rows ?? []) {
        if (behind.has(row.id)) continue
        const found = (all: WorkflowRun[]) =>
          cause === 'open' ? caughtUp(row, source, all) : observe(row, cause, source, all)
        if ((await settle(row, page, found)) === 'late') behind.add(row.id)
      }
      if (!rows || behind.size) kept.push(cause)
    }
    // Das Journal hält sie alle: Nachlesen wie beim Öffnen, statt die ältesten zu verlieren.
    late = kept.length > MOST_LATE ? ['open'] : kept
  }

  /**
   * Ein Ereignis aus dem Strom des Hauptprozesses: weckt passende Aktivierungen und Warteknoten. Es steht schon in `late`:
   * So warten alle Ereignisse eines Lesens im Stapel, bevor das erste startet.
   */
  async function wake(event: CoreEvent, page?: WindowConnection) {
    await settleLate(page)
    if (taken) await drain(page)
    if (!late.length) cursors.settled(event.id)
    await waits(page, { kind: 'event', event })
  }

  /**
   * Einmal je Öffnen der Umgebung (auch beim ersten Monitor nach dem Start der App): Verpasstes über den Cursor
   * nachlesen und den Zustand mit dem Stempel vergleichen; Warteknoten ebenso.
   */
  async function open(page?: WindowConnection) {
    for (const entry of active(page) ?? []) if (await verifier.unconsented(entry)) pause(entry, 'rights')
    if (!late.includes('open')) late.push('open')
    await settleLate(page)
    await drain(page)
    await waits(page, { kind: 'open' })
  }

  /** Zeitpläne, Zeitgeber und was noch auf seinen Start wartet; kein Zustand eines Auslösers wird abgefragt. */
  async function tick(page?: WindowConnection) {
    if (parts.owns && !parts.owns(page)) return
    active(page)
    await settleLate(page)
    if (!late.length) cursors.advance(source.now())
    for (const entry of storage.read()?.entries ?? []) {
      if (entry.trigger.kind !== 'schedule' || entry.status === 'paused') continue
      if (entry.status === 'active') await settle(entry, page, () => scheduled(entry, source))
      else {
        const checked = await verifier.verify(entry, page)
        if ('paused' in checked) pause(entry, checked.paused)
      }
    }
    await drain(page)
    await waits(page, { kind: 'tick' })
  }

  async function catchUp(input: CatchUp, page?: WindowConnection): Promise<Outcome> {
    const row = storage.read()?.entries.find((r) => r.file === input.file)
    if (!row || row.status !== 'waiting' || row.next !== input.next) return { reason: 'conflict' }
    const checked = await verifier.verify(row, page)
    if ('paused' in checked) return pause(row, checked.paused)
    const settled = 'wait' in checked ? 'late' : await settle(row, page, () => scheduled(row, source, input.decision))
    if (settled === 'late') return { reason: 'unavailable' }
    return 'reason' in settled ? settled : ((await drain(page)).get(row.id) ?? settled)
  }
  function deactivate(file: string): Outcome {
    const row = storage.read()?.entries.find((entry) => entry.file === file)
    if (!storage.remove(file)) return { reason: 'unavailable' }
    if (row) tickets.forget(row.id)
    parts.changed('')
    return { ok: true }
  }
  const serially = createQueue()
  const listed = serially(drain)
  const woken = serially(wake)
  let listing = false
  return {
    status,
    activate: serially(activate),
    deactivate: serially(deactivate),
    tick: serially(tick),
    /** Startet, was wartet und jetzt darf; die Fastlane fragt so, bevor die übrige Arbeit weitergeht (workflows/88). */
    drain: listed,
    catchUp: serially(catchUp),
    async wake(event: CoreEvent, page?: WindowConnection) {
      late.push(event)
      await woken(event, page)
    },
    open: serially(open),
    /**
     * Die Sessions sind neu gelesen: Der Status, auf den eine Aktivierung mit einem Ticket wartet, kann jetzt bekannt
     * sein. Die Liste kommt oft neu; ohne eine solche und während eines Durchgangs kostet sie nichts.
     */
    async listed(page?: WindowConnection) {
      if (listing || !tickets.awaitsStatus()) return
      listing = true
      await listed(page).finally(() => (listing = false))
    }
  }
}
