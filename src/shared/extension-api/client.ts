/**
 * Baut die API v1 einer Erweiterung aus dem Vertrag (erweiterungen/09): aus den Bereichen `extensionApi` und `events`
 * einer Verbindung, wie `createApi` sie liefert (im Fenster `window.minimap`, im Erweiterungs-Host über den
 * MessagePort). Die Gurte (Q6) greifen hier zuerst, damit eine verweigerte Änderung gar nicht erst hinausgeht; die
 * Route prüft dasselbe noch einmal.
 *
 * Alles, was die Erweiterung anmeldet (`events.on`, `follow`, `poll`), endet mit `dispose` (Abschalten, Q11).
 * Meldet ein verspätetes `activate` danach noch etwas an, endet die Anmeldung sofort.
 * Eigene Ereignisse (erweiterungen/16): `events.publish` schickt nur `ext.<id>.*` der eigenen Kennung; `events.on` und
 * `events.since` geben Ereignisse anderer Erweiterungen nur aus `uses` (Q22).
 */
import * as v from 'valibot'
import { runnableCommandIds } from '../app-menu-commands'
import type { ContractApi } from '../contract'
import { MAX_EXTENSION_TEXT } from '../contract/extension-api'
import { ownerOf } from '../contract/events/extension'
import { onceVia, type OnOptions } from '../contract/events/subscribe'
import { sessionIdFrom, type EventId } from '../brands'
import { environment as environmentSchema } from '../contract/events/define'
import { filledEntry } from '../contract/values'
import { checkoutId } from '../git/checkout-ids'
import type { Ticket, TicketWriteResult } from '../workflow/model'
import type {
  ExtensionApi,
  FileText,
  ReadReason,
  Refusal,
  SettingValue,
  TicketInfo,
  TicketReason,
  Unsubscribe
} from './api'
import { allowedCommand, updateRefusal } from './guards'
import type { SettingDefinition } from '../setting-definitions/definition'
import { acceptsSetting, missingSetting, shownSetting } from './manifest-settings'
import { CALL_REASONS, checked, extChannel } from './own-contract'

/** Was die API von einer Verbindung braucht. */
export type ExtensionApiClient = Pick<ContractApi, 'extensionApi' | 'events' | 'extensionEvents'>

/**
 * Ruft `tick` alle `ms` Millisekunden, bis die zurückgegebene Funktion es beendet. Den Takt gibt der Aufrufer wie die
 * Verbindung: im Fenster über `useInterval` (architecture/100), im Erweiterungs-Host über `setInterval`; `shared/`
 * startet selbst keinen Timer.
 */
export type Repeat = (tick: () => void, ms: number) => () => void

interface Options {
  /** Die Kennung der Erweiterung (Manifest). */
  readonly id: string
  /** Welche Instanz im Erweiterungs-Host ruft (`instanceKeyOf`); im Fenster steht sie durch dessen Ordner fest. */
  readonly instance?: string
  /** Die Einstellungen aus dem Manifest (`settings`), je Schlüssel. */
  readonly settings?: Readonly<Record<string, SettingDefinition>>
  /** Die Erweiterungen, die sie nutzt (Manifest `uses`): Nur deren Ereignisse `ext.<id>.*` darf sie lesen (Q22). */
  readonly uses?: readonly string[]
  /**
   * Der Weg zum Haupt-Teil für `ext.call` (erweiterungen/12): im Fenster `user-extensions.call`, die Antwort roh
   * (`{ output }` oder `{ reason }`). Ohne ihn, etwa im Haupt-Teil selbst, ist jeder Aufruf `not-running`.
   */
  readonly call?: (channel: string, input: unknown) => Promise<unknown>
  /**
   * Führt einen eigenen Befehl aus `contributes.commands` aus (`commands.run('<id>.<befehl>')`): im Fenster über das
   * Bündel der Erweiterung. Ohne ihn, etwa im Erweiterungs-Host, ist ein eigener Befehl `no-window`. Nicht aus
   * `activate` heraus rufen: Der Befehl wartet auf das Ende von `activate`.
   */
  readonly runOwn?: (name: string) => Promise<{ readonly ran: true } | { readonly reason: string }>
  /** Vor jedem Ereignis-Handler der Erweiterung: Im Erweiterungs-Host sagt er dem Kern, wem ein Absturz gälte. */
  readonly enter?: () => void
  /**
   * Meldet einen Eingreifer an (architecture/136): nur im Erweiterungs-Host, für Ebenen aus `intercepts` des
   * Manifests. Ohne ihn, etwa im Fenster, ist `workflows.intercept` `not-main`.
   */
  readonly intercept?: ExtensionApi['workflows']['intercept']
  /** Die Statuswörter aus dem Manifest (`contributes.status.words`, erweiterungen/28). */
  readonly statusWords?: readonly string[]
  /**
   * Setzt das Statuswort (`null` nimmt es weg): im Fenster im Store, im Erweiterungs-Host über
   * `extension-host.status`. Ohne ihn ist `status.set` `not-running`.
   */
  readonly diagnostic?: (event: import('../diagnostics/extension').DiagnosticEvent) => void
  readonly diagnosticNames?: readonly string[] | undefined
  readonly setStatus?: (word: string | null) => void | Promise<void>
}

