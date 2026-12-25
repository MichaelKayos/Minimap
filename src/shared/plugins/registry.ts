/**
 * Was der Host aus der Liste der Erweiterungen ableitet (erweiterungen/03, Architektur §3): Vertrag, Katalog,
 * Einstellungen, Befehle des App-Menüs, Plätze in der Übersicht der Kürzel, Symbole und Seiten. Nur aus den Daten
 * von `definePlugin`; kein Code einer Erweiterung läuft dafür (Q17).
 *
 * Disjunktheit: Erweiterung gegen Erweiterung prüft `merged` beim Start (`plugin-duplicate:<art>:<name>`), Kern
 * gegen Erweiterung prüft `withPlugins` beim Übersetzen (`Disjoint`). Jede Ableitung über die Vereinigung der
 * Liste ist distributiv: `keyof` einer Vereinigung hieße nur die gemeinsamen Schlüssel.
 *
 * Die Ableitungen setzen eine geprüfte Liste voraus: IDs und Kanäle prüft `checkedPlugins` einmal beim Eintrag in
 * das Register (erweiterungen/23), keine Ableitung prüft sie erneut.
 */
import type { OverviewAreaId } from '../key-catalog'
import type { RibbonIcon, SearchIcon } from '../search-icon'
import { isRecord } from '../util/as-object'
import {
  goCommandOf,
  nameIn,
  type CatalogPart,
  type NameIn,
  type Plugin,
  type PluginCatalog,
  type PluginPage
} from './define'
import { switchedOrder } from './order'

type Intersect<U> = (U extends unknown ? (x: U) => void : never) extends (x: infer I) => void ? I : never
/** Die Schnittmenge als ein Objekt; aus einer leeren Liste ein leeres. */
type Merge<U> = [U] extends [never] ? Record<never, never> : { [K in keyof Intersect<U>]: Intersect<U>[K] }

type ContractOf<L extends readonly Plugin[]> = Merge<NonNullable<L[number]['contract']>>
/** Kataloge von Erweiterungen je `id` (`coreMessages` in `./messages.ts`). */
type Catalogs = Readonly<Record<string, PluginCatalog<CatalogPart>>>
type MessagesOf<T extends Catalogs> = Merge<T[keyof T]['de']>

/** Die Seiten der Liste mit ihrem Namen im Register (`NameIn`), distributiv. */
export type PagesOf<L extends readonly Plugin[]> = L[number] extends infer P
  ? P extends Plugin
    ? NameIn<P, keyof P['pages'] & string>
    : never
  : never

type SettingsOf<L extends readonly Plugin[]> = Merge<
  { [I in keyof L]: { [K in keyof L[I]['settings'] & string as NameIn<L[I], K>]: L[I]['settings'][K] } }[number]
>

/** Die Befehle des App-Menüs aller Erweiterungen; der Titel bekommt den ganzen Katalog. */
type MenuCommandsOf<L extends readonly Plugin[], AllMessages> = Merge<
  {
    [I in keyof L]: {
      [K in keyof L[I]['menuCommands'] & string as NameIn<L[I], K>]: Omit<
        L[I]['menuCommands'][K],
        'title' | 'overview' | 'icon'
      > & { title(m: AllMessages): string }
    }
  }[number]
>

/** Die Befehle der Oberfläche einer Erweiterung, oder keine. */
type UiOf<P extends Plugin> = NonNullable<P['uiCommands']>

/** Die Befehle der Oberfläche aller Erweiterungen (erweiterungen/05); der Titel bekommt den ganzen Katalog. */
type UiCommandsOf<L extends readonly Plugin[], AllMessages> = Merge<
  {
    [I in keyof L]: {
      [K in keyof UiOf<L[I]> & string as NameIn<L[I], K>]: Omit<UiOf<L[I]>[K], 'title' | 'overview'> & {
        title(m: AllMessages): string
      }
    }
  }[number]
>

/** Die Ribbon-Bereiche einer Erweiterung, oder keine. */
type AreasOf<P extends Plugin> = NonNullable<P['ribbonAreas']>

/** Die Ribbon-Bereiche der Liste mit ihrem Namen im Register, distributiv (erweiterungen/18). */
export type RibbonAreasOf<L extends readonly Plugin[]> = L[number] extends infer P
  ? P extends Plugin
    ? NameIn<P, keyof AreasOf<P> & string>
    : never
  : never

