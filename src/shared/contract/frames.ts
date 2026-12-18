/**
 * Die Rahmen über eine Verbindung ohne Electron (architecture/114, ADR 0024):
 * der Vertrag als Daten in einem geordneten Strom, etwa über einen MessagePort
 * zum Erweiterungs-Host. Beide Seiten lesen, was ankommt, mit diesen Schemas.
 *
 * - `hello { protocol, build, token? }` vom Client, `welcome { connection, boot }` vom Kern;
 * - `req { id, channel, input }` → `res { id, output }` oder `err { id, error }`
 *   (`error` ist der markierte Text aus `ipcError`);
 * - `msg { channel, input }` vom Client, `evt { channel, value }` vom Kern.
 *
 * Vor `welcome` läuft keine Anfrage. Ein Rahmen, der nicht passt, schließt die
 * Verbindung mit einem Grund aus `CloseReason`.
 */
import * as v from 'valibot'
import { connectionIdSchema } from '../brands'
import type { HostInfo } from '../host'
import { LANGUAGES } from '../i18n'
import { schemaOf } from './define'

/** Die Fassung der Rahmen. Ein Client mit einer anderen bekommt kein `welcome`. */
export const PROTOCOL = 1

/**
 * Warum eine Verbindung endet: `closed`, wenn eine Seite schließt oder der Weg
 * abreißt; sonst passte ein Rahmen nicht (`invalid-frame`), kam vor dem `hello`
 * (`hello-missing`) oder das `hello` nannte eine andere Fassung oder einen anderen Build.
 * `slow-consumer`: Der Client hat Ereignisse nicht schnell genug quittiert
 * (erweiterungen/15); er liest über den Cursor nach (`events.since`).
 */
export const CLOSE_REASONS = [
  'closed',
  'invalid-frame',
  'hello-missing',
  'protocol-mismatch',
  'build-mismatch',
  'slow-consumer'
] as const
export type CloseReason = (typeof CLOSE_REASONS)[number]

/** Grenzen für das, was ein Client schickt: Ein Kanal heißt `bereich.eintrag`. */
const text = v.pipe(v.string(), v.maxLength(200))
const requestId = v.pipe(v.number(), v.safeInteger(), v.minValue(0))

const hostSchema = schemaOf<HostInfo>()(
  v.object({ id: v.picklist(['darwin', 'win32', 'linux']), windowsBuild: v.exactOptional(v.number()) })
)

const bootSchema = v.object({ host: hostSchema, language: v.picklist(LANGUAGES) })

/** Was beim Verbinden schon feststeht, wie `Transport.boot` (`./client`): Host und Sprache. */
export type Boot = v.InferOutput<typeof bootSchema>

const helloSchema = v.object({
  type: v.literal('hello'),
  protocol: v.number(),
  build: text,
  token: v.optional(text)
})
const reqSchema = v.object({ type: v.literal('req'), id: requestId, channel: text, input: v.optional(v.unknown()) })
const msgSchema = v.object({ type: v.literal('msg'), channel: text, input: v.optional(v.unknown()) })

const welcomeSchema = v.object({ type: v.literal('welcome'), connection: connectionIdSchema, boot: bootSchema })
const resSchema = v.object({ type: v.literal('res'), id: requestId, output: v.optional(v.unknown()) })
const errSchema = v.object({ type: v.literal('err'), id: requestId, error: v.string() })
const evtSchema = v.object({ type: v.literal('evt'), channel: v.string(), value: v.optional(v.unknown()) })

/** Was ein Client schickt. */
export const clientFrameSchema = v.variant('type', [helloSchema, reqSchema, msgSchema])
/** Was der Kern schickt. */
export const serverFrameSchema = v.variant('type', [welcomeSchema, resSchema, errSchema, evtSchema])

export type ServerFrame = v.InferInput<typeof serverFrameSchema>

/** Wer an einem Strom hört: jeder eingehende Rahmen, roh, dann das Ende. */
export interface FrameReceiver {
  /** Jeder Rahmen in der Reihenfolge des Eingangs; geprüft wird er erst beim Empfänger. */
  frame(value: unknown): void
  /**
   * Die Verbindung ist zu, mit Grund. Kommt höchstens einmal, nach allen
   * Rahmen, die die Gegenseite vorher geschickt hat; nach dem eigenen `close`
   * kann es noch kommen.
   */
  closed(reason: CloseReason): void
}

/**
 * Ein geordneter Strom von Rahmen, eine Seite einer Verbindung. Was `post` in
 * einer Reihenfolge schickt, kommt in ihr an. Ein Adapter (später MessagePort,
 * architecture/115) setzt ihn um und trägt den Grund des Schließens mit.
 */
export interface FrameStream<Out> {
  /** Schickt einen Rahmen; nach dem Schließen nichts mehr. */
  post(frame: Out): void
  /** Meldet den Empfänger an, einmal. Was vorher ankam, bekommt er danach, in der Reihenfolge. */
  receive(receiver: FrameReceiver): void
  /** Schließt die Verbindung; die Gegenseite bekommt `closed(reason)`. */
  close(reason: CloseReason): void
}
