/**
 * Die Übersicht der Tastenkürzel (hotkeys-anzeigen/02): Bereiche mit Zeilen für
 * ein System und eine Fensterart, aus dem Befehls-Register und dem Katalog der
 * ortsgebundenen Kürzel (`key-catalog.ts`). Rein: kein Vue, kein DOM. Der Dialog
 * (hotkeys-anzeigen/03) zeigt, was `buildKeyOverview` liefert, und filtert mit
 * `filterOverview` (`key-overview-filter.ts`).
 */
import { appMenuCommands, type AppMenuState } from './app-menu-commands'
import { acceleratorOf, keyLabel, type KeySpec } from './command-keys'
import type { Command, Group } from './command-types'
import { epicMenuCommands, featureMenuCommands, sessionMenuCommands, uiCommands } from './commands'
import { gitCommitMenuCommands } from './git-commit-commands'
import type { HostInfo } from './host'
import type { Messages } from './i18n'
import { corePlugins } from './plugins'
import { inMenuOrder, overviewPlacesOf, type OverviewPlacesOf } from './plugins/registry'
import {
  keyCatalog,
  overviewAreas,
  type KeyCatalogEntry,
  type KeyWindows,
  type OverviewAreaId,
  type WindowKind
} from './key-catalog'
import { paneMenuCommands } from './pane-menu-commands'

type PlatformId = HostInfo['id']

interface OverviewContext {
  host: PlatformId
  window: WindowKind
  m: Messages
  /** Die Befehle der Erweiterungen, die gerade nicht laufen (`stoppedCommands`, erweiterungen/07): nicht gezeigt. */
  stopped?: ReadonlySet<string>
  /** Die geltenden Kürzel laufender Nutzer-Erweiterungen (erweiterungen/28), je mit Titel aus ihrem Katalog. */
  added?: readonly AddedKey[]
}

/** Ein Kürzel einer Nutzer-Erweiterung in der Übersicht: an `before` in seinem Bereich, sonst am Ende. */
export interface AddedKey {
  /** `<id>.<befehl>`. */
  id: string
  area: OverviewAreaId
  before?: string | undefined
  title: string
  /** Die Sprache des Titels (`lang`): Ein Katalog ohne Deutsch fällt auf Englisch zurück. */
  lang: 'de' | 'en'
  keys: KeySpec
}

export interface OverviewRow {
  /** Kennungen aus Register und Katalog; mehrere, wenn gleiche Aktion am gleichen Ort eine Zeile wurde. */
  ids: readonly string[]
  action: string
  /** Der Ort als zweite Angabe, grau hinter der Aktion. */
  where?: string
  /** Beschriftet wie Menü und Tooltip (`keyLabel`): „Cmd+Shift+R“. */
  keys: readonly string[]
  /** Je Taste in `keys` ihr Name zum Suchen („Cmd+Alt+Pfeil runter“); angezeigt wird er nicht. */
  keyNames: readonly string[]
  /** Die Tasten sind eine Reihe (← ↑ → ↓), nicht gleichwertig („oder“). */
  series: boolean
  /** Die Sprache der Aktion, wenn sie nicht die der App sein muss (Titel einer Nutzer-Erweiterung). */
  lang?: 'de' | 'en'
}

export interface OverviewArea {
  id: OverviewAreaId
  title: string
  rows: readonly OverviewRow[]
}

/** Wo ein Befehl des Registers in der Übersicht steht. */
interface Place {
  area: OverviewAreaId
  where?(m: Messages): string
}

/** Außerhalb des App-Menüs sagt das Register nicht, ob ein Befehl auf der Startseite gilt. */
interface WindowPlace extends Place {
  windows?: KeyWindows
}

/**
 * Ein Befehl mit Taste, der bewusst fehlt, und warum: Dieselbe Taste steht schon über
 * einen anderen Befehl da (`shown-by-other-command`) oder über eine Zeile des Katalogs
 * (`in-catalog`). Der Kommentar am Eintrag nennt die Zeile.
 */
interface Omitted {
  omit: 'shown-by-other-command' | 'in-catalog'
}

type KeyedId<G> = { [id in keyof G]: G[id] extends { readonly keys: KeySpec } ? id : never }[keyof G] & string

