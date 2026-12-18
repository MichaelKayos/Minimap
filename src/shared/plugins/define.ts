/**
 * Die Einheit einer Erweiterung (erweiterungen/03, Architektur §2, Spike 02): was Haupt und Renderer gleich lesen,
 * ohne Node und Vue. Es sind Daten: Der Host liest daraus Vertrag, Katalog, Einstellungen, Befehle und Seiten,
 * bevor Code der Erweiterung läuft (Q17). Die Ableitungen stehen in `./registry.ts`, die Liste in `./index.ts`.
 *
 * Kein Import mit Node oder Vue: ESLint lädt den Vertrag samt dieser Datei über `runnerImport` (`eslint.config.js`).
 */
import type * as v from 'valibot'
import type { AppMenuState, AppSubmenu } from '../app-menu-commands'
import type { KeySpec } from '../command-keys'
import type { Entry } from '../contract/define'
import type { OverviewAreaId } from '../key-catalog'
import type { RibbonIcon, SearchIcon } from '../search-icon'

/** Ein Bereich des Vertrags: Name des Eintrags → Eintrag. */
type ContractArea = Readonly<Record<string, Entry>>

/** Ein Teil des Katalogs: Text, Funktion oder tiefer. */
export type CatalogPart = Readonly<Record<string, unknown>>

/** Woher eine Erweiterung kommt. Nur Nutzer-Erweiterungen bekommen Namensräume (`nameIn`). */
export type PluginOrigin = 'core' | 'user'

/** Ein Befehl des App-Menüs; sein Titel liest nur den Katalog der eigenen Erweiterung (kein Typ-Zyklus, TS2456). */
interface PluginMenuCommand<M> {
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
}

/**
 * Ein Befehl der Oberfläche (erweiterungen/05): Knopf oder Kürzel in einer Ansicht, im Register `uiCommands`
 * (`src/shared/commands.ts`). Wie beim App-Menü liest der Titel nur den eigenen Katalog.
 */
interface PluginUiCommand<M> {
  title(m: M): string
  keys?: KeySpec
  /** Wo die Taste gilt (`Command.scope`); zwei Befehle im selben Bereich teilen keine Taste. */
  scope?: string
  /** Wo der Befehl in der Übersicht der Kürzel steht; Pflicht mit `keys`. `where` liest den eigenen Katalog. */
  overview?: { area: OverviewAreaId; before?: string; where?(m: M): string }
}

/** Eine Hauptseite: ihr Name ist die Ansicht. */
export interface PluginPage {
  /** Strg+F nimmt den Filter der Seite (suche/07). */
  filter?: true
  /** Die Seite erfährt, ob sie verdeckt ist. */
  hidden?: true
}

/**
 * Ein Ribbon-Bereich (erweiterungen/18): ein Knopf im Ribbon mit Liste in der Seitenleiste, Befehl unter „Gehe zu“
 * (`go-<bereich>`) und gemerkt wie die Bereiche des Kerns (`sidebarTabs`, `ribbonOrder`). Liste und Zähler bringt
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
  /** „Gehe zu“ bringt den Fokus in seine Liste in der Seitenleiste. */
  focus?: true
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
  Cmd extends Readonly<Record<string, PluginMenuCommand<M>>>,
  P extends Readonly<Record<string, PluginPage>>,
  U extends readonly string[] = readonly string[],
  UI extends Readonly<Record<string, PluginUiCommand<M>>> = Readonly<Record<string, PluginUiCommand<M>>>,
  R extends Readonly<Record<string, PluginRibbonArea<M, keyof P & string>>> = Readonly<
    Record<string, PluginRibbonArea<M, keyof P & string>>
  >
