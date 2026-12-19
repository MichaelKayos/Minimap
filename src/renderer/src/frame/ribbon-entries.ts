import { appMenuKeys } from '../../../shared/app-menu-commands'
import { ariaKeys } from '../../../shared/command-keys'
import type { HostInfo } from '../../../shared/host'
import type { Messages } from '../../../shared/i18n'
import { isCoreRibbonArea, pluginRibbonArea, type CoreRibbonArea, type RibbonArea } from '../../../shared/ribbon-areas'
import type { RibbonIcon } from '../../../shared/search-icon'
import { shortcutsFor } from '../menus/shortcuts'
import { areaName } from './ribbon'
import { badgeText, type AreaCount, type AreaCounts } from './ribbon-counts'

/** Je Bereich des Kerns sein Symbol (Clickdummy `PLACE_ICON`); das eines Bereichs einer Erweiterung steht in ihren Daten. */
const ICONS = {
  workspace: 'split',
  features: 'board',
  workflows: 'workflow',
  explorer: 'folder',
  workContexts: 'layers',
  studio: 'studio'
} as const satisfies Record<CoreRibbonArea, RibbonIcon>

const iconOf = (area: RibbonArea): RibbonIcon =>
  isCoreRibbonArea(area) ? ICONS[area] : (pluginRibbonArea(area)?.icon ?? 'panel')

/** Ein Knopf des Ribbons, wie ihn RibbonButton.vue zeigt. */
interface RibbonEntry {
  /** Die Id des Knopfs. */
  id: string
  /** Nur an einem Bereich: Er lässt sich ziehen und hat Aktionen im Kontextmenü. */
  area?: RibbonArea | undefined
  icon: RibbonIcon | 'left' | 'right'
  name: string
  /** Der Name für Vorleser, mit dem Wort des Zählers. */
  label: string
  title: string
  keys?: string | undefined
  current?: 'true' | 'page' | undefined
  word?: AreaCount | undefined
  badge?: string | undefined
  /** Nur am Knopf Ein-/Ausklappen: das Ribbon, das er auf- und zuklappt. Den Zustand nennt sein wechselndes Label. */
  controls?: string | undefined
  run: () => unknown
}

/** Was das Ribbon gerade zeigt. */
export interface RibbonState {
  host: Pick<HostInfo, 'id'>
  current: RibbonArea | undefined
  /** Die sichtbaren Bereiche in ihrer Reihenfolge (app-rahmen/77). */
  visible: readonly RibbonArea[]
  /** Die Einstellungen stehen im Hauptbereich. */
  onSettings: boolean
  expanded: boolean
  /** Im schmalen Fenster fehlt Ein-/Ausklappen. */
  narrow: boolean
  counts: AreaCounts
  badges: Partial<Record<RibbonArea, number>>
  /** Die Id des Knopfs mit dem Fokus; ohne Fokus im Ribbon trägt der gewählte Bereich den Tabstopp. */
  focused: string | undefined
}

/** Was ein Klick auf einen Knopf auslöst. */
interface RibbonActions {
  pick: (area: RibbonArea) => unknown
  settings: () => unknown
  setExpanded: (expanded: boolean) => unknown
}

type RibbonTexts = Messages['sidebar']['ribbon']

/**
 * Je Bereich Name, Symbol, Zähler und, wo es eins gibt, sein Kürzel (Entscheidung 16: nur
 * Dateien, Sessions, Feature Backlog). Das Wort des Zählers steht ausgeklappt unter dem
 * Namen und immer im Namen des Knopfs; eingeklappt trägt das Symbol nur die Zahl
 * (Entscheidung 13, app-rahmen/69).
 */
function areaEntries(texts: RibbonTexts, state: RibbonState, actions: RibbonActions): RibbonEntry[] {
  const shortcut = shortcutsFor(state.host)
  return state.visible.map((id) => {
    const command = `go-${id}` as const
    const name = areaName(texts.areas, id)
    const keys = appMenuKeys(state.host.id, command)
    const count = state.counts[id]
    const badge = state.badges[id]
    return {
      id: `ribbon-${id}`,
      area: id,
      icon: iconOf(id),
      name,
      label: count?.spoken ? texts.areaLabel(name, count.text) : name,
      title: keys ? shortcut.titled(name, command) : name,
      keys: keys ? ariaKeys(keys) : undefined,
      current: state.current === id ? 'true' : undefined,
      word: count,
      badge: badge ? badgeText(badge) : undefined,
      run: () => actions.pick(id)
    }
  })
}

/** Unten: Einstellungen und, außer im schmalen Fenster, Ein-/Ausklappen. */
function endEntries(texts: RibbonTexts, state: RibbonState, actions: RibbonActions): RibbonEntry[] {
  const settings: RibbonEntry = {
    id: 'ribbon-settings',
    icon: 'settings',
    name: texts.settings,
    label: texts.settings,
    title: texts.settings,
    current: state.onSettings ? 'page' : undefined,
    run: () => actions.settings()
  }
  if (state.narrow) return [settings]
  const toggleLabel = state.expanded ? texts.collapse : texts.expand
  const toggle: RibbonEntry = {
    id: 'ribbon-toggle',
    icon: state.expanded ? 'left' : 'right',
    name: toggleLabel,
    label: toggleLabel,
    title: toggleLabel,
    controls: 'environment-ribbon',
    run: () => actions.setExpanded(!state.expanded)
  }
  return [settings, toggle]
}

/**
 * Die beiden Listen des Ribbons: die sichtbaren Bereiche oben, Einstellungen und Ein-/Ausklappen
 * unten. Ein Tabstopp für alle Knöpfe: der mit dem Fokus, sonst der gewählte Bereich und, ist der
 * ausgeblendet (app-rahmen/77), der erste Knopf.
 */
export function ribbonGroups(texts: RibbonTexts, state: RibbonState, actions: RibbonActions) {
  const groups = [
    { key: 'ribbon-areas', entries: areaEntries(texts, state, actions) },
    { key: 'ribbon-end', entries: endEntries(texts, state, actions) }
  ]
  const ids = groups.flatMap(({ entries }) => entries.map(({ id }) => id))
  const tabStop = [state.focused, `ribbon-${state.current}`].find((id) => id && ids.includes(id)) ?? ids[0]
  return groups.map(({ key, entries }) => ({
    key,
    entries: entries.map((entry) => ({ ...entry, tabindex: entry.id === tabStop ? 0 : -1 }))
  }))
}

/**
 * Der Strich an der Lücke, in die der gezogene Bereich käme (app-rahmen/77): vor dem Bereich an
 * `index`, hinter dem letzten auch nach ihm. `slot` die Lücke, ohne Ziehen `undefined`.
 */
export function dropClass(
  area: RibbonArea | undefined,
  index: number,
  slot: number | undefined,
  count: number
): 'drop-before' | 'drop-after' | undefined {
  if (!area || slot === undefined) return undefined
  if (slot === index) return 'drop-before'
  return slot === index + 1 && index === count - 1 ? 'drop-after' : undefined
}
