/**
 * Die Einheit einer Erweiterung (erweiterungen/03, Architektur §2, Spike 02): was Haupt und Renderer gleich lesen,
 * ohne Node und Vue. Es sind Daten: Der Host liest daraus Vertrag, Katalog, Einstellungen, Befehle und Seiten,
 * bevor Code der Erweiterung läuft (Q17). Die Ableitungen stehen in `./registry.ts`, die Liste in `./index.ts`.
 *
 * Kein Import mit Node oder Vue: ESLint lädt den Vertrag samt dieser Datei über `runnerImport` (`eslint.config.js`).
 */
import type * as v from 'valibot'
import type { AgentOperation } from '../agent-api/define-operation'
import type { AppMenuState, AppSubmenu } from '../app-menu-commands'
import type { KeySpec } from '../command-keys'
import type { Entry } from '../contract/define'
import type { CoreEventEntry } from '../contract/events/define'
import type { InterceptLevel } from '../extension-api/intercept'
import type { OverviewAreaId } from '../key-catalog'
import type { RibbonIcon, SearchIcon } from '../search-icon'
import { isCapabilityName, userMayOffer, type CapabilityName } from '../capabilities/names'

/** Ein Bereich des Vertrags: Name des Eintrags → Eintrag. */
type ContractArea = Readonly<Record<string, Entry>>

/**
 * Wo eine Erweiterung in Workflows eingreift (architecture/136): je Ebene (`run` vor dem Lauf, `task` vor jeder
 * Aufgabe) die geschlossene Menge ihrer Gründe einer Ablehnung. Nur erklärte Ebenen nimmt `intercept` an; die
 * Einstellungen zeigen danach, dass sie eingreift.
 */
type PluginIntercepts = { readonly [L in InterceptLevel]?: { readonly reasons: readonly string[] } }

/** Ein Teil des Katalogs: Text, Funktion oder tiefer. */
export type CatalogPart = Readonly<Record<string, unknown>>

/** Der eigene Katalog einer Erweiterung in beiden Sprachen; `en` hat die Form von `de` (Q19). */
export interface PluginCatalog<M> {
  readonly de: M
  readonly en: NoInfer<M>
}

/** Die Texte einer Kern-Erweiterung (`<id>/messages.ts`): prüft, dass `en` die Form von `de` hat. */
export const pluginMessages = <M extends CatalogPart>(messages: PluginCatalog<M>): PluginCatalog<M> => messages

declare const catalog: unique symbol

/** Nur der Typ des eigenen Katalogs, ohne Text. */
interface CatalogType<M> {
  readonly [catalog]?: M
}

/**
 * Sagt den Daten einer Kern-Erweiterung den Typ ihres Katalogs, ohne ihn zu laden (performance/10):
 * `catalog: catalogType<typeof canvasMessages>()` mit `import type` aus `./messages`.
 */
export const catalogType = <T extends { readonly de: CatalogPart }>(): CatalogType<T['de']> => ({})

/**
 * Woher eine Erweiterung kommt. Nur Nutzer-Erweiterungen bekommen Namensräume (`nameIn`); sie entstehen allein aus
 * dem Manifest (`manifestToPlugin`, erweiterungen/25), `definePlugin` ist für den Kern.
 */
export type PluginOrigin = 'core' | 'user'

/**
 * Was ein Befehl öffnet, als Daten statt einer Fabrik (erweiterungen/19): eine eigene Seite aus `pages`, oder die
 * eigene Zeile in Einstellungen › Erweiterungen mit ihrem Abschnitt (`{ settings: true }`, ab erweiterungen/29 und 32).
 * Den Handler baut der Rahmen; vor dem Gebrauch läuft so kein Code der Erweiterung. Eine weitere Form kommt nur als
 * neues Glied mit Eintrag in `docs/breaking-changes.md`.
 */
type PluginOpens<Pages extends string = string> = Pages | { readonly settings: true }

