/**
 * Die Interaktionen einer Umgebung mit ihren gemerkten requestKeys, als
 * unveränderlicher Wert (Q9). Mehrere offene Interaktionen einer Session sind
 * voneinander unabhängig: Jede hat eigene Fassung, Revision und Sequenzen.
 *
 * Die Schreibaufrufe create, update und close prüfen zuerst die Eingabe, dann
 * den Besitz und erst dann den Schlüssel; nur eine gelungene Änderung merkt
 * ihn. Eine Interaktions-ID gibt kein Recht: Eine fremde oder unbekannte ID
 * ist `unauthorized`, ohne zu verraten, ob es sie gibt.
 */
import type { InteractionEventId, InteractionId, RequestKey } from './ids'
import {
  closeInteraction,
  openInteraction,
  readCloseRequest,
  readCreateRequest,
  readRevisionRequest,
  revisedContent,
  reviseInteraction,
  staleExpiry,
  type Interaction,
  type Owner
} from './interaction'
import { refuse, type Refusal } from './reasons'
import {
  EMPTY_LEDGER,
  lookupRequest,
  rememberRequest,
  requestFingerprint,
  requestSlot,
  restoreRequests,
  type RequestLedger,
  type RequestScope
} from './request-keys'

export interface InteractionBook {
  interactions: Readonly<Record<string, Interaction>>
  requests: RequestLedger
}

export const EMPTY_BOOK: InteractionBook = { interactions: {}, requests: EMPTY_LEDGER }

/** Ein Schreibaufruf mit Ergebnis: das neue Buch, die betroffene Interaktion und ob es eine Wiederholung war. */
export interface Written {
  book: InteractionBook
  interaction: Interaction
  repeated: boolean
}

const sameOwner = (a: Owner, b: Owner): boolean =>
  a.environmentId === b.environmentId && a.principal === b.principal && a.sessionId === b.sessionId

/** Die Interaktion, wenn sie dem Aufrufer gehört; sonst `unauthorized`. */
export function ownInteraction(
  book: InteractionBook,
  caller: Owner,
  id: InteractionId
): Interaction | Refusal<'unauthorized'> {
  const interaction = book.interactions[id]
  return interaction && sameOwner(interaction.owner, caller) ? interaction : refuse('unauthorized', '/interactionId')
}

/** Legt eine geänderte Interaktion im Buch ab, etwa nach einer Antwort oder einem Ablauf. */
export const storeInteraction = (book: InteractionBook, interaction: Interaction): InteractionBook => ({
  ...book,
  interactions: { ...book.interactions, [interaction.id]: interaction }
})

/** So viele Schlüssel merkt eine Interaktion höchstens; ältere fallen weg. */
const MAX_REQUEST_KEYS = 32

/** Eine gespeicherte Interaktion im Buch, mit ihren gemerkten Schlüsseln (Neustart). */
export const restoreInBook = (book: InteractionBook, interaction: Interaction): InteractionBook => ({
  interactions: { ...book.interactions, [interaction.id]: interaction },
  requests: restoreRequests(book.requests, interaction.id, interaction.requestKeys ?? [])
})

/**
 * Die Interaktionen einer Umgebung neu aus dem Speicher: Was er nicht mehr
 * hat, fällt mit seinen gemerkten Schlüsseln weg; die anderen Umgebungen bleiben.
 */
export function replaceEnvironment(
  book: InteractionBook,
  environmentId: string,
  stored: readonly Interaction[]
): InteractionBook {
  const others = Object.values(book.interactions).filter((item) => item.owner.environmentId !== environmentId)
  return [...others, ...stored].reduce((rebuilt, interaction) => restoreInBook(rebuilt, interaction), EMPTY_BOOK)
}

/** Eine Wiederholung: der aktuelle Stand der gemerkten Interaktion. */
function repeatOf(book: InteractionBook, id: InteractionId): Written | Refusal<'conflict'> {
  const interaction = book.interactions[id]
  return interaction ? { book, interaction, repeated: true } : refuse('conflict', '/requestKey')
}

/**
 * Führt eine Änderung höchstens einmal je Schlüssel aus: Wiederholung mit
 * gleichen Nutzdaten gibt den aktuellen Stand, andere Nutzdaten `conflict`.
 * Erst eine gelungene Änderung merkt den Schlüssel.
 */