/** Ein Ribbon-Bereich einer Erweiterung, wie Ribbon, Seitenleiste und „Gehe zu“ ihn lesen (erweiterungen/18). */
export interface PluginAreaInfo {
  /** Sein Name im Register (`nameIn`): Wert in `sidebarTabs`. */
  id: string
  /** Sein Befehl unter „Gehe zu“ (`goCommandOf`): `go-<id>`, bei Nutzer-Erweiterungen `<id>.go-<bereich>`. */
  command: string
  title(m: CatalogPart): string
  icon: RibbonIcon
  before?: string | undefined
  fallbackBefore?: string
  overview: boolean
  /** Seine Übersichtsseite, eine Seite der Erweiterung, mit ihrem Namen im Register (`nameIn`). */
  page?: string | undefined
  focus: boolean
  /** Das „+“ seiner Kopfzeile mit seinem Namen (erweiterungen/30); ohne keines. */
  add?: { title(m: CatalogPart): string; popup?: 'dialog' } | undefined
  /** Die Lupe seiner Kopfzeile mit ihrem Namen (whiteboards/08); ohne keine. */
  search?: { title(m: CatalogPart): string } | undefined
  /** Die `id` der Erweiterung, zu der er gehört: Läuft sie nicht, zeigt das Ribbon ihn nicht (erweiterungen/08). */
  plugin: string
  /**
   * Nur bei Nutzer-Erweiterungen (erweiterungen/29): ihr Katalog und der Schlüssel des Namens darin. Ihr Name kommt
   * aus dem eigenen Katalog in der Sprache des Fensters, mit der Sprache, in der er steht (Q19).
   */
  user?: { readonly messages: PluginCatalog<CatalogPart>; readonly titleKey: string } | undefined
}

/** Ein Platz in der Übersicht der Kürzel; `where` liest den Katalog. */
interface OverviewPlace {
  area: OverviewAreaId
  before?: string
  where?(m: CatalogPart): string
}

/** Die Befehle mit Platz in der Übersicht der Kürzel; die Übersicht verlangt einen für jeden mit Taste. */
export type OverviewPlacesOf<L extends readonly Plugin[]> = Merge<
  {
    [I in keyof L]: {
      readonly [
        K in keyof L[I]['menuCommands'] & string as L[I]['menuCommands'][K] extends { overview: object }
          ? NameIn<L[I], K>
          : never
      ]: OverviewPlace
    } & {
      readonly [
        K in keyof UiOf<L[I]> & string as UiOf<L[I]>[K] extends { overview: object } ? NameIn<L[I], K> : never
      ]: OverviewPlace
    }
  }[number]
>

/**
 * Scheitert beim Übersetzen, wenn eine Erweiterung einen Namen des Kerns trägt: Ohne diese Prüfung überschriebe
 * der Spread den Eintrag des Kerns still. Die Meldung nennt den Namen (`plugin-collision:<name>`).
 */
type Disjoint<Core, Added> = {
  readonly [K in keyof Added & keyof Core]: `plugin-collision:${K & string}`
}

/** Der Kern und die Beiträge der Erweiterungen in einem Register; ein Name beider scheitert an `Disjoint`. */
export const withPlugins = <Core extends object, Added extends object>(
  core: Core,
  added: Added & Disjoint<Core, Added>
): Core & Added => ({ ...core, ...added })

/** Kennt ein Name schon jemand, scheitert der Start: Disjunktheit der Erweiterungen untereinander zur Laufzeit. */
function merged<T>(parts: readonly Readonly<Record<string, unknown>>[], what: string): T {
  const out: Record<string, unknown> = {}
  for (const part of parts)
    for (const [key, value] of Object.entries(part)) {
      // Eine Kennung statt eines Satzes: Das darf nicht vorkommen, und der Lint `feste-texte` hält Sätze im Katalog.
      if (Object.hasOwn(out, key)) throw new Error(`plugin-duplicate:${what}:${key}`)
      out[key] = value
    }
  return out as T
}

/** Die Beiträge einer Art, mit dem Namen im Register (`nameIn`). */
const named = <V>(list: readonly Plugin[], part: (plugin: Plugin) => readonly (readonly [string, V])[]) =>
  list.map((plugin) => Object.fromEntries(part(plugin).map(([name, value]) => [nameIn(plugin, name), value])))

export const contractOf = <L extends readonly Plugin[]>(list: L): ContractOf<L> =>
  merged(
    list.map((plugin) => plugin.contract ?? {}),
    'contract'
  )

export const messagesOf = <const T extends Catalogs>(catalogs: T, language: 'de' | 'en'): MessagesOf<T> =>
  merged(
    Object.values(catalogs).map((messages) => messages[language]),
    'messages'
  )

export const pagesOf = <L extends readonly Plugin[]>(list: L): PagesOf<L>[] =>
  Object.keys(
    merged(
      named(list, (plugin) => Object.entries(plugin.pages)),
      'page'
    )
  ) as PagesOf<L>[]

/**
 * Wem ein Name im Register gehört (Seite oder Befehl der Oberfläche) und wie er in der Erweiterung heißt: die
 * Umkehrung von `nameIn`, durch Vergleich, nie durch Zerlegen des Namens (erweiterungen/25).
 */