/** Ein Befehl des App-Menüs; sein Titel liest nur den Katalog der eigenen Erweiterung (kein Typ-Zyklus, TS2456). */
interface PluginMenuCommand<M, Pages extends string = string> {
  title(m: M): string
  keys?: KeySpec
  scope?: string
  enabled?(state: AppMenuState): boolean
  menu: AppSubmenu
  section: string
  window?: true
  /**
   * Der Platz im Menü: vor diesem Befehl des Kerns; ohne Angabe am Ende. Die Folge der Einträge ist das Menü.
   * Nur `string`: Der Typ der Kern-IDs hinge über die Titel an `Messages` und damit an dieser Liste (Zyklus);
   * eine unbekannte ID lässt darum `inMenuOrder` beim Start scheitern.
   */
  before?: string
  /** Wo der Befehl in der Übersicht der Kürzel steht, mit eigenem Platz `before`; Pflicht mit `keys`. */
  overview?: { area: OverviewAreaId; before?: string }
  /** Sein Symbol in der Suche der App. */
  icon?: SearchIcon
  /** Was er im Fenster öffnet (nur mit `window: true`); der Rahmen baut daraus den Handler. */
  opens?: PluginOpens<Pages>
  /**
   * Im Terminal bleibt die Taste beim Prozess (`claude`, Shell), das Menü bekommt sie dort nicht: für Befehle, die im
   * Terminal nichts täten. Terminal-Sessions verlieren durch eine Erweiterung keine Taste (Pro-Modus).
   */
  terminalKeeps?: true
}

/**
 * Ein Befehl der Oberfläche (erweiterungen/05): Knopf oder Kürzel in einer Ansicht, im Register `uiCommands`
 * (`src/shared/commands.ts`). Wie beim App-Menü liest der Titel nur den eigenen Katalog.
 */
interface PluginUiCommand<M, Pages extends string = string> {
  title(m: M): string
  /** Was er öffnet; der Rahmen baut daraus den Handler (für Befehle der Oberfläche erst mit erweiterungen/32). */
  opens?: PluginOpens<Pages>
  keys?: KeySpec
  /** Wo die Taste gilt (`Command.scope`); zwei Befehle im selben Bereich teilen keine Taste. */
  scope?: string
  /** Wo der Befehl in der Übersicht der Kürzel steht; Pflicht mit `keys`. `where` liest den eigenen Katalog. */
  overview?: { area: OverviewAreaId; before?: string; where?(m: M): string }
}

/** Eine Hauptseite: ihr Name ist die Ansicht. */
export interface PluginPage<M = CatalogPart> {
  /**
   * Ihr Name, etwa im Titel ihres Tabs (app-rahmen/92); liest nur den eigenen Katalog. Ohne Angabe nennt ihn ein
   * Ribbon-Bereich mit dieser Seite, sonst das Wort „Seite“.
   */
  title?(m: M): string
  /** Strg+F nimmt den Filter der Seite (suche/07). */
  filter?: true
  /** Die Seite erfährt, ob sie verdeckt ist. */
  hidden?: true
}

/**
 * Ein Ribbon-Bereich (erweiterungen/18): ein Knopf im Ribbon mit Liste in der Seitenleiste, Befehl unter „Gehe zu“
 * (`go-<bereich>`, bei Nutzer-Erweiterungen `<id>.go-<bereich>`, `goCommandOf`, erweiterungen/29) und gemerkt wie die Bereiche des Kerns (`sidebarTabs`, `ribbonOrder`). Liste und Zähler bringt
 * der Renderer-Teil (`sidebarLists`, `ribbonCount`). Der Name liest nur den eigenen Katalog.
 */
