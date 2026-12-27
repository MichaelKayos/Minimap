/**
 * Code einer Erweiterung startet beim ersten Gebrauch (Q17, erweiterungen/09): Die Beiträge stehen aus dem Manifest
 * schon da; das Bündel lädt erst, wenn ein Befehl läuft (oder der Host es sonst braucht). Dann läuft einmal
 * `activate(context)`, danach der Handler mit demselben Kontextobjekt. Das Kontextobjekt ersetzt Composables im
 * Setup: Eine Erweiterung bekommt die API und `own`, nichts aus dem Inneren des Kerns.
 *
 * Fehler bleiben Ergebnisse: Ein Bündel, das nicht lädt oder dessen `activate` scheitert, ist `load-failed` (der Host
 * schaltet die Erweiterung dann mit Grund ab, erweiterungen/12); ein Handler, der wirft, ist `failed` und steht im
 * Protokoll der App.
 */
import * as v from 'valibot'
import { isRecord } from '../util/as-object'
import type { Refused } from '../file-problem'
import type { ExtensionApi, ExtensionContext, ExtensionModule } from './api'
import { checked, type CallReason } from './own-contract'

type RunResult = { readonly ran: true } | Refused<'load-failed' | 'unknown-command' | 'failed' | 'disposed'>

/** Eine Seite: ihre Komponente und das Kontextobjekt, das sie als Prop `context` bekommt (erweiterungen/10). */
type PageResult =
  | { readonly component: object; readonly context: ExtensionContext }
  | Refused<'load-failed' | 'unknown-page' | 'disposed'>

/**
 * Die Arten von Teilen des Bündels, die der Kern einzeln lädt (erweiterungen/26): ein Zugriff für alle statt einer je
 * Art. Spätere Behälter für Nutzer ergänzen hier ihre Art (erweiterungen/24, 28, 29): Listen der Seitenleiste je
 * Ribbon-Bereich und der eine eigene Abschnitt in den Einstellungen (Name `''`).
 */
type PartKind = 'capabilities' | 'sidebarLists' | 'settingsSection' | 'paneKinds'

/**
 * Was das Bündel nach dem Manifest mitbringen muss (erweiterungen/29): je Ribbon-Bereich seine Liste und, mit
 * `contributes.settingsSection`, den Abschnitt. Fehlt etwas, gilt das Bündel als nicht geladen (`load-failed`), gleich,
 * welcher Gebrauch zuerst lädt; `activate` läuft dann nicht. `missing` nennt darüber hinaus, was fehlt (erweiterungen/24:
 * die Ansicht einer Inhaltsart des Manifests).
 */
interface Requires {
  readonly sidebarLists?: readonly string[]
  readonly settingsSection?: boolean
  readonly missing?: (module: ExtensionModule) => readonly string[]
}

interface LazyOptions {
  readonly requires?: Requires
  /** Das Bündel ist geladen und `activate` lief: etwa für Zähler, die erst dann gelten (erweiterungen/29). */
  readonly onReady?: () => void
}

/** Ein Teil des Bündels: so, wie das Bündel ihn gibt (prüfen muss der Leser), mit dem Kontextobjekt. */
type PartResult =
  | { readonly impl: unknown; readonly context: ExtensionContext }
  | Refused<'load-failed' | 'unknown-part' | 'disposed'>

/** Ein Aufruf des eigenen Vertrags im Host (erweiterungen/12): die geprüfte Ausgabe oder ein Grund. */
type HandleResult = { readonly output: unknown } | Refused<CallReason | 'disposed'>

