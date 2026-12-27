/**
 * Der Controller auf dem Buch aus 01 (`book.ts`, `delivery.ts`). Ohne
 * `keeping` lebt er nur im Speicher und belegt, dass die Nachrichten an der
 * Pipe für Fake und Vertrag dieselbe Form haben; `submit` steht dann für die
 * Bestätigung im App-Rahmen. Mit `keeping` (agent-driven-interactions/04,
 * `stored-controller.ts`) schreibt er jede Änderung zuerst in den Speicher und
 * übernimmt sie erst danach ins Buch; eine Bestätigung über `ackThrough` geht
 * nur über den Speicher.
 *
 * Besitz kommt vor jeder anderen Prüfung: Eine fremde oder unbekannte ID ist
 * `unauthorized`, bevor ein Cursor oder eine Version gelesen wird.
 *
 * Ablauf (Q37): Jedes Lesen einer Interaktion, auch nach einem Neustart, lässt
 * sie ablaufen, sobald `now` ihr Ablaufdatum erreicht; das Ereignis `expired`
 * geht wie eine Antwort mit Zustellauftrag in den Speicher, bei einer
 * Informationsseite ohne Auftrag (sie erwartet keine Antwort). Ein Zeitgeber zum
 * frühesten Ablaufdatum weckt wartende Aufrufe; `dispose` hält ihn an.
 *
 * Zustellung (agent-driven-interactions/08, Q28): Aktiv zugestellt wird nur an
 * ein offenes wait_for_response; ohne es bleibt der Auftrag ausstehend, bis ein
 * Lauf derselben Session mit gültigem Grant ihn abholt und bestätigt. Der
 * Controller startet nie selbst einen Lauf. `reassign` ordnet eine Seite
 * ausdrücklich einer anderen Session zu (Q36, `handover.ts`).
 */
import {
  closeInBook,
  createInBook,
  EMPTY_BOOK,
  ownInteraction,
  replaceEnvironment,
  restoreInBook,
  reviseInBook,
  storeInteraction,
  type Written
} from '../../shared/interactions/book'
import {
  deliveryStatus,
  nextView,
  readEvents,
  type InteractionView,
  type OutstandingDelivery
} from '../../shared/interactions/delivery'
import type { CheckpointView } from '../../shared/interactions/checkpoint'
import { handOver, type HandoverTarget } from '../../shared/interactions/handover'
import type { InteractionEventId, InteractionId } from '../../shared/interactions/ids'
import {
  expireIfDue,
  isDue,
  isFinal,
  isOpen,
  type Interaction,
  type Owner
} from '../../shared/interactions/interaction'
import type { InteractionInput, InteractionRequest } from '../../shared/interactions/mcp'
import {
  interactionCapabilities,
  LIST_PAGE_SIZE,
  stateView,
  withTerminalLink,
  type ListPage,
  type ResponsePage
} from '../../shared/interactions/mcp-results'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import { submitResponse } from '../../shared/interactions/responses'
import { restoreFromHistory, type StoredVersion } from '../../shared/interactions/versions'
import type { C4Model } from '../../shared/interactions/c4/model'
import { reviseArchitecture } from '../../shared/interactions/c4/revision'
import type {
  InteractionAnswer,
  InteractionCaller,
  InteractionController,
  InteractionWait
} from '../ports/interaction-controller'
import { memoryKeeping, type BookKeeping } from './book-keeping'
import { waitListeners, waitOnBook } from './book-wait'
import { isCoreRequest } from './core-request'
import { createExpiryTimer } from './expiry-timer'

interface BookControllerParts {
  now(): number
  newId(): InteractionId
  newEventId(): InteractionEventId
}

const ownerOf = ({ environmentId, workdir, principal, sessionId }: InteractionCaller): Owner => ({
  environmentId,
  ...(workdir !== undefined && { workdir }),
  principal,
  sessionId
})

const answer = (result: object | Refusal): InteractionAnswer => ('reason' in result ? result : { value: result })