type CommandPlaces = { readonly [id in KeyedId<typeof appMenuCommands>]: WindowPlace | Omitted } & {
  readonly [
    id in KeyedId<typeof uiCommands> | KeyedId<typeof gitCommitMenuCommands> | KeyedId<typeof featureMenuCommands>
  ]: WindowPlace | Omitted
} & {
  readonly [
    id in KeyedId<typeof paneMenuCommands> | KeyedId<typeof sessionMenuCommands> | KeyedId<typeof epicMenuCommands>
  ]: Omitted
}

const where =
  (key: keyof Messages['keyOverview']['where']) =>
  (m: Messages): string =>
    m.keyOverview.where[key]

/** Jeder Befehl des Kerns mit Taste, in der Folge der Übersicht; die Befehle der Kern-Erweiterungen kommen dazu. */
const corePlaces: Omit<CommandPlaces, keyof OverviewPlacesOf<typeof corePlugins>> = {
  'new-session': { area: 'general' },
  'new-session-dialog': { area: 'general' },
  'new-terminal': { area: 'general' },
  'open-folder': { area: 'general' },
  save: { area: 'general' },
  'provider-first': { area: 'general' },
  'provider-second': { area: 'general' },
  'provider-third': { area: 'general' },
  'git-commit': { area: 'general', where: where('commitMessage') },
  'recent-forget': { area: 'general', where: where('recentFolders'), windows: 'start' },
  // `?` vor dem Kürzel des Menüs: Beide sind eine Zeile, `?` zuerst.
  'key-overview-question-mark': { area: 'general', windows: 'both' },
  'key-overview': { area: 'general' },
  'app-search': { area: 'search', windows: 'both' },
  'file-search': { area: 'search' },
  'sessions-search': { area: 'search' },
  'document-find': { area: 'search', where: where('markdown') },
  'native-find': { area: 'search', where: where('nativeSession') },
  'go-backToGrid': { area: 'go' },
  'go-features': { area: 'go' },
  'go-explorer': { area: 'go' },
  'go-sessions': { area: 'go' },
  'go-nextNeedsYou': { area: 'go' },
  // Die Seite Einstellungen mit dem Fokus im Filter (app-rahmen/84).
  'go-settings': { area: 'go' },
  'git-bar-toggle': { area: 'go' },
  'history-back': { area: 'go' },
  'history-forward': { area: 'go' },
  // Die Tabs (app-rahmen/98); Strg+Bild ab/auf und Mod+1 bis 8 stehen im Katalog.
  'go-nextTab': { area: 'go' },
  'go-previousTab': { area: 'go' },
  'go-lastTab': { area: 'go' },
  'go-newTab': { area: 'go' },
  // Immer wählbar, damit die Startseite mit Mod+W ihr Fenster schließt; dort steht die Zeile „Fenster schließen“.
  'go-closeTab': { area: 'go', windows: 'environment' },
  'go-moveTabLeft': { area: 'go' },
  'go-moveTabRight': { area: 'go' },
  'go-splitRight': { area: 'panes' },
  'go-splitDown': { area: 'panes' },
  'go-maximize': { area: 'panes' },
  'go-closePane': { area: 'panes' },
  'go-paneLeft': { area: 'panes' },
  'go-paneRight': { area: 'panes' },
  'go-paneUp': { area: 'panes' },
  'go-paneDown': { area: 'panes' },
  'workspace-switcher': { area: 'panes' },
  'board-new-ticket': { area: 'board' },
  'board-filter': { area: 'board' },
  'board-search': { area: 'board' },
  'features-search': { area: 'board', where: where('featureBacklog') },
  'ticket-move-back': { area: 'board', where: where('focusedTicket') },
  'ticket-move-forward': { area: 'board', where: where('focusedTicket') },
  'feature-move-up': { area: 'board', where: where('featureBacklog') },
  'feature-move-down': { area: 'board', where: where('featureBacklog') },
  'zoom-in': { area: 'view' },
  'zoom-out': { area: 'view' },
  'zoom-reset': { area: 'view' },
  'document-focus': { area: 'view', where: where('markdown') },
  'document-edit': { area: 'view', where: where('markdown') },
  'document-selection': { area: 'view', where: where('markdown') },
  'document-selection-close': { area: 'view', where: where('selection') },
  // Das ⋯-Menü des Feldes zeigt die Tasten der Befehle unter „Gehe zu“ nur an: go-splitRight, go-splitDown, go-maximize.
  'pane-split-right': { omit: 'shown-by-other-command' },
  'pane-split-down': { omit: 'shown-by-other-command' },
  'pane-maximize': { omit: 'shown-by-other-command' },
  // Enter im Menü einer Session ist die Taste des Baums: Zeile tree-open im Katalog.
  'session-open': { omit: 'in-catalog' },
  // An der Epic-Karte dieselben Tasten wie an der Feature-Zeile: feature-move-up, feature-move-down.
  'epic-move-up': { omit: 'shown-by-other-command' },
  'epic-move-down': { omit: 'shown-by-other-command' }
}