interface LazyExtension {
  /** Startet sie ohne Befehl, etwa den Haupt-Teil im Erweiterungs-Host (erweiterungen/12). */
  activate(): Promise<{ readonly ready: true } | Refused<'load-failed' | 'disposed'>>
  /** Lädt beim ersten Mal und ruft den Eintrag `name` des eigenen Vertrags, geprüft mit dessen Schemas (Q20). */
  handle(name: string, input: unknown): Promise<HandleResult>
  /** Lädt beim ersten Mal und führt den Befehl `name` aus `contributes.commands` aus. */
  run(name: string): Promise<RunResult>
  /** Lädt beim ersten Mal und gibt die Seite `name` aus `contributes.pages`. */
  page(name: string): Promise<PageResult>
  /**
   * Lädt beim ersten Mal und gibt den Teil `name` der Art `kind` (erweiterungen/26: eine Fähigkeit; 29: Liste,
   * Abschnitt; 24: die Ansicht einer Inhaltsart).
   */
  part(kind: PartKind, name: string): Promise<PartResult>
  /**
   * Der Zähler des Ribbon-Bereichs `area` (erweiterungen/29), so, wie das Bündel ihn gibt (prüfen muss der Leser):
   * synchron, ohne zu laden; vor dem Laden und wenn er wirft `undefined`.
   */
  count(area: string): unknown
  /** Ob das Bündel schon geladen ist (für Tests und den Entwicklermodus). */
  readonly loaded: boolean
  /** Abschalten: erst, was `own` bekam (das Jüngste zuerst), dann `deactivate`. */
  dispose(): void
}

/** Ein Schema nach Standard Schema, so weit der Host es braucht (`./own-contract.ts`). */
const standard = v.looseObject({ '~standard': v.looseObject({ validate: v.function() }) })

const moduleSchema = v.looseObject({
  activate: v.optional(v.function()),
  commands: v.optional(v.record(v.string(), v.function())),
  pages: v.optional(v.record(v.string(), v.union([v.looseObject({}), v.function()]))),
  contract: v.optional(v.array(v.looseObject({ name: v.string(), input: standard, output: standard }))),
  handlers: v.optional(v.record(v.string(), v.function())),
  capabilities: v.optional(v.record(v.string(), v.looseObject({}))),
  sidebarLists: v.optional(v.record(v.string(), v.union([v.looseObject({}), v.function()]))),
  ribbonCount: v.optional(v.record(v.string(), v.function())),
  settingsSection: v.optional(v.union([v.looseObject({}), v.function()])),
  paneKinds: v.optional(v.record(v.string(), v.unknown())),
  deactivate: v.optional(v.function())
})

/** Bringt das Bündel, was das Manifest nennt (`Requires`)? */
const complete = (found: ExtensionModule, { sidebarLists = [], settingsSection = false }: Requires): boolean =>
  sidebarLists.every((area) => Object.hasOwn(found.sidebarLists ?? {}, area)) &&
  (!settingsSection || found.settingsSection !== undefined)

/** Ein Bündel ist ein Modul mit `default`, das eine Erweiterung ist; sonst gilt es als nicht geladen. */
/** Für das Protokoll nur die Art des Fehlers, nie seine Meldung. */
const errorName = (error: unknown): string => (error instanceof Error ? error.name : 'unbekannt')

function moduleOf(loaded: unknown): ExtensionModule | undefined {
  const value = isRecord(loaded) && 'default' in loaded ? loaded['default'] : loaded
  return v.is(moduleSchema, value) ? (value as unknown as ExtensionModule) : undefined
}

