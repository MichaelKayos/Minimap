/**
 * Der eine Rückweg aus dem Interaktionsgast (Auftrag 03, vertrag.md „SDK im
 * Gast“, sicherheit.md „Kommunikation“): Der Gast hat keinen Preload und kein
 * IPC. Der Host legt über den Debugger eine Bindung an, die nur Text in den
 * Hauptprozess gibt, und davor ein kleines SDK `minimap` mit `select` (eine
 * Auswahl melden) und `request` (eine Folgeaktion vorschlagen), beide ohne
 * Rückgabe. Dazu `saveState` und `restoreState` (Ticket 09): Der Gast meldet
 * seinen Checkpoint und bekommt ihn in einem neuen Gast derselben Fassung
 * zurück; ihn schreibt der Host beim Ausliefern der Seite ins SDK
 * (`guestSdkSource`), der Rückweg bleibt einseitig. Ebenso `response` (Ticket
 * 35): die Antwort auf eine freigegebene Anfrage, die der Host vor dem Laden
 * abgerufen hat; der Gast selbst erreicht kein Netz.
 *
 * Was ankommt, ist ein Vorschlag (`GuestProposal`), nie eine Antwort: Eine
 * Antwort erzeugt nur der vertrauenswürdige App-Rahmen nach einer Bestätigung
 * des Nutzers (Ticket 04). Darum kennt das Schema weder `answer` noch
 * `submit` oder `confirm`, und dieses Modul nichts aus `responses.ts`.
 */
import * as v from 'valibot'
import { readGuestState, type SavedGuestState } from './guest-checkpoint'
import { localIdSchema } from './ids'
import type { NetworkResult } from './network-access'
import type { SharedCopy } from './project-content'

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
  v.strictObject({ v: v.literal(1), kind: v.literal('request'), request: requestSchema }),
  v.strictObject({ v: v.literal(1), kind: v.literal('checkpoint'), checkpoint: v.unknown() })
])

/** Was der Gast vorschlägt: eine Auswahl, eine Folgeaktion oder seinen Checkpoint (Ticket 09). Keine Antwort. */
export type GuestProposal =
  | { kind: 'selection'; questionId: string; optionIds: string[] }
  | { kind: 'request'; action: string; data: Record<string, string | number | boolean | null> }
  | { kind: 'checkpoint'; state: SavedGuestState }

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
  if (read.output.kind === 'checkpoint') {
    const state = readGuestState(read.output.checkpoint)
    return state && { kind: 'checkpoint', state }
  }
  const { action, ...data } = read.output.request
  return { kind: 'request', action, data }
}

/** So viele Nachrichten hält das SDK höchstens, solange die Bindung noch fehlt. */
const MAX_QUEUED = 16

/**
 * Das SDK im Gast: `minimap` mit `select`, `request`, `saveState`,
 * `restoreState` und `response` (Ticket 35), eingefroren. Es steht als erstes Skript in jeder HTML-Datei
 * des Pakets (`withGuestSdk`), vor den Skripten der Seite. Die Bindung legt der
 * Debugger an; im ersten Dokument kommt sie unter Umständen erst nach den
 * ersten Skripten. Bis dahin hält das SDK wenige Nachrichten und versucht es
 * einige Sekunden lang wieder; ohne Bindung (gelöster Debugger) geht nichts
 * hinaus. `saveState` ergänzt ohne eigenen Fokusanker die ID des fokussierten
 * Elements; ein mitgegebener Checkpoint (`restored`) gibt beim Laden seinem
 * Fokusanker den Fokus. `response(id)` gibt die Antwort aus `responses` zur
 * Anfrage `id` als Kopie, ohne Eintrag `{ ok: false, reason: 'not-granted' }`. `file(id)` gibt ebenso den
 * freigegebenen Projektinhalt `id` (Ticket 19, `SharedCopy`) mit `ok: true`, ohne Freigabe `not-granted`, eine
 * freigegebene Kopie, die nicht als Text kommt, mit ihrem Grund (`too-large`, `not-text`).
 */
