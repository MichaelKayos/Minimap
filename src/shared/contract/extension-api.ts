/**
 * Die Einträge der API v1 für Erweiterungen (erweiterungen/09, Q21, Architektur §6): was ein Haupt-Teil im
 * Erweiterungs-Host und ein Renderer-Teil im Fenster über ihre Verbindung erreichen. Darum für `window` und
 * `extension-host` freigeschaltet (ADR 0024); `terminal.*`, `shell.*`, PTY, Agent-Provider und rohes Git gehören nicht
 * dazu (Q21); Git nur als benannte Lesefunktion (`gitState`, architecture/132). Die Fläche für Autoren baut
 * `createExtensionApi` (`src/shared/extension-api/client.ts`) daraus.
 *
 * Jede Anfrage nennt ihre Umgebung (`environment`, den Ordner, wie `extension-api.active` oder ein Ereignis ihn
 * liefert); der Kern prüft, dass ein Fenster sie zeigt (`not-open`). Ergebnisse sind ein Wert oder `{ reason }` aus
 * einer geschlossenen Menge. Die Gurte (Q6) prüft die Route mit `updateRefusal` noch einmal; sie sind kein
 * Sicherheitsrand.
 *
 * Welche Erweiterung ruft, nennt sie selbst (`extension`): Die Kennung ordnet Einstellungen, Daten und Protokoll zu,
 * sie ist keine Berechtigung.
 */
import * as v from 'valibot'
import { runnableCommandIds, type RunnableCommandId } from '../app-menu-commands'
import { FILE_REASONS } from '../file-problem'
import type { TicketChange } from '../extension-api/api'
import { checkoutId, checkoutState } from '../git/checkout-ids'
import { sessionStatuses } from '../session'
import { identifier, nativeReason } from '../sessions/native-values'
import { environment } from './events/define'
import { event, message, none, request, schemaOf } from './define'
import { cliName, filledEntry, sessionId } from './values'
import { extensionTicketChange } from './workflow'
import { sessionTemplate } from './workflow-templates'
import { text, ticket, ticketWriteResult } from './workflow-values'

/** Wer die API v1 ruft: ein Fenster (Renderer-Teil) oder der Erweiterungs-Host (Haupt-Teil). */
const both = { clients: ['window', 'extension-host'] } as const

/** So groß darf eine Datei sein, die die API schreibt, und so groß die Daten einer Erweiterung (als JSON). */
export const MAX_EXTENSION_TEXT = 1_000_000

const extension = cliName
const settingKey = v.pipe(v.string(), v.regex(/^[A-Za-z][\w.-]{0,63}$/))

/** Ein Wert einer Einstellung: was das Manifest erklären kann (Q18). */
const settingValue = v.union([v.boolean(), v.number(), v.pipe(v.string(), v.maxLength(1000))])

/** Die Gründe, aus denen das Lesen einer Datei scheitert. */
const READ_REASONS = ['not-open', 'missing', 'not-a-file', 'outside', 'too-large', 'not-text', 'failed'] as const

/** Die Gründe, aus denen `files.update` scheitert; die ersten beiden sind die Gurte (Q6). */
const UPDATE_REASONS = ['expect-required', 'blocked', 'not-open', ...FILE_REASONS] as const

/** Der Status einer Session als Wort; `unknown`, wenn er sich nicht feststellen lässt. */
const SESSION_WORDS = [...sessionStatuses, 'unknown'] as const

/** Was jeder Eintrag von `sessions` trägt, CLI wie nativ: Kennung, Status als Wort, Titel (Q13, Q14). */
const sessionBase = { id: sessionId, status: v.picklist(SESSION_WORDS), title: v.optional(v.string()) }

/**
 * Wie der letzte Lauf einer nativen Session ausging (session-ereignisse/07, Q15): das Ergebnis wie in
 * `session.run-finished`, bei `failed` dazu das Wort aus `nativeReason`; kein Text, keine Zahl (ADR 0027).
 */