export function lazyExtension(
  load: () => Promise<unknown>,
  api: ExtensionApi,
  { requires = {}, onReady }: LazyOptions = {}
): LazyExtension {
  const owned: (() => void)[] = []
  let started: Promise<ExtensionModule | undefined> | undefined
  let module: ExtensionModule | undefined
  let disposed = false
  /** Ein Zähler, der wirft, steht einmal je Erweiterung im Protokoll, nicht bei jeder Rechnung des Ribbons. */
  let countWarned = false

  /** Was eine Erweiterung abmeldet, darf scheitern, ohne den Rest stehen zu lassen. */
  function release(dispose: () => void): void {
    try {
      dispose()
    } catch (error) {
      api.logger.error(`Abschalten gescheitert: ${errorName(error)}`)
    }
  }

  // Schon abgeschaltet (etwa während `activate` noch lief): Was sie jetzt anmeldet, endet sofort.
  const context: ExtensionContext = { api, own: (dispose) => (disposed ? release(dispose) : void owned.push(dispose)) }

  async function start(): Promise<ExtensionModule | undefined> {
    try {
      const found = moduleOf(await load())
      if (!found) return undefined
      if (!complete(found, requires)) {
        api.logger.error('Laden gescheitert: Teile aus dem Manifest fehlen im Bündel')
        return undefined
      }
      const missing = requires.missing?.(found) ?? []
      // Nur die Namen aus dem Manifest, keine Inhalte.
      if (missing.length) return void api.logger.error(`Laden gescheitert: ${missing.join(', ')}`)
      await found.activate?.(context)
      module = found
      onReady?.()
      // Abgeschaltet, während `activate` lief: `dispose` kannte das Modul noch nicht.
      if (disposed) release(() => found.deactivate?.())
      return found
    } catch (error) {
      api.logger.error(`Laden gescheitert: ${errorName(error)}`)
      return undefined
    }
  }

  /** Das geladene Modul, beim ersten Aufruf geladen; ein Grund, wenn sie abgeschaltet ist oder nicht lädt. */
  async function ready(): Promise<ExtensionModule | Refused<'load-failed' | 'disposed'>> {
    if (disposed) return { reason: 'disposed' }
    started ??= start()
    const found = await started
    if (disposed) return { reason: 'disposed' }
    return found ?? { reason: 'load-failed' }
  }

  /** Der Handler eines Eintrags mit geprüfter Eingabe und Ausgabe; was er wirft, steht nur im Protokoll. */
  async function call(found: ExtensionModule, name: string, input: unknown): Promise<HandleResult> {
    const entry = found.contract?.find((one) => one.name === name)
    const handler = found.handlers?.[name]
    if (!entry || typeof handler !== 'function') return { reason: 'unknown-entry' }
    const accepted = await checked(entry.input, input)
    if (!accepted) return { reason: 'invalid-input' }
    let output: unknown
    try {
      output = await (handler as (input: unknown, context: ExtensionContext) => unknown)(accepted.value, context)
    } catch (error) {
      api.logger.error(`Aufruf ${name} gescheitert: ${errorName(error)}`)
      return { reason: 'failed' }
    }
    const answered = await checked(entry.output, output)
    return answered ? { output: answered.value } : { reason: 'invalid-output' }
  }

  return {
    get loaded() {
      return module !== undefined
    },
    async activate() {
      const found = await ready()
      return 'reason' in found ? found : { ready: true }
    },
    async handle(name, input) {
      const found = await ready()
      return 'reason' in found ? found : call(found, name, input)
    },
    async page(name) {
      const found = await ready()
      if ('reason' in found) return found
      const component = found.pages?.[name]
      return component ? { component, context } : { reason: 'unknown-page' }
    },
    async part(kind, name) {
      const found = await ready()
      if ('reason' in found) return found
      const parts: Readonly<Record<string, unknown>> =
        kind === 'settingsSection' ? (found.settingsSection ? { '': found.settingsSection } : {}) : (found[kind] ?? {})
      return Object.hasOwn(parts, name) ? { impl: parts[name], context } : { reason: 'unknown-part' }
    },
    count(area) {
      const counter = disposed ? undefined : module?.ribbonCount?.[area]
      if (typeof counter !== 'function') return undefined
      try {
        return counter(context)
      } catch (error) {
        if (!countWarned) api.logger.error(`Zähler ${area} gescheitert: ${errorName(error)}`)
        countWarned = true
        return undefined
      }
    },
    async run(name) {
      const found = await ready()
      if ('reason' in found) return found
      const handler = found.commands?.[name]
      if (typeof handler !== 'function') return { reason: 'unknown-command' }
      try {
        await handler(context)
        return { ran: true }
      } catch (error) {
        api.logger.error(`Befehl ${name} gescheitert: ${errorName(error)}`)
        return { reason: 'failed' }
      }
    },
    dispose() {
      if (disposed) return
      disposed = true
      for (const dispose of [...owned.toReversed(), () => module?.deactivate?.()]) release(dispose)
      owned.length = 0
    }
  }
}