type PluginRibbonArea<M, Page extends string> = {
  /** Sein Name im Ribbon, in der Kopfzeile der Seitenleiste und unter „Gehe zu“. */
  title(m: M): string
  icon: RibbonIcon
  /** Das Symbol seines Befehls `go-<bereich>` in der Suche der App; ohne Angabe keines. */
  searchIcon?: SearchIcon
  /** Sein Platz im Ribbon: vor diesem Bereich des Kerns; ohne Angabe am Ende. */
  before?: string
  /** Fehlt die optionale Erweiterung am Ziel, vor diesem Bereich des Kerns einordnen. */
  fallbackBefore?: string
  /** „Gehe zu“ bringt den Fokus in seine Liste in der Seitenleiste. */
  focus?: true
  /**
   * Nur aus dem Manifest (`manifestToPlugin`, erweiterungen/29): der Schlüssel des Namens im eigenen Katalog. So liest
   * das Ribbon auch die Sprache, in der der Name steht (`lang`, Q19).
   */
  titleKey?: string
  /**
   * Ein „+“ in seiner Kopfzeile (erweiterungen/30) mit diesem Namen: Es öffnet das Menü seiner Liste
   * (`showAddMenu(opener)` und `addMenu` der Liste aus `sidebarLists`), mit `popup: 'dialog'` statt des Menüs einen
   * Dialog (whiteboards/02). Ohne Angabe hat die Kopfzeile keines.
   */
  add?: { title(m: M): string; popup?: 'dialog' }
  /**
   * Eine Lupe in seiner Kopfzeile, vor dem „+“, mit diesem Namen (whiteboards/08): Sie öffnet und schließt die Suche
   * seiner Liste (`search` der Liste aus `sidebarLists`: `{ open, toggle }`).
   */
  search?: { title(m: M): string }
} & (
  | {
      /** Hat eine Übersichtsseite: `page`, eine Seite der Erweiterung; zeigt der Hauptbereich sie, folgt der Bereich. */
      overview: true
      page: Page
    }
  | { overview: false; page?: never }
)

/**
 * Eine Inhaltsart der Felder (erweiterungen/08, `contributes.paneKinds`): Dateien, die die Erweiterung in einem Feld
 * in ihrer eigenen Ansicht zeigt statt als Text, erkannt an der Endung. Die Ansicht bringt der Renderer-Teil
 * (`paneKinds`); läuft die Erweiterung nicht, zeigt das Feld die Datei als Text.
 */
interface PluginPaneKind {
  /** Die Endungen ihrer Dateien, klein und mit Punkt (`.canvas`). */
  readonly files: readonly `.${string}`[]
}

/**
 * Die Beschriftung einer Einstellung in der Liste der Erweiterungen (erweiterungen/07, Q18): ihr Titel, bei einer
 * Auswahl (`v.picklist`) dazu je Wert sein Name.
 */
export type SettingLabel = string | { readonly title: string; readonly options: Readonly<Record<string, string>> }

interface PluginSpec<
  Id extends string,
  O extends PluginOrigin,
  C extends Readonly<Record<string, ContractArea>>,
  M extends CatalogPart,
  S extends Readonly<Record<string, v.GenericSchema>>,
  Cmd extends Readonly<Record<string, PluginMenuCommand<M, keyof P & string>>>,
  P extends Readonly<Record<string, PluginPage<M>>>,
  U extends readonly string[] = readonly string[],
  UI extends Readonly<Record<string, PluginUiCommand<M, keyof P & string>>> = Readonly<
    Record<string, PluginUiCommand<M, keyof P & string>>
  >,
  R extends Readonly<Record<string, PluginRibbonArea<M, keyof P & string>>> = Readonly<
    Record<string, PluginRibbonArea<M, keyof P & string>>
  >,
  Caps extends readonly string[] = readonly string[],
  E extends readonly PluginEvent<Id>[] = readonly PluginEvent<Id>[],
  I extends PluginIntercepts = PluginIntercepts,
  Ops extends readonly PluginOperation<Id>[] = readonly PluginOperation<Id>[]
