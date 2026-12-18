/**
 * Vertrag zwischen Kern und Erweiterungs-Host-Prozess (erweiterungen/12, Q12, Q20, Q23, ADR 0024): nur die
 * Verbindung der Art `extension-host` darf rufen, nie ein Fenster. Der Host holt die Haupt-Teile mit ihrem geprüften
 * Code (`parts`) und den Cursor zum Nachlesen (`cursor`), sagt vor dem Code einer Erweiterung, wem ein Absturz gilt (`enter`), meldet ein Bündel, das nicht
 * lädt (`failed`), beantwortet Aufrufe des eigenen Vertrags `ext.<id>.*` (`reply`) und Lebenszeichen (`alive`).
 * Vom Kern kommen die Aufrufe (`called`) und die Frage nach einem Lebenszeichen (`ping`).
 *
 * Eine Instanz heißt wie die Adresse ihrer Dateien: `<id>` aus den Nutzerdaten, `<id>.<scope>` aus einem vertrauten
 * Ordner (erweiterungen/11).
 */
import * as v from 'valibot'
import { eventIdSchema } from '../brands'
import { CALL_REASONS } from '../extension-api/own-contract'
import { event, message, none, request } from './define'
import { cliName } from './values'

/** So groß darf ein Haupt-Teil sein (ein Bündel, als Text). */
export const MAIN_PART_CHARS = 8_000_000

/** Die Kennung einer Instanz: `<id>` oder `<id>.<scope>`. */
const instanceKey = v.pipe(v.string(), v.maxLength(80), v.regex(/^[a-z][a-z0-9-]*(?:\.[a-z0-9]+)?$/))

const callId = v.pipe(v.number(), v.safeInteger(), v.minValue(0))

/** Die Antwort eines Aufrufs: die geprüfte Ausgabe oder ein Grund. */
export const callAnswer = v.union([v.object({ output: v.unknown() }), v.object({ reason: v.picklist(CALL_REASONS) })])

const host = { clients: ['extension-host'] } as const

export const extensionHost = {
  /** Die Haupt-Teile, die der Host startet: je Instanz das Manifest (gelesen mit `readManifest`) und der Code. */
  parts: request('extension-host.parts', {
    in: none,
    out: v.array(
      v.object({ key: instanceKey, manifest: v.unknown(), code: v.pipe(v.string(), v.maxLength(MAIN_PART_CHARS)) })
    ),
    reads: true,
    ...host
  }),
  /**
   * Ab welchem Ereignis der Host nachliest (ADR 0027): nach einer Trennung wegen `slow-consumer` die letzte Quittung
   * des vorigen Hosts, einmal; sonst `null`.
   */
  cursor: request('extension-host.cursor', {
    in: none,
    out: v.object({ cursor: v.nullable(eventIdSchema) }),
    reads: true,
    ...host
  }),
  /** Gleich läuft Code der Instanz `key`: Stürzt der Host jetzt ab, gilt es ihr. */
  enter: message('extension-host.enter', { in: v.object({ key: instanceKey }), reads: true, ...host }),
  /** Das Bündel der Instanz lädt nicht oder sein `activate` scheitert: Der Kern schaltet sie mit Grund ab. */
  failed: message('extension-host.failed', {
    in: v.object({ key: instanceKey, reason: v.picklist(['load-failed']) }),
    ...host
  }),
  /** Die Antwort auf einen Aufruf `called`. */
  reply: message('extension-host.reply', { in: v.object({ call: callId, answer: callAnswer }), reads: true, ...host }),
  /** Die Antwort auf `ping`: Der Host hängt nicht. */
  alive: message('extension-host.alive', { in: none, reads: true, ...host }),
  /** Ein Aufruf des eigenen Vertrags einer Instanz, vom Renderer-Teil über den Kern. */
  called: event(
    'extension-host.called',
    v.object({ call: callId, key: instanceKey, name: cliName, input: v.unknown() }),
    host
  ),
  /** Ein Lebenszeichen, bitte: Bleibt `alive` aus, gilt der Host als hängend (Endlosschleife). */
  ping: event('extension-host.ping', v.null(), host)
}
