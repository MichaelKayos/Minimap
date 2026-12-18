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
 * geht wie eine Antwort mit Zustellauftrag in den Speicher. Ein Zeitgeber zum
 * frühesten Ablaufdatum weckt wartende Aufrufe; `dispose` hält ihn an.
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
  acknowledge,
  nextView,
  readEvents,
  waitDeadline,
  waitStep,
  type InteractionView
} from '../../shared/interactions/delivery'
import type { InteractionEvent } from '../../shared/interactions/events'
import type { CheckpointView } from '../../shared/interactions/checkpoint'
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
  type CapabilityScope,
  type ListPage,
  type ResponsePage
} from '../../shared/interactions/mcp-results'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import { submitResponse, type Submitted } from '../../shared/interactions/responses'
import type { InteractionAnswer, InteractionCaller, InteractionController } from '../ports/interaction-controller'
import { createExpiryTimer } from './expiry-timer'

interface BookControllerParts {
  now(): number
  newId(): InteractionId
  newEventId(): InteractionEventId
}

/**
 * Wo das Buch dauerhaft liegt. Jeder Schreibschritt gibt `undefined`, wenn
 * der Stand gespeichert ist, sonst den Grund; dann bleibt das Buch, wie es war.
 */
export interface BookKeeping {
  /** Was der Controller umsetzt; get_capabilities nennt nur das. Ohne: alles aus dem Vertrag. */
  scope?: CapabilityScope
  /** Ein Grund, warum ein Inhalt (Anlage oder neue Fassung) nicht umgesetzt ist. */
  refuses(interaction: Interaction): Refusal | undefined
  /** Die gespeicherten Interaktionen einer Umgebung; `undefined`, wenn der Speicher gerade nicht lesbar ist (dann `unavailable`). */
  restore(environmentId: string): readonly Interaction[] | undefined
  /** Ein neuer Stand ohne Antwort; `before` fehlt bei einer Anlage. */
  save(before: Interaction | undefined, after: Interaction): Refusal | undefined
  /** Eine bestätigte Antwort mit Ereignis und Zustellauftrag in einem Zug. */
  commit(before: Interaction, submitted: Submitted): Refusal | undefined
  /** Die Empfangsbestätigung bis `through`; zurück kommt der neue Stand. */
  acknowledge(interaction: Interaction, through: number): Interaction | Refusal
  /** Ein Ereignis ging an den Agenten (Zustellversuch, noch keine Bestätigung). */
  offered(interaction: Interaction, event: InteractionEvent): void
  /** Die gespeicherte Ansicht (lokale Auswahl, Q33); nach einem Neustart aus dem Speicher. */
  viewOf(id: InteractionId): CheckpointView | undefined
  /** Speichert nur die Ansicht zum aktuellen Stand; Anlage, Fassung und Antwort behalten sie. */
  keepView(interaction: Interaction, view: CheckpointView): Refusal | undefined
}

/** Nur im Speicher: alles erlaubt, nichts zu schreiben. */
function memoryKeeping(): BookKeeping {
  const views = new Map<InteractionId, CheckpointView>()
  return {
    refuses: () => undefined,
    restore: () => [],
    save: () => undefined,
    commit: () => undefined,
    acknowledge: (interaction, through) => acknowledge(interaction, through),
    offered: () => undefined,
    viewOf: (id) => views.get(id),
    keepView(interaction, view) {
      views.set(interaction.id, view)
      return undefined
    }
  }
}

const ownerOf = ({ environmentId, workdir, principal, sessionId }: InteractionCaller): Owner => ({
  environmentId,
  ...(workdir !== undefined && { workdir }),
  principal,
  sessionId
})

const answer = (result: object | Refusal): InteractionAnswer => ('reason' in result ? result : { value: result })

