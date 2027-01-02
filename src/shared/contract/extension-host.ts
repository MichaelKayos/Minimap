/**
 * Vertrag zwischen Kern und Erweiterungs-Host-Prozess (erweiterungen/12, Q12, Q20, Q23, ADR 0024): nur die
 * Verbindung der Art `extension-host` darf rufen, nie ein Fenster. Der Host holt die Haupt-Teile mit ihrem geprüften
 * Code (`parts`) und den Cursor zum Nachlesen (`cursor`), sagt vor dem Code einer Erweiterung, wem ein Absturz gilt (`enter`), meldet ein Bündel, das nicht
 * lädt (`failed`), beantwortet Aufrufe des eigenen Vertrags `ext.<id>.*`, Eingriffe und Aufrufe einer Fähigkeit
 * (`reply`) und Lebenszeichen (`alive`). Vom Kern kommen die Aufrufe (`called`), die Aufrufe einer Fähigkeit des
 * Kerns, die ein Haupt-Teil anbietet (`capability`, erweiterungen/35), die Fragen an Eingreifer (`intercept`,
 * architecture/136) und die Frage nach einem Lebenszeichen (`ping`).
 *
 * Eine Instanz heißt wie die Adresse ihrer Dateien: `<id>` aus den Nutzerdaten, `<id>.<scope>` aus einem vertrauten
 * Ordner (erweiterungen/11).
 */
import * as v from 'valibot'
import { diagnosticEvent } from '../diagnostics/extension'
import { eventIdSchema } from '../brands'
import { CAPABILITY_NAMES } from '../capabilities/names'
import { CALL_REASONS } from '../extension-api/own-contract'
import { INTERCEPT_LEVELS } from '../extension-api/intercept'
import { event, message, none, request } from './define'
import { cliName } from './values'

/** So groß darf ein Haupt-Teil sein (ein Bündel, als Text). */
export const MAIN_PART_CHARS = 8_000_000

/** Die Kennung einer Instanz: `<id>` oder `<id>.<scope>`. */
export const instanceKey = v.pipe(v.string(), v.maxLength(80), v.regex(/^[a-z][a-z0-9-]*(?:\.[a-z0-9]+)?$/))

const callId = v.pipe(v.number(), v.safeInteger(), v.minValue(0))

/** Ein Statuswort: ein Schlüssel des Katalogs einer Erweiterung (wie `KEY` in `extension-api/manifest.ts`). */
export const statusWord = v.pipe(v.string(), v.regex(/^[A-Za-z][\w.-]{0,63}$/))

/** Die Antwort eines Aufrufs: die geprüfte Ausgabe oder ein Grund. */
export const callAnswer = v.union([v.object({ output: v.unknown() }), v.object({ reason: v.picklist(CALL_REASONS) })])

const host = { clients: ['extension-host'] } as const

export const extensionHost = {
  diagnostic: message('extension-host.diagnostic', {
    in: v.strictObject({ key: instanceKey, event: diagnosticEvent }),
    ...host
  }),
  /**
   * Die Haupt-Teile, die der Host startet: je Instanz das Manifest (gelesen mit `readManifest`) und der Code. Mit
   * `start` startet er sie gleich statt beim ersten Gebrauch (erweiterungen/19): Sie lief vor seinem Neustart, oder
   * ihr Auslöser `environment.opened` gälte für einen schon offenen Ordner.
   */
  parts: request('extension-host.parts', {
    in: none,
    out: v.array(
      v.object({
        key: instanceKey,
        manifest: v.unknown(),
        code: v.pipe(v.string(), v.maxLength(MAIN_PART_CHARS)),
        start: v.optional(v.boolean())
      })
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
  /** Der erste Start ist erfolgreich abgeschlossen. */
  activated: message('extension-host.activated', { in: v.object({ key: instanceKey }), ...host }),
  /** Gleich läuft Code der Instanz `key`. Ein Absturz gilt ihr. */
  enter: message('extension-host.enter', { in: v.object({ key: instanceKey }), reads: true, ...host }),
  /** Das Bündel der Instanz lädt nicht oder sein `activate` scheitert: Der Kern schaltet sie mit Grund ab. */
  failed: message('extension-host.failed', {
    in: v.object({ key: instanceKey, reason: v.picklist(['load-failed']) }),
    ...host
  }),
  /** Das Statuswort des Haupt-Teils der Instanz (erweiterungen/28): ein Schlüssel ihres Katalogs, `null` nimmt es weg. */
  status: message('extension-host.status', {
    in: v.object({ key: instanceKey, word: v.nullable(statusWord) }),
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
    { ...host, role: 'command' }
  ),
  /**
   * Vor einem Lauf oder einer Aufgabe: Was sagt der Eingreifer der Instanz `key` zum Schritt `step` (architecture/136)?
   * Die Antwort kommt mit `reply`; der Kern prüft sie und wartet höchstens 5 s.
   */
  intercept: event(
    'extension-host.intercept',
    v.object({ call: callId, key: instanceKey, level: v.picklist(INTERCEPT_LEVELS), step: v.unknown() }),
    { ...host, role: 'command' }
  ),
  /**
   * Ein Aufruf einer Methode der Fähigkeit `capability` (Seite `main`) bei der Instanz `key` (erweiterungen/35). Ein
   * eigener Eintrag, damit er nie mit einem Namen des eigenen Vertrags zusammenfällt. Die Eingabe prüft der Host mit
   * dem Schema der Fähigkeit; die Antwort kommt als `output` (ein Ergebnis der Fähigkeit) über `reply`.
   */
  capability: event(
    'extension-host.capability',
    v.object({
      call: callId,
      key: instanceKey,
      capability: v.picklist(CAPABILITY_NAMES),
      method: v.pipe(v.string(), v.maxLength(64), v.regex(/^[a-z][A-Za-z0-9]*$/)),
      input: v.unknown()
    }),
    { ...host, role: 'command' }
  ),
  /** Ein Lebenszeichen, bitte: Bleibt `alive` aus, gilt der Host als hängend (Endlosschleife). */
  ping: event('extension-host.ping', v.null(), { ...host, role: 'command' })
}