const lastRun = v.union([
  v.object({ result: v.picklist(['completed', 'interrupted', 'unknown']) }),
  v.object({ result: v.literal('failed'), reason: nativeReason })
])

/** Ein Eintrag von `sessions`: aus `claude agents` (`cli`, immer Anbieter `claude`) oder aus dem Register (`native`). */
const sessionEntry = v.variant('kind', [
  v.object({ ...sessionBase, kind: v.literal('cli'), provider: v.literal('claude') }),
  v.object({ ...sessionBase, kind: v.literal('native'), provider: identifier, lastRun: v.optional(lastRun) })
])
export type ExtensionSession = v.InferOutput<typeof sessionEntry>

const reason = <const R extends readonly [string, ...string[]]>(reasons: R) => v.object({ reason: v.picklist(reasons) })
const notOpen = reason(['not-open'])

/** JSON bis `MAX_EXTENSION_TEXT` Zeichen. */
const jsonObject = v.pipe(
  v.record(v.string(), v.unknown()),
  v.check((value) => (JSON.stringify(value)?.length ?? 0) <= MAX_EXTENSION_TEXT)
)

const read = v.union([v.object({ text: v.string(), version: v.string() }), reason(READ_REASONS)])

/**
 * Warum `git.state` nichts liest (architecture/132): kein Fenster zeigt die Umgebung, kein nutzbares Git, kein
 * Repository, keine solche Arbeitskopie, oder Git sagte gerade nichts Festes (Sperre des Index, Operation schreibt).
 */
const GIT_STATE_REASONS = ['unknown-environment', 'no-git', 'not-a-repository', 'unknown-checkout', 'failed'] as const

const inEnvironment = { environment }

/** Schema und Typ der API sagen dasselbe: nur die Arten, die eine Erweiterung schreibt (erweiterungen/34). */
const ticketChangeOfApi = schemaOf<TicketChange>()(extensionTicketChange)