/** Wartet auf die nächste Änderung, das Ende der Frist oder den Abbruch, was zuerst kommt. */
function nextChange(watchers: Set<() => void>, ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((done) => {
    const finish = () => {
      clearTimeout(timer)
      watchers.delete(finish)
      signal.removeEventListener('abort', finish)
      done()
    }
    const timer = setTimeout(finish, Math.max(ms, 0))
    watchers.add(finish)
    signal.addEventListener('abort', finish, { once: true })
  })
}

export function createBookController(parts: BookControllerParts, keeping: BookKeeping = memoryKeeping()) {
  let book = EMPTY_BOOK
  const restored = new Set<string>()
  const watchers = new Set<() => void>()
  const listeners = new Set<(interaction: Interaction) => void>()
  const changed = (interaction: Interaction) => {
    if (interaction.expiresAt !== undefined) queueMicrotask(schedule)
    for (const watcher of [...watchers]) watcher()
    for (const listener of [...listeners]) listener(interaction)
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
    const refused = kept(keeping.commit(interaction, { ...due, repeated: false }))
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

  /**
   * wait_for_response: höchstens `waitMs`. Ein Abbruch endet wie das Ende der
   * Frist mit `pending` und unverändertem Cursor; nichts am Buch ändert sich.
   */
  async function waitFor(
    caller: InteractionCaller,
    id: InteractionId,
    afterSequence: number,
    waitMs: number,
    signal: AbortSignal
  ): Promise<InteractionAnswer> {
    const deadline = waitDeadline(parts.now(), waitMs)
    for (;;) {
      const interaction = own(caller, id)
      if ('reason' in interaction) return interaction
      const now = signal.aborted ? deadline : parts.now()
      const step = waitStep(interaction, afterSequence, { now, deadline })
      if ('reason' in step) return step
      if (step.kind !== 'waiting') return offer(interaction, step.view)
      await nextChange(watchers, deadline - now, signal)
    }
  }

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
    changed(written.interaction)
    return undefined
  }

  function write(result: Written | Refusal): InteractionAnswer {
    if ('reason' in result) return result
    return keep(result) ?? { value: stateView(result.interaction) }
  }

  async function create(caller: InteractionCaller, input: InteractionInput<'create_interaction'>, signal: AbortSignal) {
    const created = synced(caller.environmentId, () => {
      if (!restore(caller.environmentId)) return refuse('unavailable')
      const made = createInBook(book, ownerOf(caller), input, { now: parts.now(), newId: parts.newId })
      if ('reason' in made) return made
      return keep(made) ?? made
    })
    if ('reason' in created) return created
    if (created.waitMs > 0) return waitFor(caller, created.interaction.id, 0, created.waitMs, signal)
    return answer(nextView(created.interaction, 0))
  }

  function responses(caller: InteractionCaller, input: InteractionInput<'get_response'>): InteractionAnswer {
    const interaction = own(caller, input.interactionId)
    if ('reason' in interaction) return interaction
    const page = readEvents(interaction, input.afterSequence, input.ackThrough)
    if ('reason' in page) return page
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
      .filter((interaction) => input.state === undefined || interaction.state === input.state)
      .filter((interaction) => input.cursor === undefined || interaction.id > input.cursor)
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

  const controller: InteractionController & {
    submit: typeof submit
    book(): typeof book
    /** Die Interaktionen einer Umgebung, mit den gespeicherten. */
    interactionsOf(environmentId: string): Interaction[]
    /** Meldet jede gespeicherte Änderung einer Interaktion. */
    onChange(listener: (interaction: Interaction) => void): () => void
    /** Hält den Zeitgeber des Ablaufs an. */
    dispose(): void
    /** Die gespeicherte Ansicht einer Interaktion. */
    viewOf(id: InteractionId): CheckpointView | undefined
    /** Speichert die Ansicht zum aktuellen Stand der Interaktion. */
    keepView(id: InteractionId, view: CheckpointView): Refusal | undefined
  } = {
    call,
    submit,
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
    }
  }
  return controller
}