/** Die Antwort des Kerns auf `user-extensions.call`, gelesen wie alles Fremde. */
const callAnswer = v.union([v.object({ output: v.unknown() }), v.object({ reason: v.picklist(CALL_REASONS) })])

/** So oft liest `poll` höchstens, und so oft ohne Angabe. */
const POLL_MIN_MS = 1000
const POLL_DEFAULT_MS = 5000

type FileState = FileText | Refusal<ReadReason>

/** Der Ordner eines Eintrags, wie `files.changed` ihn nennt (mit `/`); trennt auch am Rückstrich (Pfade unter Windows). */
const parentOf = (entry: string): string => entry.split(/[\\/]/).slice(0, -1).join('/')

/** Was die Erweiterung als Text gibt, als Marke: gelesen mit dem Schema des Vertrags (fremde Daten). */
const branded = <S extends v.GenericSchema<unknown, unknown>>(
  schema: S,
  raw: unknown
): v.InferOutput<S> | undefined => {
  const read = v.safeParse(schema, raw)
  return read.success ? read.output : undefined
}
const asEnvironment = (raw: string) => branded(environmentSchema, raw)
const asEntry = (raw: string) => branded(filledEntry, raw)
const notOpen = { reason: 'not-open' } as const
const outside = { reason: 'outside' } as const

const ticketInfo = ({ path, feature, number, title, type, status, stage, markdown, hash }: Ticket): TicketInfo => ({
  path,
  feature,
  number,
  title,
  type,
  status,
  stage,
  markdown,
  hash
})

/** Das Ergebnis von `writeTicket` als Wert oder Grund. */
function written(result: TicketWriteResult | Refusal<'not-open'>): { ticket: TicketInfo } | Refusal<TicketReason> {
  if ('reason' in result && !('kind' in result)) return result
  switch (result.kind) {
    case 'saved':
      return { ticket: ticketInfo(result.ticket) }
    case 'changed':
      return { reason: 'changed' }
    case 'refused':
      return { reason: result.reason }
    case 'failed':
      return { reason: result.reason === 'missing' ? 'missing' : 'failed' }
  }
}

/** Meldet nur neue Stände: gleiche `version` oder gleicher Grund bleiben still. */
function changes(handler: (state: FileState) => void): (state: FileState) => void {
  let last: string | undefined
  return (state) => {
    const key = 'reason' in state ? `reason:${state.reason}` : `version:${state.version}`
    if (key === last) return
    last = key
    handler(state)
  }
}

type SettingAnswer = Awaited<ReturnType<ExtensionApiClient['extensionApi']['setSetting']>>

/** Die Antwort der Route in den Worten der API v1. */
function settingAnswer(answer: SettingAnswer | Refusal<'unknown-key' | 'not-allowed'>) {
  if ('saved' in answer) return answer
  const { reason } = answer
  if (reason === 'invalid') return { reason: 'invalid-value' } as const
  return reason === 'unknown-key' ? ({ reason: 'unknown-setting' } as const) : { reason }
}

/** Die eigenen Einstellungen: geprüft hier und noch einmal im Kern, der als Einziger liest und schreibt (Q18). */
function ownSettings(
  area: ExtensionApiClient['extensionApi'],
  { id: extension, instance, settings: specs = {} }: Options
): ExtensionApi['settings'] {
  const self = { extension, ...(instance !== undefined && { instance }) }
  const folderOf = (environment: string | undefined) =>
    environment === undefined ? undefined : asEnvironment(environment)

  async function get(environment?: string) {
    // Ohne Einstellungen im Manifest gibt es nichts zu fragen.
    if (Object.keys(specs).length === 0) return {}
    const folder = folderOf(environment)
    const read = await area.settings({ ...self, ...(folder && { environment: folder }) })
    const stored = 'reason' in read ? { app: {}, folder: {} } : read
    const shown = Object.entries(specs).map(([key, one]) => {
      const values: Readonly<Record<string, unknown>> = stored[one.scope]
      return [key, shownSetting(one, Object.hasOwn(values, key) ? values[key] : undefined)]
    })
    return Object.fromEntries(shown) as Record<string, SettingValue>
  }

  async function set(key: string, value: unknown, environment?: string) {
    const one = Object.hasOwn(specs, key) ? specs[key] : undefined
    if (!one) return settingAnswer({ reason: missingSetting(extension, key) })
    if (!acceptsSetting(one, value)) return { reason: 'invalid-value' } as const
    if (one.scope === 'app') return settingAnswer(await area.setSetting({ scope: 'app', ...self, key, value }))
    const folder = folderOf(environment)
    if (!folder) return notOpen
    return settingAnswer(await area.setSetting({ scope: 'folder', ...self, key, value, environment: folder }))
  }
  return { get: get as ExtensionApi['settings']['get'], set }
}