export const extensionApi = {
  /** Der aktive Ordner (Q21): der des Fensters, sonst der des Fensters mit dem Fokus, sonst `none`. */
  active: request('extension-api.active', {
    in: none,
    out: v.union([v.object({ environment }), reason(['none'])]),
    reads: true,
    ...both
  }),
  /** Liest eine Textdatei der Umgebung, mit ihrer `version` für `update`. */
  readFile: request('extension-api.read-file', {
    in: v.object({ ...inEnvironment, entry: filledEntry }),
    out: read,
    reads: true,
    ...both
  }),
  /** Ersetzt eine Textdatei, nur mit `expect` (der gelesene Stand oder `absent`), nie in gesperrten Dateien (Q6). */
  updateFile: request('extension-api.update-file', {
    in: v.object({
      ...inEnvironment,
      entry: filledEntry,
      text: v.pipe(v.string(), v.maxLength(MAX_EXTENSION_TEXT)),
      expect: v.union([v.object({ version: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)) }), v.literal('absent')])
    }),
    out: v.union([v.object({ version: v.string() }), reason(UPDATE_REASONS)]),
    ...both
  }),
  /**
   * Die Sessions der Umgebung, CLI und nativ (session-ereignisse/07), mit ihrem Status als Wort; ohne Terminal, ohne
   * Inhalt. Sessions einer Erweiterung fehlen.
   */
  sessions: request('extension-api.sessions', {
    in: v.object(inEnvironment),
    out: v.union([v.object({ sessions: v.array(sessionEntry) }), notOpen]),
    reads: true,
    ...both
  }),
  /**
   * Startet eine Session über den Ablauf „Neue Session“ (Q21): Das Fenster der Umgebung öffnet den Dialog mit der
   * Vorlage, der Nutzer startet. `asked`: Der Dialog ist offen; die ID der Session kommt mit `session.status-changed`.
   */
  startSession: request('extension-api.start-session', {
    in: v.object({ ...inEnvironment, template: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)) }),
    out: v.union([v.object({ asked: v.literal(true) }), reason(['not-open', 'unknown-template'])]),
    ...both
  }),
  /** An das Fenster der Umgebung: den Dialog „Neue Session“ mit dieser Vorlage öffnen. */
  startAsked: event('extension-api.start-asked', v.object({ template: sessionTemplate }), { role: 'command' }),
  /** Die Tickets des Boards der Umgebung, wie die Karten sie zeigen. */
  tickets: request('extension-api.tickets', {
    in: v.object(inEnvironment),
    out: v.union([v.object({ tickets: v.array(ticket) }), notOpen]),
    reads: true,
    ...both
  }),
  /** Ändert ein Ticket über `writeTicket`, wenn es noch den Stand `hash` hat. */
  writeTicket: request('extension-api.write-ticket', {
    in: v.object({ ...inEnvironment, path: filledEntry, hash: text(128), change: ticketChangeOfApi }),
    out: v.union([ticketWriteResult, notOpen]),
    ...both
  }),
  /**
   * Führt einen Befehl des App-Menüs aus, im Fenster des Absenders oder dem mit dem Fokus; nur die der Freigabeliste
   * (`EXTENSION_COMMANDS`), sonst `not-allowed`.
   */
  runCommand: request('extension-api.run-command', {
    in: v.object({ id: schemaOf<RunnableCommandId>()(v.picklist(runnableCommandIds)) }),
    out: v.union([v.object({ ran: v.literal(true) }), reason(['no-window', 'not-allowed'])]),
    ...both
  }),
  /** Die gespeicherten Einstellungen einer Erweiterung: app-weit und, mit `environment`, je Ordner (Q18). */
  settings: request('extension-api.settings', {
    in: v.object({ extension, environment: v.optional(environment) }),
    out: v.object({ app: v.record(v.string(), v.unknown()), folder: v.record(v.string(), v.unknown()) }),
    reads: true,
    ...both
  }),
  /** Setzt eine Einstellung; `folder` schreibt `.minimap/extension-settings/<id>.json`, nur der Kern (Q18). */
  setSetting: request('extension-api.set-setting', {
    in: v.variant('scope', [
      v.object({ scope: v.literal('app'), extension, key: settingKey, value: settingValue }),
      v.object({ scope: v.literal('folder'), extension, key: settingKey, value: settingValue, environment })
    ]),
    out: v.union([v.object({ saved: v.literal(true) }), reason(UPDATE_REASONS)]),
    ...both
  }),
  /** Die Daten einer Erweiterung aus ihrem Ordner in den Nutzerdaten (`loadData`); leer, wenn es keine gibt. */
  loadData: request('extension-api.load-data', {
    in: v.object({ extension }),
    out: v.union([v.object({ data: v.record(v.string(), v.unknown()) }), reason(['unreadable'])]),
    reads: true,
    ...both
  }),
  /** Ersetzt die Daten einer Erweiterung (`saveData`), ein JSON-Objekt. */
  saveData: request('extension-api.save-data', {
    in: v.object({ extension, data: jsonObject }),
    out: v.union([v.object({ saved: v.literal(true) }), reason(['failed'])]),
    ...both
  }),
  /**
   * Der Stand einer Arbeitskopie der Umgebung (architecture/132, Q21): Branch, HEAD, Zustand und Upstream als Wörter
   * wie in `git.*`; ohne `checkout` die Umgebung selbst. Nur Lesen, kein freier Git-Befehl.
   */
  gitState: request('extension-api.git-state', {
    in: v.object({ ...inEnvironment, checkout: v.optional(checkoutId) }),
    out: v.union([checkoutState, reason(GIT_STATE_REASONS)]),
    reads: true,
    ...both
  }),
  /** Eine Zeile ins Protokoll der App, mit der Kennung der Erweiterung; ohne Antwort, Scheitern ist folgenlos. */
  log: message('extension-api.log', {
    in: v.object({
      extension,
      level: v.picklist(['error', 'warn', 'info', 'debug']),
      text: v.pipe(v.string(), v.maxLength(2000))
    }),
    reads: true,
    ...both
  })
}
