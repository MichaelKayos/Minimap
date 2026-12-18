/**
 * Der eine Rückweg aus dem Interaktionsgast (Auftrag 03, vertrag.md „SDK im
 * Gast“, sicherheit.md „Kommunikation“): Der Gast hat keinen Preload und kein
 * IPC. Der Host legt über den Debugger eine Bindung an, die nur Text in den
 * Hauptprozess gibt, und davor ein kleines SDK `minimap` mit genau zwei
 * Methoden: `select` (eine Auswahl melden) und `request` (eine Folgeaktion
 * vorschlagen). Beide liefern nichts zurück.
 *
 * Was ankommt, ist ein Vorschlag (`GuestProposal`), nie eine Antwort: Eine
 * Antwort erzeugt nur der vertrauenswürdige App-Rahmen nach einer Bestätigung
 * des Nutzers (Ticket 04). Darum kennt das Schema weder `answer` noch
 * `submit` oder `confirm`, und dieses Modul nichts aus `responses.ts`.
 */
import * as v from 'valibot'
import { localIdSchema } from './ids'

/** Der Name der Bindung im Gast; das SDK ist der einzige vorgesehene Aufrufer. */
export const BRIDGE_BINDING = '__minimapInteractionBridge'

/** Größter Text einer Nachricht in UTF-16-Einheiten; größer wird verworfen, ohne zu lesen. */
const MAX_MESSAGE_LENGTH = 16 * 1024

/** Höchstens so viele Felder trägt ein Vorschlag neben `action`. */
const MAX_REQUEST_FIELDS = 16

const primitive = v.union([v.pipe(v.string(), v.maxLength(1024)), v.number(), v.boolean(), v.null()])

const selectionSchema = v.strictObject({
  questionId: localIdSchema,
  optionIds: v.pipe(v.array(localIdSchema), v.minLength(1), v.maxLength(64))
})

const requestSchema = v.pipe(
  v.objectWithRest({ action: localIdSchema }, primitive),
  v.check((request) => Object.keys(request).length <= MAX_REQUEST_FIELDS + 1),
  v.check((request) => Object.keys(request).every((key) => v.is(localIdSchema, key)))
)

const messageSchema = v.variant('kind', [
  v.strictObject({ v: v.literal(1), kind: v.literal('selection'), selection: selectionSchema }),
  v.strictObject({ v: v.literal(1), kind: v.literal('request'), request: requestSchema })
])

/** Was der Gast vorschlägt: eine Auswahl oder eine Folgeaktion. Keine Antwort. */
export type GuestProposal =
  | { kind: 'selection'; questionId: string; optionIds: string[] }
  | { kind: 'request'; action: string; data: Record<string, string | number | boolean | null> }

/** Ein Vorschlag aus dem Text der Bindung, geprüft; `undefined` für alles andere. */
export function readGuestMessage(text: unknown): GuestProposal | undefined {
  if (typeof text !== 'string' || text.length > MAX_MESSAGE_LENGTH) return undefined
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return undefined
  }
  const read = v.safeParse(messageSchema, raw)
  if (!read.success) return undefined
  if (read.output.kind === 'selection') return { kind: 'selection', ...read.output.selection }
  const { action, ...data } = read.output.request
  return { kind: 'request', action, data }
}

/** So viele Nachrichten hält das SDK höchstens, solange die Bindung noch fehlt. */
const MAX_QUEUED = 16

/**
 * Das SDK im Gast: `minimap` mit `select` und `request`, eingefroren, ohne
 * Rückgabe. Es steht als erstes Skript in jeder HTML-Datei des Pakets
 * (`withGuestSdk`), vor den Skripten der Seite. Die Bindung legt der Debugger
 * an; im ersten Dokument kommt sie unter Umständen erst nach den ersten
 * Skripten. Bis dahin hält das SDK wenige Nachrichten und versucht es einige
 * Sekunden lang wieder; ohne Bindung (gelöster Debugger) geht nichts hinaus.
 */
export const GUEST_SDK_SOURCE = `(() => {
  if ('minimap' in globalThis) return
  const queue = []
  let waiting = false
  const flush = () => {
    const send = globalThis[${JSON.stringify(BRIDGE_BINDING)}]
    if (typeof send !== 'function') return false
    while (queue.length > 0) {
      try { send(queue.shift()) } catch {}
    }
    return true
  }
  const retry = (left) => {
    waiting = !flush() && left > 0
    if (waiting) setTimeout(() => retry(left - 1), 100)
    else queue.length = 0
  }
  const post = (message) => {
    if (queue.length >= ${MAX_QUEUED}) return
    queue.push(JSON.stringify(message))
    if (!flush() && !waiting) retry(50)
  }
  const minimap = Object.freeze({
    select: (selection) => void post({ v: 1, kind: 'selection', selection }),
    request: (request) => void post({ v: 1, kind: 'request', request })
  })
  Object.defineProperty(globalThis, 'minimap', { value: minimap, enumerable: false, writable: false, configurable: false })
})()`

/** Ein `<!doctype …>` am Anfang, mit BOM und Leerraum davor. */
const DOCTYPE = /^\uFEFF?\s*<!doctype[^>]*>/i

/** Das HTML einer Seite des Pakets mit dem SDK als erstem Skript, nach einem Doctype (kein Quirks-Modus). */
export function withGuestSdk(html: string): string {
  const sdk = `<script>${GUEST_SDK_SOURCE}</script>`
  const doctype = DOCTYPE.exec(html)?.[0] ?? ''
  return doctype + sdk + html.slice(doctype.length)
}