> {
  /** Kleinbuchstaben, Ziffern und `-`: taugt für die CLI (Q24). */
  readonly id: Id
  /** Ihr Name in der Liste der Erweiterungen (erweiterungen/07); liest nur den eigenen Katalog. Ohne: die `id`. */
  title?(m: M): string
  /** Ohne Angabe eine Kern-Erweiterung; sie behält ihre Namen (Kanäle, Befehls-IDs, Schlüssel). */
  readonly origin?: O
  /** Bereiche des Vertrags. Kanäle einer Nutzer-Erweiterung beginnen mit `ext.<id>.` (Q20). */
  readonly contract: C
  /** Beide Sprachen Pflicht (Q19); `en` hat die Form von `de`. */
  readonly messages: { readonly de: M; readonly en: NoInfer<M> }
  /** Schema mit Vorgabe je Schlüssel; gespeichert als Schlüssel, bei Nutzer-Erweiterungen als `<id>.<schlüssel>`. */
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
  /** Ribbon-Bereiche (erweiterungen/18); bei Nutzer-Erweiterungen mit der ID `<id>.<bereich>`. */
  readonly ribbonAreas?: R
  /** Inhaltsarten der Felder (erweiterungen/08): je Art die Endungen ihrer Dateien. */
  readonly paneKinds?: Readonly<Record<string, PluginPaneKind>>
}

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

export function definePlugin<
  const Id extends string,
  C extends Readonly<Record<string, ContractArea>>,
  M extends CatalogPart,
  const S extends Readonly<Record<string, v.GenericSchema>>,
  const Cmd extends Readonly<Record<string, PluginMenuCommand<M>>>,
  const P extends Readonly<Record<string, PluginPage>>,
  const UI extends Readonly<Record<string, PluginUiCommand<M>>>,
  const R extends Readonly<Record<string, PluginRibbonArea<M, keyof P & string>>>,
  const O extends PluginOrigin = 'core',
  const U extends readonly string[] = readonly []
>(spec: PluginSpec<Id, O, C, M, S, Cmd, P, U, UI, R>): PluginSpec<Id, O, C, M, S, Cmd, P, U, Given<UI>, Given<R>> {
  return spec as PluginSpec<Id, O, C, M, S, Cmd, P, U, Given<UI>, Given<R>>
}

/**
 * Ohne `uiCommands` (oder `ribbonAreas`) bleibt der Parameter bei seiner Schranke (ein Index über `string`); dann
 * keine. Eine Vorgabe statt dieser Prüfung nähme den Titeln den Typ ihres Parameters (TS7006).
 */
type Given<UI> = string extends keyof UI ? Record<never, never> : UI

/** Der Name eines Beitrags im Register: Kern-Erweiterungen behalten ihn, Nutzer-Erweiterungen bekommen `<id>.`. */
export type NameIn<P extends Plugin, K extends string> = NonNullable<P['origin']> extends 'user' ? `${P['id']}.${K}` : K

export const nameIn = (plugin: Pick<Plugin, 'id' | 'origin'>, name: string): string =>
  plugin.origin === 'user' ? `${plugin.id}.${name}` : name

/** Wie die ID einer Erweiterung und der Name eines Befehls aussehen dürfen: für die CLI ohne Anführungszeichen. */
export const CLI_NAME = /^[a-z][a-z0-9-]*$/

/**
 * Prüft beim Start, was der Typ nicht sagen kann: IDs für die CLI (Q24) und die Kanäle einer Nutzer-Erweiterung
 * unter `ext.<id>.` (Q20). Eine Kennung statt eines Satzes, wie bei `plugin-duplicate`.
 */
export function checkPlugin(plugin: Plugin): void {
  if (!CLI_NAME.test(plugin.id)) throw new Error(`plugin-id:${plugin.id}`)
  for (const id of [
    ...Object.keys(plugin.menuCommands),
    ...Object.keys(plugin.uiCommands ?? {}),
    ...Object.keys(plugin.ribbonAreas ?? {}),
    ...Object.keys(plugin.paneKinds ?? {})
  ])
    if (!CLI_NAME.test(id)) throw new Error(`plugin-command-id:${plugin.id}:${id}`)
  if (plugin.origin !== 'user') return
  for (const area of Object.values(plugin.contract))
    for (const entry of Object.values(area))
      if (!entry.channel.startsWith(`ext.${plugin.id}.`))
        throw new Error(`plugin-channel:${plugin.id}:${entry.channel}`)
}