function once(
  book: InteractionBook,
  scope: RequestScope,
  request: { requestKey: RequestKey } & Readonly<Record<string, unknown>>,
  change: () => Interaction | Refusal
): Written | Refusal {
  const fingerprint = requestFingerprint(request)
  const found = lookupRequest(book.requests, scope, request.requestKey, fingerprint)
  if ('reason' in found) return found
  if (found.kind === 'repeat') return repeatOf(book, found.interactionId)
  const result = change()
  if ('reason' in result) return result
  const slot = requestSlot(scope, request.requestKey)
  const keys = [...(result.requestKeys ?? []), { slot, fingerprint }].slice(-MAX_REQUEST_KEYS)
  const changed: Interaction = { ...result, requestKeys: keys }
  const requests = rememberRequest(book.requests, scope, request.requestKey, fingerprint, changed.id)
  return { book: { ...storeInteraction(book, changed), requests }, interaction: changed, repeated: false }
}

interface CreateContext {
  now: number
  /** Erzeugt die ID einer neuen Interaktion; nur bei einer echten Anlage aufgerufen. */
  newId: () => InteractionId
}

/** create_interaction mit Idempotenz; `waitMs` ist die Wartefrist dieses Aufrufs, nicht Teil der Identität. */
export function createInBook(
  book: InteractionBook,
  caller: Owner,
  raw: unknown,
  { now, newId }: CreateContext
): (Written & { waitMs: number }) | Refusal {
  const request = readCreateRequest(raw)
  if ('reason' in request) return request
  const result = once(book, { ...caller, tool: 'create_interaction' }, { ...request }, () => {
    const stale = staleExpiry(request, now)
    if (stale) return stale
    const id = newId()
    return book.interactions[id] ? refuse('conflict', '/interactionId') : openInteraction(id, caller, request)
  })
  return 'reason' in result ? result : { ...result, waitMs: request.waitMs }
}

/** update_interaction mit vollständigem Inhalt oder Teilersetzungen (Ticket 17) und Idempotenz. */
export function reviseInBook(book: InteractionBook, caller: Owner, raw: unknown, now: number): Written | Refusal {
  const request = readRevisionRequest(raw)
  if ('reason' in request) return request
  const interaction = ownInteraction(book, caller, request.interactionId)
  if ('reason' in interaction) return interaction
  return once(book, { ...caller, tool: 'update_interaction' }, { ...request }, () => {
    // Teilersetzungen (Ticket 17) entstehen am Inhalt der gezeigten Fassung und werden dann wie ein ganzer geprüft.
    const next = revisedContent(interaction, request)
    return 'reason' in next ? next : reviseInteraction(interaction, { ...request, content: next.content }, now)
  })
}

/** close_interaction mit festem Grund und Idempotenz; `eventId` gehört zum Ereignis `closed`. */
export function closeInBook(
  book: InteractionBook,
  caller: Owner,
  raw: unknown,
  eventId: InteractionEventId
): Written | Refusal {
  const read = readCloseRequest(raw)
  if (!('close' in read)) return read
  const request = read.close
  const interaction = ownInteraction(book, caller, request.interactionId)
  if ('reason' in interaction) return interaction
  return once(book, { ...caller, tool: 'close_interaction' }, { ...request }, () => {
    const closed = closeInteraction(interaction, request, eventId)
    return 'reason' in closed ? closed : closed.interaction
  })
}

/**
 * Ob ein Schreibaufruf die Wiederholung eines schon ausgeführten mit denselben Nutzdaten ist: Der Controller
 * gibt dann den Stand zurück, ohne neu zu schreiben. Die Veröffentlichungsprüfung lässt solche Aufrufe durch,
 * statt ein inzwischen geändertes Paket neu zu prüfen (Ticket 12).
 */
export function repeatsInBook(
  book: InteractionBook,
  scope: Omit<RequestScope, 'tool'>,
  tool: 'create_interaction' | 'update_interaction',
  raw: unknown
): boolean {
  const request = tool === 'create_interaction' ? readCreateRequest(raw) : readRevisionRequest(raw)
  if ('reason' in request) return false
  const found = lookupRequest(book.requests, { ...scope, tool }, request.requestKey, requestFingerprint({ ...request }))
  return !('reason' in found) && found.kind === 'repeat'
}