> {
  /** Kleinbuchstaben, Ziffern und `-`: taugt für die CLI (Q24). */
  readonly id: Id
  /** Ihr Name in der Liste der Erweiterungen (erweiterungen/07); liest nur den eigenen Katalog. Ohne: die `id`. */
  title?(m: M): string
  /**
   * Ohne Angabe eine Kern-Erweiterung; sie behält ihre Namen (Kanäle, Befehls-IDs, Schlüssel). Eine
   * Nutzer-Erweiterung setzt nur `manifestToPlugin`.
   */
  readonly origin?: O
  /**
   * Bereiche des Vertrags. Kanäle einer Nutzer-Erweiterung beginnen mit `ext.<id>.` (Q20). Kern-Erweiterungen
   * geben ihn nicht hier, sondern mit `withContract` in `<id>/contract.ts`: Ihre Schemas brauchen nur Haupt und
   * Preload, und die Daten lädt die Oberfläche vor dem ersten Bild (Budget des Einstiegs).
   */
  readonly contract?: C
  /** Der Typ des eigenen Katalogs (`catalogType`): Ihn lesen `title`, `where` und `settingLabels`. */
  readonly catalog?: CatalogType<M>
  /**
   * Die Texte einer Nutzer-Erweiterung aus ihrem Manifest; `de` fällt Text für Text auf `en` zurück
   * (`manifestToPlugin`). Kern-Erweiterungen geben sie nicht hier, sondern in `<id>/messages.ts` (Liste
   * `./messages.ts`): Die Daten lädt die Oberfläche vor dem ersten Bild, die Texte nicht (Budget des Einstiegs).
   */
  readonly messages?: PluginCatalog<M>
  /**
   * Schema mit Vorgabe je Schlüssel; gespeichert als Schlüssel, bei Nutzer-Erweiterungen als `<id>.<schlüssel>`
   * (ihre Schemas macht `manifestToPlugin` aus dem Manifest, `settingSchemaOf`).
   */
  readonly settings: S
  /** Die Beschriftungen der Einstellungen in der Liste (erweiterungen/07); ohne Eintrag steht der Schlüssel. */
  settingLabels?(m: M): { readonly [K in keyof S]?: SettingLabel }
  /** Befehle des App-Menüs; bei Nutzer-Erweiterungen mit der ID `<id>.<befehl>`. */
  readonly menuCommands: Cmd
  readonly pages: P
  /** Befehle der Oberfläche (`uiCommands`); bei Nutzer-Erweiterungen mit der ID `<id>.<befehl>`. */
  readonly uiCommands?: UI
  /**
   * Die Erweiterungen, deren Dienste diese nutzt (Q22), mit ihrer `id`. Der Host startet sie vorher; fehlt eine,
   * steht diese als „braucht X“, ein Kreis scheitert (`./order.ts`). Was eine Erweiterung bietet, gibt ihr
   * Haupt-Teil mit `provides` (`src/main/ipc/plugins/define.ts`); ein eigenes `provides` in den Daten braucht es
   * nicht, die `id` nennt den Dienst.
   */
  readonly uses?: U
  /**
   * Der Schalter ohne Wahl (erweiterungen/37): ohne Angabe an. Nur Kern-Erweiterungen erklären ihn, `manifestToPlugin`
   * setzt ihn nie; ein gesetzter Eintrag in `pluginSwitches` überschreibt ihn (`switchedOff` in `./order.ts`).
   */
  readonly defaultSwitch?: 'on' | 'off'
  /** Ribbon-Bereiche (erweiterungen/18); bei Nutzer-Erweiterungen mit der ID `<id>.<bereich>`. */
  readonly ribbonAreas?: R
  /** Inhaltsarten der Felder (erweiterungen/08): je Art die Endungen ihrer Dateien. */
  readonly paneKinds?: Readonly<Record<string, PluginPaneKind>>
  /**
   * Die Fähigkeiten des Kerns, die sie anbietet (erweiterungen/26, `src/shared/capabilities/`); die Umsetzung gibt
   * ihr Teil (`capabilities: { '<name>': … }`). Nennen die Daten eine, verlangt der Teil sie beim Übersetzen.
   */
  readonly capabilities?: Caps
  /**
   * Die Ereignisse der Erweiterung (architecture/123, ADR 0033), mit `coreEvent()` wie die des Kerns. Ihr Name ist
   * `<id>.<was-geschah>`: Ein anderer erster Teil scheitert beim Übersetzen. Pflicht für jede Kern-Erweiterung, auch
   * leer (`tests/lint/ereignisse-der-erweiterungen.test.ts`); der Katalog (`contract/events/index.ts`) nimmt sie auf.
   */
  readonly events?: E
  /**
   * `'fixed'`: eine feste Kern-Erweiterung (architecture/130, Git). Die Liste der Erweiterungen zeigt sie ohne
   * Schalter als „fest“; ein gespeichertes „aus“ in `pluginSwitches` (oder ein altes `disabledPlugins`) hat keine
   * Wirkung (`switchedOff` in `./order.ts`). Schlägt ihr Start fehl, gilt sie trotzdem als fehlgeschlagen. Ohne
   * Angabe ist sie schaltbar. Nur Kern-Erweiterungen; `manifestToPlugin` setzt es nie.
   */
  readonly switch?: 'fixed'
  /**
   * Eingriffe vor Lauf und Aufgabe (architecture/136): je Ebene die Gründe einer Ablehnung. Der Haupt-Teil meldet
   * seinen Handler mit `workflows.intercept` an (`src/main/ipc/plugins/define.ts`).
   */
  readonly intercepts?: I
  /**
   * Die Operationen, die sie zur Agenten-API beiträgt (agenten-zugriff/24, ADR 0047), mit `defineOperation` wie die des
   * Kerns und der Kennung `<id>.<verb>`. Die Handler gibt ihr Haupt-Teil (`operations`, dort Pflicht).
   */
  readonly operations?: Ops
  /** Je eigenem Grund ihrer Operationen das Wort für CLI und Einstellungen; liest nur den eigenen Katalog. */
  reasonWords?(m: M): Readonly<Record<string, string>>
}