export function ownerOf<P extends Plugin>(
  list: readonly P[],
  part: 'pages' | 'uiCommands',
  name: string
): { readonly plugin: P; readonly own: string } | undefined {
  for (const plugin of list)
    for (const own of Object.keys(plugin[part] ?? {})) if (nameIn(plugin, own) === name) return { plugin, own }
  return undefined
}

/** Die Angaben einer Seite einer Erweiterung, oder `undefined`, wenn keine sie erklärt. */
export function pageOptions(list: readonly Plugin[], kind: string | undefined): PluginPage | undefined {
  const owner = kind === undefined ? undefined : ownerOf(list, 'pages', kind)
  return owner?.plugin.pages[owner.own]
}

/**
 * Der Name einer Seite einer Erweiterung (`title` ihrer Seite, app-rahmen/92) aus dem ganzen Katalog `m`, oder
 * `undefined`, wenn keine sie erklärt oder sie keinen Namen hat.
 */
export function pageTitleOf(list: readonly Plugin[], kind: string, m: CatalogPart): string | undefined {
  return pageOptions(list, kind)?.title?.(m)
}

export const settingsOf = <L extends readonly Plugin[]>(list: L): SettingsOf<L> =>
  merged(
    named(list, (plugin) => Object.entries(plugin.settings)),
    'setting'
  )

export function menuCommandsOf<L extends readonly Plugin[], AllMessages extends CatalogPart>(
  list: L
): MenuCommandsOf<L, AllMessages> {
  return merged(
    named(list, (plugin) =>
      Object.entries(plugin.menuCommands).map(
        ([id, { overview: _overview, icon: _icon, title, ...command }]) =>
          [id, { ...command, title: (m: AllMessages) => title(m) }] as const
      )
    ),
    'command'
  )
}

/**
 * Die Befehle des App-Menüs der Erweiterungen, die nicht laufen: abgeschaltet oder „braucht X“ (erweiterungen/07),
 * dazu ihre Befehle der Oberfläche und „Gehe zu“ ihrer Ribbon-Bereiche (`go-<bereich>`, erweiterungen/08). Menü,
 * Suche und die Übersicht der Kürzel bieten sie nicht an, bis die Erweiterung wieder läuft.
 */
export function stoppedCommands(list: readonly Plugin[], disabled: readonly string[]): ReadonlySet<string> {
  const { states } = switchedOrder(list, disabled)
  return new Set(
    list
      .filter(({ id }) => states.get(id)?.state !== 'ready')
      .flatMap((plugin) => [
        ...Object.keys(plugin.menuCommands).map((id) => nameIn(plugin, id)),
        ...Object.keys(plugin.uiCommands ?? {}).map((id) => nameIn(plugin, id)),
        ...Object.keys(plugin.ribbonAreas ?? {}).map((id) => goCommandOf(plugin, id))
      ])
  )
}

/** Die Befehle der Oberfläche aller Erweiterungen, ohne ihren Platz in der Übersicht (erweiterungen/05). */
export function uiCommandsOf<L extends readonly Plugin[], AllMessages extends CatalogPart>(
  list: L
): UiCommandsOf<L, AllMessages> {
  return merged(
    named(list, (plugin) =>
      Object.entries(plugin.uiCommands ?? {}).map(
        ([id, { overview: _overview, title, ...command }]) =>
          [id, { ...command, title: (m: AllMessages) => title(m) }] as const
      )
    ),
    'ui-command'
  )
}

/** Die Plätze der Befehle in der Übersicht der Kürzel: aus dem App-Menü und der Oberfläche. */
export const overviewPlacesOf = <L extends readonly Plugin[]>(list: L): OverviewPlacesOf<L> =>
  merged(
    named(list, (plugin) =>
      [...Object.entries(plugin.menuCommands), ...Object.entries(plugin.uiCommands ?? {})].flatMap(([id, command]) =>
        command.overview ? [[id, command.overview as OverviewPlace] as const] : []
      )
    ),
    'command'
  )

/** Die Ribbon-Bereiche aller Erweiterungen in der Folge der Liste; ein Name zweier scheitert beim Start. */
export function ribbonAreasOf(list: readonly Plugin[]): PluginAreaInfo[] {
  const areas = merged<Record<string, PluginAreaInfo>>(
    named(list, (plugin) =>
      Object.entries(plugin.ribbonAreas ?? {}).map(([id, area]) => [id, areaInfo(plugin, id, area)])
    ),
    'ribbon-area'
  )
  return Object.values(areas)
}