/**
 * Jeder Befehl des Registers mit Taste, in der Folge der Übersicht: ein Befehl einer Kern-Erweiterung an seinem
 * Platz `overview.before` (erweiterungen/03). Die Typprüfung verlangt jeden Befehl mit Taste aus diesen Gruppen;
 * eine neue Gruppe findet der Test (`tests/unit/shared/key-overview.test.ts`, „Vollständigkeit des Registers“).
 */
export const commandPlaces: CommandPlaces = inMenuOrder(corePlaces, overviewPlacesOf(corePlugins))

/**
 * Gilt ein Befehl des App-Menüs auf diesem System und in dieser Fensterart?
 * `visible` false: nein. `enabled` zählt nur für die Fensterart (`inEnvironment`):
 * Ohne Claude Code oder während einer Aufzeichnung gesperrte Befehle bleiben, die
 * Übersicht ist ein Nachschlagewerk (Spec „Grenzen“).
 */
export function commandApplies(command: Command<AppMenuState>, host: PlatformId, window: WindowKind): boolean {
  const inEnvironment = window === 'environment'
  const states = [true, false].map((recording) => ({ host, inEnvironment, claudeReady: true, recording }))
  return (
    states.some((state) => command.visible?.(state) ?? true) && states.some((state) => command.enabled?.(state) ?? true)
  )
}

const inWindow = (windows: KeyWindows | undefined, window: WindowKind): boolean =>
  (windows ?? 'environment') === 'both' || (windows ?? 'environment') === window

/** Die Tasten-Beschriftung der Übersicht: `keyLabel`, dazu die Namen je Sprache (Pos1, Leertaste). */
export function overviewKeyLabel(keys: KeySpec, host: PlatformId, m: Messages): string {
  const names: Record<string, string> = m.keyOverview.keys
  return keyLabel(acceleratorOf(keys, host))
    .split('+')
    .map((part) => names[part] ?? part)
    .join('+')
}

/**
 * Der Name der Tasten zum Suchen: wie die Beschriftung, aber Pfeile und Pos1/Ende
 * mit Namen je Sprache (`keyOverview.keyNames`): „Cmd+Alt+Pfeil runter“.
 */
function overviewKeyName(keys: KeySpec, host: PlatformId, m: Messages): string {
  const spoken: Record<string, string> = m.keyOverview.keyNames
  const names: Record<string, string> = m.keyOverview.keys
  return acceleratorOf(keys, host)
    .split('+')
    .map((part) => spoken[part] ?? names[keyLabel(part)] ?? keyLabel(part))
    .join('+')
}

/** Eine Zeile, bevor gleiche Aktionen zusammenkommen. */
interface Source {
  id: string
  area: OverviewAreaId
  title(m: Messages): string
  where?(m: Messages): string
  keys: readonly KeySpec[]
  series: boolean
}

/**
 * Die Befehle mit Taste, wie die Übersicht sie liest: Ihr Titel braucht nur die Texte.
 * Liest ein künftiger Titel Zustand (zweiter Parameter), scheitert hier die Typprüfung.
 */
const registry: Record<string, { title(m: Messages): string; keys?: KeySpec }> = {
  ...appMenuCommands,
  ...uiCommands,
  ...gitCommitMenuCommands,
  ...featureMenuCommands
}
const appCommands: Group<string, AppMenuState> = appMenuCommands