/** Eine Operation der Kern-Erweiterung `Id`. */
type PluginOperation<Id extends string = string> = AgentOperation & { readonly id: `${Id}.${string}` }

/** Die Ebenen, auf denen `P` eingreift, und je Ebene ihre Gründe. */
export type InterceptsOf<P extends Plugin> = NonNullable<P['intercepts']>

/** Ein Ereignis einer Kern-Erweiterung `Id`: ein Eintrag aus `coreEvent()` mit dem Namen `<id>.<was-geschah>`. */
type PluginEvent<Id extends string = string> = CoreEventEntry<`${Id}.${string}`>

/** Die Ereignisse einer Erweiterung, oder keine. */
export type EventsOf<P extends Plugin> = NonNullable<P['events']>[number]

/** Eine erklärte Erweiterung. */
export type Plugin = PluginSpec<
  string,
  PluginOrigin,
  Readonly<Record<string, ContractArea>>,
  CatalogPart,
  Readonly<Record<string, v.GenericSchema>>,
  // Der Titel liest den eigenen Katalog; als Methode ist sein Parameter bivariant, jeder Katalog passt.
  Readonly<Record<string, PluginMenuCommand<CatalogPart>>>,
  Readonly<Record<string, PluginPage>>,
  readonly string[],
  Readonly<Record<string, PluginUiCommand<CatalogPart>>>,
  Readonly<Record<string, PluginRibbonArea<CatalogPart, string>>>
>

/**
 * Eine Kern-Erweiterung (erweiterungen/03). Nur für den Kern: Nutzer-Erweiterungen entstehen allein aus
 * `extension.json` über `manifestToPlugin` (`./manifest-to-plugin.ts`, erweiterungen/25); `origin` nimmt hier
 * nur `core`.
 */