/** Ein Bereich mit seinen Namen im Register: Bereich, Seite und Befehl (erweiterungen/29). */
function areaInfo(plugin: Plugin, id: string, area: NonNullable<Plugin['ribbonAreas']>[string]): PluginAreaInfo {
  const { titleKey } = area
  return {
    plugin: plugin.id,
    id: nameIn(plugin, id),
    command: goCommandOf(plugin, id),
    title: (m) => area.title(m),
    icon: area.icon,
    before: area.before,
    ...(area.fallbackBefore && { fallbackBefore: area.fallbackBefore }),
    overview: area.overview,
    page: area.page === undefined ? undefined : nameIn(plugin, area.page),
    focus: area.focus === true,
    ...(area.add && { add: area.add }),
    ...(area.search && { search: area.search }),
    ...(plugin.origin === 'user' &&
      plugin.messages &&
      titleKey !== undefined && { user: { messages: plugin.messages, titleKey } })
  }
}

/** Die Inhaltsart eines Felds für eine Datei: welche Erweiterung sie mit welcher Ansicht zeigt (erweiterungen/08). */
interface PaneKindRef {
  readonly plugin: string
  readonly kind: string
}

/**
 * Welche Erweiterung der Liste eine Datei in ihrer eigenen Ansicht zeigt (`paneKinds`, an der Endung, ohne
 * Groß- und Kleinschreibung); keine: `undefined`, das Feld zeigt sie als Text. Die erste gewinnt; wer fragt, welche
 * Ansicht gilt, gibt die laufenden in der Folge des Registers (erweiterungen/24: die frühere unter den laufenden).
 */
export function paneKindOf(list: readonly Plugin[], name: string): PaneKindRef | undefined {
  const lower = name.toLowerCase()
  for (const plugin of list)
    for (const [kind, { files }] of Object.entries(plugin.paneKinds ?? {}))
      if (files.some((ending) => lower.endsWith(ending))) return { plugin: plugin.id, kind: nameIn(plugin, kind) }
  return undefined
}

/** Alle Endungen der Inhaltsarten der Liste (erweiterungen/24: die des Kerns sind für Nutzer reserviert). */
export const paneKindFiles = (list: readonly Plugin[]): string[] =>
  list.flatMap((plugin) => Object.values(plugin.paneKinds ?? {}).flatMap(({ files }) => files))

/**
 * Je Erweiterung die Endungen ihrer Inhaltsarten, die eine frühere der Liste schon belegt (erweiterungen/24); nur
 * Erweiterungen mit einem Konflikt stehen darin. Die Liste in der Folge des Registers, nur die laufenden.
 */
export function paneKindConflicts(list: readonly Plugin[]): ReadonlyMap<string, readonly string[]> {
  const taken = new Set<string>()
  const conflicts = new Map<string, readonly string[]>()
  for (const plugin of list) {
    const own = [...new Set(paneKindFiles([plugin]))]
    const clashing = own.filter((ending) => taken.has(ending))
    if (clashing.length) conflicts.set(plugin.id, clashing)
    for (const ending of own) taken.add(ending)
  }
  return conflicts
}

/** Die Symbole der Befehle in der Suche der App, auch von `go-<bereich>` der Ribbon-Bereiche (`searchIcon`). */
export const iconsOf = (list: readonly Plugin[]): Readonly<Record<string, SearchIcon>> =>
  merged(
    list.map((plugin) =>
      Object.fromEntries([
        ...Object.entries(plugin.menuCommands).flatMap(([id, command]) =>
          command.icon ? [[nameIn(plugin, id), command.icon] as const] : []
        ),
        ...Object.entries(plugin.ribbonAreas ?? {}).flatMap(([id, area]) =>
          area.searchIcon ? [[goCommandOf(plugin, id), area.searchIcon] as const] : []
        )
      ])
    ),
    'icon'
  )

const beforeOf = (value: unknown): string | undefined => {
  const before = isRecord(value) ? value['before'] : undefined
  return typeof before === 'string' ? before : undefined
}

/**
 * Kern und Beiträge der Erweiterungen in der Folge des Registers (Menü, Übersicht der Kürzel): ein Beitrag mit
 * `before` vor seinem Eintrag des Kerns, die übrigen am Ende. Eine unbekannte ID lässt den Start scheitern.
 */
export function inMenuOrder<Core extends object, Added extends object>(
  core: Core,
  added: Added & Disjoint<Core, Added>
): Core & Added {
  const extras = Object.entries(added)
  const ordered: Record<string, unknown> = {}
  for (const [id, entry] of Object.entries(core)) {
    for (const [extra, value] of extras) if (beforeOf(value) === id) ordered[extra] = value
    ordered[id] = entry
  }
  for (const [extra, value] of extras) {
    const target = beforeOf(value)
    if (target !== undefined && !Object.hasOwn(core, target))
      throw new Error(`plugin-unknown-before:${extra}:${target}`)
    if (!Object.hasOwn(ordered, extra)) ordered[extra] = value
  }
  return ordered as Core & Added
}