export function guestSdkSource(
  restored?: SavedGuestState,
  responses?: Readonly<Record<string, NetworkResult>>,
  files?: Readonly<Record<string, SharedCopy>>
): string {
  // Als JSON-Literal ohne `<`: So beendet kein Wert das umgebende `<script>`.
  const kept = JSON.stringify(restored ?? null).replaceAll('<', '\\u003c')
  const answers = JSON.stringify(responses ?? {}).replaceAll('<', '\\u003c')
  const copies = JSON.stringify(files ?? {}).replaceAll('<', '\\u003c')
  return `(() => {
  if ('minimap' in globalThis) return
  const queue = []
  let waiting = false
  const restored = ${kept}
  const responses = ${answers}
  const files = ${copies}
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
  const doc = () => (typeof document === 'object' && document) || undefined
  const focused = () => {
    const id = doc()?.activeElement?.id
    return typeof id === 'string' && id !== '' ? id : undefined
  }
  const saveState = (state) => {
    const focus = state && typeof state === 'object' && !('focus' in state) ? focused() : undefined
    post({ v: 1, kind: 'checkpoint', checkpoint: focus ? { ...state, focus } : state })
  }
  const minimap = Object.freeze({
    select: (selection) => void post({ v: 1, kind: 'selection', selection }),
    request: (request) => void post({ v: 1, kind: 'request', request }),
    saveState: (state) => void saveState(state),
    restoreState: () => Promise.resolve(restored === null ? null : JSON.parse(JSON.stringify(restored))),
    response: (id) =>
      Promise.resolve(
        typeof id === 'string' && Object.hasOwn(responses, id)
          ? JSON.parse(JSON.stringify(responses[id]))
          : { ok: false, reason: 'not-granted' }
      ),
    file: (id) =>
      Promise.resolve(
        typeof id !== 'string' || !Object.hasOwn(files, id)
          ? { ok: false, reason: 'not-granted' }
          : files[id].unavailable
            ? { ok: false, reason: files[id].unavailable }
            : { ok: true, ...JSON.parse(JSON.stringify(files[id])) }
      )
  })
  Object.defineProperty(globalThis, 'minimap', { value: minimap, enumerable: false, writable: false, configurable: false })
  const anchor = restored && restored.focus
  const page = doc()
  if (!anchor || !page) return
  const focus = () => page.getElementById?.(anchor)?.focus?.()
  if (page.readyState === 'loading') page.addEventListener('DOMContentLoaded', focus, { once: true })
  else focus()
})()`
}

/** Das SDK ohne Checkpoint, für einen Gast, der noch nichts gemeldet hat. */
export const GUEST_SDK_SOURCE = guestSdkSource()

/** Ein `<!doctype …>` am Anfang, mit BOM und Leerraum davor. */
const DOCTYPE = /^\uFEFF?\s*<!doctype[^>]*>/i

/**
 * Das HTML einer Seite des Pakets mit dem SDK als erstem Skript, nach einem Doctype (kein Quirks-Modus);
 * mit `restored` gibt `restoreState` diesen Checkpoint zurück (Ticket 09), mit `responses` gibt `response` die
 * Antworten der freigegebenen Netzaufrufe (Ticket 35), mit `files` gibt `file` die freigegebenen Projektinhalte
 * (Ticket 19).
 */
export function withGuestSdk(
  html: string,
  restored?: SavedGuestState,
  responses?: Readonly<Record<string, NetworkResult>>,
  files?: Readonly<Record<string, SharedCopy>>
): string {
  const source = restored || responses || files ? guestSdkSource(restored, responses, files) : GUEST_SDK_SOURCE
  const sdk = `<script>${source}</script>`
  const doctype = DOCTYPE.exec(html)?.[0] ?? ''
  return doctype + sdk + html.slice(doctype.length)
}