export function definePlugin<
  const Id extends string,
  M extends CatalogPart,
  const S extends Readonly<Record<string, v.GenericSchema>>,
  const Cmd extends Readonly<Record<string, PluginMenuCommand<M, keyof P & string>>>,
  const P extends Readonly<Record<string, PluginPage<M>>>,
  const UI extends Readonly<Record<string, PluginUiCommand<M, keyof P & string>>>,
  const R extends Readonly<Record<string, PluginRibbonArea<M, keyof P & string>>>,
  const U extends readonly string[] = readonly [],
  const Caps extends readonly CapabilityName[] = readonly [],
  const E extends readonly PluginEvent<NoInfer<Id>>[] = readonly [],
  const I extends PluginIntercepts = Record<never, never>,
  const Ops extends readonly PluginOperation<NoInfer<Id>>[] = readonly [],
  C extends Readonly<Record<string, ContractArea>> = Record<never, never>
>(
  spec: PluginSpec<Id, 'core', C, M, S, Cmd, P, U, UI, R, Caps, E, I, Ops>
): Defined<Id, C, M, S, Cmd, P, U, UI, R, Caps, E, I, Ops> {
  return spec as Defined<Id, C, M, S, Cmd, P, U, UI, R, Caps, E, I, Ops>
}

/** Was `definePlugin` liefert: Mit Vertrag ist `contract` gesetzt, ohne bleibt es offen (Kern-Erweiterungen). */
type Defined<
  Id extends string,
  C extends Readonly<Record<string, ContractArea>>,
  M extends CatalogPart,
  S extends Readonly<Record<string, v.GenericSchema>>,
  Cmd extends Readonly<Record<string, PluginMenuCommand<M, keyof P & string>>>,
  P extends Readonly<Record<string, PluginPage<M>>>,
  U extends readonly string[],
  UI extends Readonly<Record<string, PluginUiCommand<M, keyof P & string>>>,
  R extends Readonly<Record<string, PluginRibbonArea<M, keyof P & string>>>,
  Caps extends readonly CapabilityName[],
  E extends readonly PluginEvent<Id>[],
  I extends PluginIntercepts,
  Ops extends readonly PluginOperation<Id>[]
> = PluginSpec<Id, 'core', C, M, S, Cmd, P, U, Given<UI>, Given<R>, Caps, E, I, Ops> &
  ([keyof C] extends [never] ? unknown : { readonly contract: C })

/**
 * Ohne `uiCommands` (oder `ribbonAreas`) bleibt der Parameter bei seiner Schranke (ein Index über `string`); dann
 * keine. Eine Vorgabe statt dieser Prüfung nähme den Titeln den Typ ihres Parameters (TS7006).
 */
type Given<UI> = string extends keyof UI ? Record<never, never> : UI

/**
 * Der Name eines Beitrags im Register: Kern-Erweiterungen behalten ihn, Nutzer-Erweiterungen (aus dem Manifest,
 * `manifestToPlugin`) bekommen `<id>.`. Nur hier entsteht `<id>.<name>`; zurück geht es mit `ownerOf`.
 */
export type NameIn<P extends Plugin, K extends string> = NonNullable<P['origin']> extends 'user' ? `${P['id']}.${K}` : K

export const nameIn = (plugin: Pick<Plugin, 'id' | 'origin'>, name: string): string =>
  plugin.origin === 'user' ? `${plugin.id}.${name}` : name

/**
 * Der Befehl „Gehe zu“ eines Ribbon-Bereichs (erweiterungen/29, Entscheidung 7): im Kern `go-<bereich>`, bei einer
 * Nutzer-Erweiterung `<id>.go-<bereich>` wie jeder ihrer Befehle (Q24).
 */
export const goCommandOf = (plugin: Pick<Plugin, 'id' | 'origin'>, area: string): string =>
  plugin.origin === 'user' ? nameIn(plugin, `go-${area}`) : `go-${area}`

/** Wie die ID einer Erweiterung und der Name eines Befehls aussehen dürfen: für die CLI ohne Anführungszeichen. */
export const CLI_NAME = /^[a-z][a-z0-9-]*$/