export function createExtensionApi(
  client: ExtensionApiClient,
  options: Options,
  repeat: Repeat
): {
  api: ExtensionApi
  dispose(): void
} {
  let active = true
  let nextSpan = 0
  const diagnostic = options.diagnostic
  const { extensionApi: area } = client
  const extension = options.id
  const owned = new Set<Unsubscribe>()
  const own = (unsubscribe: Unsubscribe): Unsubscribe => {
    if (active) owned.add(unsubscribe)
    else unsubscribe()
    return () => {
      if (owned.delete(unsubscribe)) unsubscribe()
    }
  }

  async function read(raw: string, rawEntry: string): Promise<FileState> {
    const environment = asEnvironment(raw)
    const entry = asEntry(rawEntry)
    if (!environment) return notOpen
    return entry ? area.readFile({ environment, entry }) : outside
  }

  /** `follow` und `poll` dürfen nach dem Abschalten auch ausstehende Antworten nicht mehr zustellen. */
  function watchFile(environment: string, entry: string, handler: (state: FileState) => void) {
    const report = changes(handler)
    const refresh = async () => {
      if (!active) return
      const state = await read(environment, entry)
      if (active) report(state)
    }
    void refresh()
    return () => void refresh()
  }

  /** Ob sie Ereignisse von `name` lesen darf: die des Kerns, eigene, und die aus `uses`. */
  const visible = (name: string): boolean => {
    const owner = ownerOf(name)?.id
    return owner === undefined || owner === extension || (options.uses ?? []).includes(owner)
  }
  const on = (name: string, handler: (event: never) => void, filter?: OnOptions<unknown>): Unsubscribe => {
    const { enter } = options
    const entered = enter ? (event: never) => (enter(), handler(event)) : handler
    if (visible(name))
      return own(
        (client.events.on as (n: string, h: (event: never) => void, o?: OnOptions<unknown>) => Unsubscribe)(
          name,
          entered,
          filter
        )
      )
    api.logger.warn(`events.on ${name}: ${ownerOf(name)?.id ?? ''} steht nicht in uses`)
    return () => {}
  }
  /** Liest weiter, solange eine Seite nur aus Ausgelassenen besteht: Ein Leser hört sonst vor dem Ende auf. */
  async function since(cursor: EventId) {
    for (let from = cursor; ;) {
      const read = await client.events.since(from)
      if ('reason' in read) return read
      const events = read.events.filter(({ name }) => visible(name))
      const last = read.events.at(-1)
      if (events.length > 0 || !read.more || !last) return { events, more: read.more }
      from = last.id
    }
  }
  const events: ExtensionApi['events'] = {
    on: on as ExtensionApi['events']['on'],
    once: onceVia(on as ExtensionApi['events']['on']),
    since,
    async publish(name, payload) {
      if (ownerOf(name)?.id !== extension) return { reason: 'not-own' }
      return client.extensionEvents.publish({ extension, name, payload })
    }
  }

  /** Ein eigener Befehl über `runOwn`; sonst einer des App-Menüs, nur aus der Freigabeliste. */
  async function runCommand(id: string): ReturnType<ExtensionApi['commands']['run']> {
    if (id.startsWith(`${extension}.`)) {
      if (!options.runOwn) return { reason: 'no-window' }
      const result = await options.runOwn(id.slice(extension.length + 1))
      if (!('reason' in result)) return result
      return { reason: result.reason === 'unknown-command' ? 'unknown-command' : 'failed' }
    }
    const command = runnableCommandIds.find((candidate) => candidate === id)
    if (!command) return { reason: 'unknown-command' }
    return allowedCommand(command) ? area.runCommand({ id: command }) : { reason: 'not-allowed' }
  }

  async function listSessions(raw: string) {
    const environment = asEnvironment(raw)
    return environment ? area.sessions({ environment }) : notOpen
  }
  async function listTickets(raw: string) {
    const environment = asEnvironment(raw)
    return environment ? area.tickets({ environment }) : notOpen
  }

  const api: ExtensionApi = {
    id: extension,
    environment: { active: () => area.active() },
    files: {
      read,
      async update(raw, rawEntry, text, { expect }) {
        const refused = updateRefusal(rawEntry, expect)
        if (refused) return { reason: refused }
        const environment = asEnvironment(raw)
        const entry = asEntry(rawEntry)
        if (!environment) return notOpen
        return entry ? area.updateFile({ environment, entry, text, expect }) : outside
      },
      follow(environment, entry, handler) {
        const refresh = watchFile(environment, entry, handler)
        return events.on('files.changed', ({ payload }) => {
          // `''` heißt nach einem Überlauf oder Rescan auch: überall kann sich etwas geändert haben (erweiterungen/20).
          const folder = payload.folder
          if (payload.environment === environment && (folder === '' || folder === parentOf(entry))) refresh()
        })
      },
      poll(environment, entry, handler, { everyMs = POLL_DEFAULT_MS } = {}) {
        const refresh = watchFile(environment, entry, handler)
        return own(repeat(refresh, Math.max(POLL_MIN_MS, everyMs)))
      }
    },
    sessions: {
      list: listSessions,
      async status(environment, sessionId) {
        const listed = await listSessions(environment)
        if ('reason' in listed) return listed
        const id = sessionIdFrom(sessionId)
        const found = listed.sessions.find((session) => session.id === id)
        return found ? { status: found.status } : { reason: 'unknown' }
      },
      async start(raw, { template }) {
        const environment = asEnvironment(raw)
        return environment ? area.startSession({ environment, template }) : notOpen
      }
    },
    tickets: {
      async list(environment) {
        const listed = await listTickets(environment)
        return 'reason' in listed ? listed : { tickets: listed.tickets.map(ticketInfo) }
      },
      async read(environment, path) {
        const listed = await listTickets(environment)
        if ('reason' in listed) return listed
        const found = listed.tickets.find((ticket) => ticket.path === path)
        return found ? { ticket: ticketInfo(found) } : { reason: 'missing' }
      },
      async writeTicket(raw, rawPath, { hash, change }) {
        const environment = asEnvironment(raw)
        const path = asEntry(rawPath)
        if (!environment) return notOpen
        return path ? written(await area.writeTicket({ environment, path, hash, change })) : outside
      }
    },
    commands: { run: runCommand },
    settings: ownSettings(area, options),
    data: {
      loadData: () => area.loadData({ extension }),
      async saveData(data) {
        if ((JSON.stringify(data)?.length ?? 0) > MAX_EXTENSION_TEXT) return { reason: 'too-large' }
        return area.saveData({ extension, data: { ...data } })
      }
    },
    ...(diagnostic && options.diagnosticNames?.length
      ? {
          diagnostics: {
            start(operation: string) {
              if (!active || !options.diagnosticNames?.includes(operation)) return
              const span = ++nextSpan
              diagnostic({ phase: 'begin', span, operation })
              let ended = false
              return (outcome: 'ok' | 'failed') => {
                if (ended || !active) return
                ended = true
                diagnostic({ phase: 'end', span, outcome })
              }
            }
          }
        }
      : {}),
    logger: {
      error: (text) => area.log({ extension, level: 'error', text }),
      warn: (text) => area.log({ extension, level: 'warn', text }),
      info: (text) => area.log({ extension, level: 'info', text }),
      debug: (text) => area.log({ extension, level: 'debug', text })
    },
    git: {
      async state(raw, rawCheckout) {
        const environment = asEnvironment(raw)
        if (!environment) return { reason: 'unknown-environment' }
        if (rawCheckout === undefined) return area.gitState({ environment })
        const checkout = branded(checkoutId, rawCheckout)
        return checkout === undefined ? { reason: 'unknown-checkout' } : area.gitState({ environment, checkout })
      }
    },
    events,
    workflows: {
      intercept(level, handler) {
        if (!options.intercept) return { reason: 'not-main' }
        const added = options.intercept(level, handler)
        return typeof added === 'function' ? own(added) : added
      }
    },
    status: {
      async set(word) {
        if (word !== undefined && !(options.statusWords ?? []).includes(word)) return { reason: 'unknown-word' }
        if (!options.setStatus) return { reason: 'not-running' }
        await options.setStatus(word ?? null)
        return { set: true }
      }
    },
    ext: {
      async call(entry, input) {
        const sent = await checked(entry.input, input)
        if (!sent) return { reason: 'invalid-input' }
        if (!options.call) return { reason: 'not-running' }
        const answer = v.safeParse(callAnswer, await options.call(extChannel(extension, entry.name), sent.value))
        if (!answer.success) return { reason: 'failed' }
        if ('reason' in answer.output) return { reason: answer.output.reason }
        const received = await checked(entry.output, answer.output.output)
        return received ? { output: received.value } : { reason: 'invalid-output' }
      }
    }
  }

  return {
    api,
    dispose() {
      active = false
      for (const unsubscribe of [...owned]) {
        owned.delete(unsubscribe)
        unsubscribe()
      }
    }
  }
}