export function createBookController(parts: BookControllerParts, keeping: BookKeeping = memoryKeeping()) {
  let book = EMPTY_BOOK
  const restored = new Set<string>()
  const watchers = new Set<() => void>()
  /** Offene wait_for_response je Interaktion: Sie erhalten ein neues Ereignis sofort. */
  const waiting = new Map<InteractionId, number>()
  const listeners = new Set<(interaction: Interaction, before?: Interaction) => void>()
  /** Wer erfährt, dass eine Session wartet oder eine Antwort bekam (Q94). */
  const waits = waitListeners()
  /** Meldet eine gespeicherte Änderung, bei einem Schreibschritt mit dem Stand davor (neue Fassung, Ticket 17). */
  const changed = (interaction: Interaction, before?: Interaction) => {
    if (interaction.expiresAt !== undefined) queueMicrotask(schedule)
    for (const watcher of [...watchers]) watcher()
    for (const listener of [...listeners]) listener(interaction, before)
  }
  /** Wie oft der Speicher eine veraltete Basis meldete; `synced` liest dann neu. */
  let conflicts = 0
  const kept = <R extends Refusal | undefined>(refused: R): R => {
    if (refused?.reason === 'conflict') conflicts++
    return refused
  }

  /**
   * Lässt eine fällige Interaktion ablaufen: erst gespeichert, dann im Buch.
   * Scheitert der Speicher, bleibt sie, wie sie war, und das nächste Lesen versucht es wieder;
   * eine veraltete Basis liest die Umgebung vorher neu.
   */
  function expire(interaction: Interaction): Interaction {
    if (isFinal(interaction.state) || !isDue(interaction, parts.now())) return interaction
    const due = expireIfDue(interaction, parts.now(), parts.newEventId())
    if (!due) return interaction
    // Eine Informationsseite erwartet keine Antwort: Ihr Ablauf ist ein Ereignis, aber kein Zustellauftrag.
    const refused = kept(
      interaction.mode === 'informational'
        ? keeping.save(interaction, due.interaction)
        : keeping.commit(interaction, { ...due, repeated: false })
    )
    if (refused?.reason === 'conflict') resync(interaction.owner.environmentId)
    if (refused) return interaction
    book = storeInteraction(book, due.interaction)
    changed(due.interaction)
    return due.interaction
  }

  /** Der Zeitgeber zum frühesten Ablaufdatum einer offenen Interaktion im Buch, mit Rückzug, wenn der Speicher scheitert. */
  const expiry = createExpiryTimer({
    now: parts.now,
    nextExpiry() {
      const next = Math.min(
        ...Object.values(book.interactions).flatMap((item) =>
          item.expiresAt !== undefined && isOpen(item.state) ? [item.expiresAt] : []
        )
      )
      return Number.isFinite(next) ? next : undefined
    },
    expireDue: () =>
      Object.values(book.interactions)
        .map(expire)
        .every((item) => !isOpen(item.state) || !isDue(item, parts.now()))
  })
  const schedule = expiry.schedule

  /**
   * Holt die gespeicherten Interaktionen einer Umgebung einmal ins Buch; ein
   * unlesbarer Speicher wird später neu gefragt (`false`).
   */
  function restore(environmentId: string): boolean {
    if (restored.has(environmentId)) return true
    const stored = keeping.restore(environmentId)
    if (!stored) return false
    restored.add(environmentId)
    for (const interaction of stored) if (!book.interactions[interaction.id]) book = restoreInBook(book, interaction)
    for (const interaction of stored) expire(book.interactions[interaction.id] ?? interaction)
    schedule()
    return true
  }

  /** Liest die Umgebung neu aus dem Speicher: Was die Datei nicht mehr hat, verlässt das Buch. */
  function resync(environmentId: string): void {
    const stored = keeping.restore(environmentId)
    if (!stored) return
    restored.add(environmentId)
    const before = book
    book = replaceEnvironment(book, environmentId, stored)
    const gone = Object.values(before.interactions).filter(
      (item) => item.owner.environmentId === environmentId && !book.interactions[item.id]
    )
    for (const interaction of [...gone, ...stored]) changed(interaction)
  }

  /**
   * Ein Schritt am Buch. Meldet der Speicher dabei eine veraltete Basis, liest
   * er die Umgebung neu und versucht den Schritt einmal am frischen Stand.
   */
  function synced<T>(environmentId: string, step: () => T): T {
    const before = conflicts
    const first = step()
    if (conflicts === before) return first
    resync(environmentId)
    return step()
  }

  const own = (caller: InteractionCaller, id: InteractionId): Interaction | Refusal => {
    if (!restore(caller.environmentId)) return refuse('unavailable')
    const interaction = ownInteraction(book, ownerOf(caller), id)
    return 'reason' in interaction ? interaction : expire(interaction)
  }

  /** wait_for_response am Buch (`book-wait.ts`); meldet Beginn und Antwort (Q94). */
  const waitFor = (caller: InteractionCaller, id: InteractionId, after: number, waitMs: number, signal: AbortSignal) =>
    waitOnBook(
      {
        now: parts.now,
        own: () => own(caller, id),
        offer,
        watchers,
        waiting,
        announce: waits.announcer(ownerOf(caller))
      },
      { id, afterSequence: after, waitMs, signal }
    )

  /** Ein Ergebnis mit Ereignis ist ein Zustellversuch. */
  function offer(interaction: Interaction, view: InteractionView): InteractionAnswer {
    if (view.event) keeping.offered(interaction, view.event)
    return { value: view }
  }

  /** Erst gespeichert, dann im Buch: Scheitert der Speicher, bleibt alles, wie es war. */
  function keep(written: Written): Refusal | undefined {
    if (written.repeated) return undefined
    const before = book.interactions[written.interaction.id]
    const refused = keeping.refuses(written.interaction) ?? kept(keeping.save(before, written.interaction))
    if (refused) return refused
    book = written.book
    changed(written.interaction, before)
    return undefined
  }

  function write(result: Written | Refusal): InteractionAnswer {
    if ('reason' in result) return result
    return keep(result) ?? { value: stateView(result.interaction) }
  }

  /** Anlegen; die Antwort trägt den Verweis für Terminals (I2). */
  const create = async (
    caller: InteractionCaller,
    input: InteractionInput<'create_interaction'>,
    signal: AbortSignal
  ) => withTerminalLink(await createPage(caller, input, signal))

  async function createPage(
    caller: InteractionCaller,
    input: InteractionInput<'create_interaction'>,
    signal: AbortSignal
  ) {
    const created = synced(caller.environmentId, () => {
      if (!restore(caller.environmentId)) return refuse('unavailable')
      const made = createInBook(book, ownerOf(caller), input, { now: parts.now(), newId: parts.newId })
      if ('reason' in made) return made
      return keep(made) ?? made
    })
    if ('reason' in created) return created
    // Nach einer Neuzuordnung gehört die gemerkte Interaktion einer anderen Session.
    const mine = ownInteraction(book, ownerOf(caller), created.interaction.id)
    if ('reason' in mine) return mine
    // Eine Informationsseite wartet nie (specs/mcp/README.md, Betriebsregeln): Sie hat keine Antwort.
    if (created.waitMs > 0 && created.interaction.mode !== 'informational')
      return waitFor(caller, created.interaction.id, 0, created.waitMs, signal)
    return answer(nextView(created.interaction, 0))
  }

  function responses(caller: InteractionCaller, input: InteractionInput<'get_response'>): InteractionAnswer {
    const interaction = own(caller, input.interactionId)
    if ('reason' in interaction) return interaction
    const page = readEvents(interaction, input.afterSequence, input.ackThrough)
    if ('reason' in page) return page
    // Holt der Agent die Antwort selbst ab, gilt sie wie im offenen Warten als beantwortet (Q94).
    if (page.events.length > 0) waits.announcer(ownerOf(caller))('answered', interaction)
    if (page.interaction !== interaction) {
      const acked = keeping.acknowledge(interaction, page.acknowledged)
      if ('reason' in acked) return kept(acked)
      book = storeInteraction(book, acked)
      changed(acked)
    }
    const result: ResponsePage = {
      interactionId: interaction.id,
      events: page.events,
      cursor: page.cursor,
      acknowledged: page.acknowledged
    }
    return { value: result }
  }

  function state(caller: InteractionCaller, input: InteractionInput<'get_state'>): InteractionAnswer {
    const interaction = own(caller, input.interactionId)
    if ('reason' in interaction) return interaction
    if (input.version !== undefined && input.version !== interaction.version) return refuse('conflict', '/version')
    return { value: stateView(interaction) }
  }

  function list(caller: InteractionCaller, input: InteractionInput<'list_interactions'>): InteractionAnswer {
    if (!restore(caller.environmentId)) return refuse('unavailable')
    const owner = ownerOf(caller)
    const mine = Object.values(book.interactions)
      .filter((interaction) => !('reason' in ownInteraction(book, owner, interaction.id)))
      .map(expire)
      .filter((item) => (input.state ?? item.state) === item.state && (input.cursor ?? '') < item.id)
      .sort((a, b) => (a.id < b.id ? -1 : 1))
    const page = mine.slice(0, LIST_PAGE_SIZE)
    const last = page.at(-1)
    const result: ListPage = {
      interactions: page.map(stateView),
      ...(mine.length > page.length && last && { next: last.id })
    }
    return { value: result }
  }

  function capabilities(input: InteractionInput<'get_capabilities'>): InteractionAnswer {
    if (input.majorVersion !== undefined && input.majorVersion !== 1) return refuse('unsupported', '/majorVersion')
    return { value: interactionCapabilities(keeping.scope) }
  }

  /** Ein Schritt am Buch der geladenen Umgebung des Aufrufers, gespeichert wie `write`. */
  function restoredWrite(caller: InteractionCaller, step: () => Written | Refusal): InteractionAnswer {
    return synced(caller.environmentId, () => (restore(caller.environmentId) ? write(step()) : refuse('unavailable')))
  }

  async function call(
    caller: InteractionCaller,
    request: InteractionRequest,
    signal: AbortSignal
  ): Promise<InteractionAnswer> {
    if (!isCoreRequest(request)) return refuse('unsupported')
    switch (request.tool) {
      case 'get_capabilities':
        return capabilities(request.input)
      case 'create_interaction':
        return create(caller, request.input, signal)
      case 'update_interaction':
        return restoredWrite(caller, () => reviseInBook(book, ownerOf(caller), request.input, parts.now()))
      case 'wait_for_response': {
        const { interactionId, afterSequence, waitMs = 0 } = request.input
        return waitFor(caller, interactionId, afterSequence, waitMs, signal)
      }
      case 'get_response':
        return synced(caller.environmentId, () => responses(caller, request.input))
      case 'get_state':
        return state(caller, request.input)
      case 'list_interactions':
        return list(caller, request.input)
      case 'close_interaction':
        return restoredWrite(caller, () => closeInBook(book, ownerOf(caller), request.input, parts.newEventId()))
    }
  }

  /**
   * Eine bestätigte Antwort aus dem App-Rahmen: erst gespeichert (Ereignis,
   * Stand, Zustellauftrag), dann im Buch; weckt wartende Aufrufe.
   */
  function submit(id: InteractionId, raw: unknown): InteractionAnswer {
    const environmentId = book.interactions[id]?.owner.environmentId
    return environmentId === undefined
      ? refuse('unauthorized', '/interactionId')
      : synced(environmentId, () => submitOnce(id, raw))
  }

  function submitOnce(id: InteractionId, raw: unknown): InteractionAnswer {
    const known = book.interactions[id]
    if (!known) return refuse('unauthorized', '/interactionId')
    const interaction = expire(known)
    const submitted = submitResponse(interaction, raw, parts.now())
    if ('reason' in submitted) return submitted
    if (submitted.repeated) return { value: submitted.event }
    const refused = kept(keeping.commit(interaction, submitted))
    if (refused) return refused
    book = storeInteraction(book, submitted.interaction)
    changed(submitted.interaction)
    return { value: submitted.event }
  }

  /** Eine Aktion des Nutzers auf dem aktuellen Stand einer Interaktion, im Takt ihrer Umgebung (Q36, Ticket 17). */
  function withCurrent(id: InteractionId, act: (current: Interaction) => InteractionAnswer): InteractionAnswer {
    const environmentId = book.interactions[id]?.owner.environmentId
    if (environmentId === undefined) return refuse('unauthorized', '/interactionId')
    return synced(environmentId, () => {
      const known = book.interactions[id]
      return known ? act(expire(known)) : refuse('unauthorized', '/interactionId')
    })
  }

  /**
   * Ordnet eine Seite ausdrücklich einem anderen Empfänger derselben Umgebung zu
   * (Q36, Q29, `handover.ts`): erst gespeichert, dann im Buch; weckt wartende
   * Aufrufe, der alte Empfänger ist danach `unauthorized`.
   */
  function reassign(id: InteractionId, target: HandoverTarget, carry: boolean, expected?: number): InteractionAnswer {
    return withCurrent(id, (current) => {
      const handed = handOver(current, target, carry, expected)
      if ('reason' in handed) return handed
      const refused = kept(keeping.save(current, handed))
      if (refused) return refused
      book = storeInteraction(book, handed)
      changed(handed)
      return { value: stateView(handed) }
    })
  }

  /** Die gemerkten Fassungen einer Interaktion (Ticket 17), die älteste zuerst; leer, solange der Speicher sie nicht hat. */
  function versions(id: InteractionId): readonly StoredVersion[] {
    const interaction = book.interactions[id]
    return (interaction && keeping.versions(interaction)) ?? []
  }

  /**
   * Stellt eine frühere Fassung aus dem Verlauf als neue her (Q34, Ticket 17): eine Aktion des Nutzers im Rahmen,
   * nie des Agenten. `expected` ist die Fassung, die der Nutzer sah; erst gespeichert, dann im Buch. Der Agent sieht
   * die neue Fassung über get_state; sein nächstes update_interaction auf der alten ist `conflict`.
   */
  function restoreVersion(id: InteractionId, version: number, expected: number): InteractionAnswer {
    return withCurrent(id, (current) => {
      const stored = keeping.versions(current)?.find((item) => item.version === version)
      if (!stored) return refuse('invalid_input', '/version')
      const restored = restoreFromHistory(current, stored, expected, parts.now())
      if ('reason' in restored) return restored
      const refused = keeping.refuses(restored) ?? kept(keeping.save(current, restored))
      if (refused) return refused
      book = storeInteraction(book, restored)
      changed(restored, current)
      return { value: stateView(restored) }
    })
  }

  /**
   * Übernimmt einen Vorschlag zum C4-Modell als neue Fassung (Ticket 51, `c4/revision.ts`): eine Aktion des Nutzers.
   * Wie die Wiederherstellung erst gespeichert, dann im Buch; eine veraltete `expected` ist `conflict`.
   */
  function reviseModel(id: InteractionId, model: C4Model, expected: number): InteractionAnswer {
    return withCurrent(id, (current) => {
      const revised = reviseArchitecture(current, model, expected, parts.now())
      if ('reason' in revised) return revised
      const refused = keeping.refuses(revised) ?? kept(keeping.save(current, revised))
      if (refused) return refused
      book = storeInteraction(book, revised)
      changed(revised, current)
      return { value: stateView(revised) }
    })
  }

  /** Die unbestätigten Aufträge der Umgebung für die Session, der die Seite jetzt gehört (Q28). */
  function deliveries(environmentId: string): OutstandingDelivery[] {
    if (!restore(environmentId)) return []
    return (keeping.pending(environmentId) ?? []).flatMap((job) => {
      const interaction = book.interactions[job.interactionId]
      const event = interaction?.events[job.sequence - 1]
      if (!interaction || !event || job.sequence <= interaction.acknowledged) return []
      const { interactionId, eventId, sequence, attempts } = job
      const status = deliveryStatus(attempts, waiting.has(interactionId))
      return [
        { interactionId, eventId, sequence, kind: event.kind, sessionId: interaction.owner.sessionId, attempts, status }
      ]
    })
  }

  const controller: InteractionController & {
    submit: typeof submit
    reassign: typeof reassign
    versions: typeof versions
    restoreVersion: typeof restoreVersion
    reviseModel: typeof reviseModel
    deliveries: typeof deliveries
    book(): typeof book
    /** Die Interaktionen einer Umgebung, mit den gespeicherten. */
    interactionsOf(environmentId: string): Interaction[]
    /** Meldet jede gespeicherte Änderung einer Interaktion, nach einem Schreibschritt mit dem Stand davor. */
    onChange(listener: (interaction: Interaction, before?: Interaction) => void): () => void
    /** Meldet Beginn und Antwort jedes `wait_for_response` (Q94). */
    onWait(listener: (wait: InteractionWait) => void): () => void
    /** Hält den Zeitgeber des Ablaufs an. */
    dispose(): void
    /** Die gespeicherte Ansicht einer Interaktion. */
    viewOf(id: InteractionId): CheckpointView | undefined
    /** Speichert die Ansicht zum aktuellen Stand der Interaktion. */
    keepView(id: InteractionId, view: CheckpointView): Refusal | undefined
  } = {
    call,
    submit,
    reassign,
    versions,
    restoreVersion,
    reviseModel,
    deliveries,
    book: () => book,
    interactionsOf(environmentId) {
      restore(environmentId)
      return Object.values(book.interactions)
        .filter((item) => item.owner.environmentId === environmentId)
        .map(expire)
    },
    dispose: expiry.dispose,
    viewOf: (id) => keeping.viewOf(id),
    keepView(id, view) {
      const environmentId = book.interactions[id]?.owner.environmentId
      if (environmentId === undefined) return refuse('unauthorized', '/interactionId')
      return synced(environmentId, () => {
        const interaction = book.interactions[id]
        return interaction ? kept(keeping.keepView(interaction, view)) : refuse('unauthorized', '/interactionId')
      })
    },
    onChange(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    onWait: waits.listen
  }
  return controller
}