/**
 * Was der Typ nicht sagen kann, beim Eintrag in das Register: IDs für die CLI (Q24) und die Kanäle einer
 * Nutzer-Erweiterung unter `ext.<id>.` (Q20). Eine Kennung statt eines Satzes, wie bei `plugin-duplicate`; ohne
 * Befund `undefined`. Für eine Nutzer-Erweiterung ist das ein Ergebnis (`registerPlugins`, erweiterungen/25), für
 * den Kern ein Programmierfehler (`checkedPlugins` wirft).
 */
export function pluginProblem(plugin: Plugin): string | undefined {
  if (!CLI_NAME.test(plugin.id)) return `plugin-id:${plugin.id}`
  const names = [
    ...Object.keys(plugin.menuCommands),
    ...Object.keys(plugin.uiCommands ?? {}),
    ...Object.keys(plugin.ribbonAreas ?? {}),
    ...Object.keys(plugin.paneKinds ?? {})
  ]
  const badName = names.find((id) => !CLI_NAME.test(id))
  if (badName !== undefined) return `plugin-command-id:${plugin.id}:${badName}`
  const capability = capabilityProblem(plugin)
  if (capability !== undefined) return `plugin-capability:${plugin.id}:${capability}`
  if (plugin.origin !== 'user') return undefined
  const channels = Object.values(plugin.contract ?? {}).flatMap((area) =>
    Object.values(area).map(({ channel }) => channel)
  )
  const foreign = channels.find((channel) => !channel.startsWith(`ext.${plugin.id}.`))
  return foreign === undefined ? undefined : `plugin-channel:${plugin.id}:${foreign}`
}

/**
 * Eine Fähigkeit, die die Erweiterung nicht anbieten darf (erweiterungen/26): ein Name außerhalb des Katalogs, und für
 * Nutzer eine, die nur der Kern anbietet (`OFFERED_BY`).
 */
const capabilityProblem = (plugin: Plugin): string | undefined =>
  (plugin.capabilities ?? []).find((name) => (plugin.origin === 'user' ? !userMayOffer(name) : !isCapabilityName(name)))

/**
 * Was ein Befehl öffnet, muss es geben (erweiterungen/19): eine Seite aus `pages`. `{ settings: true }` (die eigene
 * Zeile in Einstellungen › Erweiterungen mit ihrem Abschnitt, erweiterungen/29 und 32) gilt immer.
 */
function opensProblem(plugin: Plugin): string | undefined {
  const commands = { ...plugin.menuCommands, ...plugin.uiCommands }
  const wrong = Object.entries(commands).find(
    ([, { opens }]) => opens !== undefined && typeof opens === 'string' && !Object.hasOwn(plugin.pages, opens)
  )
  return wrong && `plugin-opens:${plugin.id}:${wrong[0]}`
}

function checkPlugin(plugin: Plugin): void {
  const problem = pluginProblem(plugin) ?? opensProblem(plugin)
  if (problem !== undefined) throw new Error(problem)
}

/**
 * Der Eintrag der Kern-Erweiterungen in das Register (erweiterungen/23): Sie gehen beim Laden der Liste hier durch
 * und werfen bei einem Befund. Eine Nutzer-Erweiterung fragt `registerPlugins` beim Hinzufügen nach
 * `pluginProblem`, als Ergebnis (erweiterungen/25). Die Ableitungen in `registry.ts` prüfen nicht erneut.
 */
export function checkedPlugins<const L extends readonly Plugin[]>(list: L): L {
  list.forEach(checkPlugin)
  return list
}

/**
 * Die Daten einer Erweiterung samt ihrem Vertrag. Nur Haupt, Preload und `src/shared/contract/index.ts` nehmen sie
 * (über `<id>/contract.ts` und `../contracts.ts`); die Oberfläche liest die Daten ohne Vertrag aus `corePlugins`.
 */
export const withContract = <P extends Plugin, C extends Readonly<Record<string, ContractArea>>>(
  plugin: P,
  contract: C
) => ({ ...plugin, contract })