/** Ein Befehl des Menüs gilt, wo er wählbar ist; `windows` grenzt ihn weiter ein (Mod+W, `go-closeTab`). */
function placeApplies(
  app: Command<AppMenuState> | undefined,
  place: WindowPlace,
  host: PlatformId,
  window: WindowKind
): boolean {
  if (!app) return inWindow(place.windows, window)
  return commandApplies(app, host, window) && (place.windows === undefined || inWindow(place.windows, window))
}

function commandSources({ host, window, stopped }: OverviewContext): Source[] {
  return Object.entries(commandPlaces as Record<string, WindowPlace | Omitted>).flatMap(([id, place]) => {
    const command = registry[id]
    if ('omit' in place || !command?.keys || stopped?.has(id)) return []
    const app = Object.hasOwn(appCommands, id) ? appCommands[id] : undefined
    if (!placeApplies(app, place, host, window)) return []
    const source: Source = {
      id,
      area: place.area,
      title: (m) => command.title(m),
      keys: [command.keys],
      series: false
    }
    return [place.where ? { ...source, where: place.where } : source]
  })
}

function catalogSources({ host, window }: OverviewContext): Source[] {
  return Object.entries(keyCatalog as Record<string, KeyCatalogEntry>).flatMap(([id, entry]) => {
    if (entry.hosts && !entry.hosts.includes(host)) return []
    if (!inWindow(entry.windows, window)) return []
    return [{ ...entry, id, series: !!entry.series }]
  })
}

/** Setzt die Zeile eines Kürzels einer Nutzer-Erweiterung vor die Zeile von `before`, sonst ans Ende. */
function withAdded(rows: readonly OverviewRow[], added: AddedKey, { host, m }: OverviewContext): OverviewRow[] {
  const row: OverviewRow = {
    ids: [added.id],
    action: added.title,
    keys: [overviewKeyLabel(added.keys, host, m)],
    keyNames: [overviewKeyName(added.keys, host, m)],
    series: false,
    lang: added.lang
  }
  const at = added.before === undefined ? -1 : rows.findIndex(({ ids }) => ids.includes(added.before!))
  return at < 0 ? [...rows, row] : [...rows.slice(0, at), row, ...rows.slice(at)]
}

/**
 * Die Bereiche der Übersicht in der Folge der Spec, ohne leere. Erst die Befehle
 * des Registers, dann der Katalog; gleiche Aktion am gleichen Ort wird eine Zeile
 * mit allen Tasten (Tickets suchen: `/` oder Cmd+F).
 */
export function buildKeyOverview(context: OverviewContext): OverviewArea[] {
  const { host, m } = context
  const rows = new Map<OverviewAreaId, OverviewRow[]>()
  const byAction = new Map<string, { ids: string[]; keys: string[]; keyNames: string[] }>()
  for (const source of [...commandSources(context), ...catalogSources(context)]) {
    const action = source.title(m)
    const place = source.where?.(m)
    const keys = source.keys.map((spec) => overviewKeyLabel(spec, host, m))
    const keyNames = source.keys.map((spec) => overviewKeyName(spec, host, m))
    const merged = byAction.get(`${source.area}\n${action}\n${place ?? ''}`)
    if (merged) {
      merged.ids.push(source.id)
      keys.forEach((key, index) => {
        if (merged.keys.includes(key)) return
        merged.keys.push(key)
        merged.keyNames.push(keyNames[index]!)
      })
      continue
    }
    const row = {
      ids: [source.id],
      action,
      keys,
      keyNames,
      series: source.series,
      ...(place !== undefined && { where: place })
    }
    byAction.set(`${source.area}\n${action}\n${place ?? ''}`, row)
    rows.set(source.area, [...(rows.get(source.area) ?? []), row])
  }
  for (const added of context.added ?? []) rows.set(added.area, withAdded(rows.get(added.area) ?? [], added, context))
  return overviewAreas.flatMap((id) => {
    const areaRows = rows.get(id)
    return areaRows ? [{ id, title: m.keyOverview.areas[id], rows: areaRows }] : []
  })
}
