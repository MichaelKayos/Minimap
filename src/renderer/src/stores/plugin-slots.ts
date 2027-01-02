/**
 * Beiträge der Erweiterungen zu den Behältern des Rahmens (erweiterungen/05): Stores, die dem Hauptprozess folgen,
 * Quellen der Suche im Ordner, Wörter der Fußzeile, Verweise unter „Dieser Ordner“ und Teile des Abschnitts stdio in
 * den Einstellungen, Listen und Zähler ihrer Ribbon-Bereiche und Hinweise über „Alle Sessions“. Nur der Rahmen kennt
 * die Renderer-Teile (Zone `renderer-plugins`); er füllt diesen Store im Setup der Umgebung (`providePluginSlots`),
 * Rahmen, Composables und Komponenten lesen ihn. Ohne Erweiterung bleibt er leer.
 *
 * Gelesen wird nur, was von Erweiterungen kommt, die laufen (Schalter der Liste, erweiterungen/07, 08): Geht eine
 * aus, sind ihre Beiträge ohne Neustart weg, geht sie an, wieder da. Teile von Nutzer-Erweiterungen kommen in
 * derselben Form (`userParts`, erweiterungen/25) und folgen demselben Schalter, über das Register des Fensters
 * (Store `plugin-register`); gefüllt nur über die Naht `userSlotOf` (`../extensions/user-slots.ts`, erweiterungen/26).
 * Eine Nutzer-Erweiterung, die das Register nicht eintrug (`name-conflict`), trägt nichts bei, auch wenn eine
 * Kern-Erweiterung derselben `id` läuft. Je Teil stehen auch seine Fähigkeiten hier; welche gilt, wählt der Store
 * `capabilities`.
 */
import { defineStore } from 'pinia'
import { computed, defineAsyncComponent, shallowRef, type AsyncComponentLoader, type Component } from 'vue'
import type { RibbonArea } from '../../../shared/ribbon-areas'
import { usePluginStates } from '../composables/use-plugin-states'
import { paneKindOf } from '../../../shared/plugins/registry'
import {
  mergeSlots,
  type PageAside,
  type PaneKindView,
  type PaneLoader,
  type PluginPaneKind,
  type PluginPart
} from '../frame/plugin-slots'
import { usePluginRegisterStore } from './plugin-register'

/** Eine Liste, die erst beim Zeigen lädt: `{ load }` wie eine Seite (`PageLoader`). */
const isLoader = (list: object): list is { load: () => Promise<{ default: object }> } =>
  'load' in list && typeof list.load === 'function'

export const usePluginSlotsStore = defineStore('plugin-slots', () => {
  const { running } = usePluginStates()
  const register = usePluginRegisterStore()
  /** Je Kern-Erweiterung (`id`) ihre Beiträge, in der Folge der Liste (`slotsByPlugin`). */
  const parts = shallowRef<readonly PluginPart[]>([])
  /** Je Nutzer-Erweiterung ihre Beiträge, in derselben Form. */
  const userParts = shallowRef<readonly PluginPart[]>([])
  /** Die Teile der Nutzer-Erweiterungen, die das Register eintrug. */
  const registered = computed(() => userParts.value.filter(({ id }) => !register.failed.has(id)))
  const active = computed(() => [...parts.value, ...registered.value].filter(({ id }) => running.value.has(id)))
  const slots = computed(() => mergeSlots(active.value.map((part) => part.slots)))
  /** Je Lader eine Komponente, einmal gebaut: So bleibt ein offenes Feld stehen, wenn sich die Liste ändert. */
  const loaded = new WeakMap<PaneLoader, Component>()
  function paneOf(load: PaneLoader): Component {
    const known = loaded.get(load)
    if (known) return known
    // Ein Lader liefert das Modul einer `.vue`-Datei (`plugins/<id>/index.ts`).
    // Diese Felder haben keinen Ladeplatzhalter. Auch beim Nachladen eines
    // optionalen Beitrags braucht die Vorschau deshalb keinen Zeitgeber.
    const component = defineAsyncComponent({ loader: load as AsyncComponentLoader<Component>, delay: 0 })
    loaded.set(load, component)
    return component
  }
  /** Je rechter Seitenleiste einer Seite eine Komponente, einmal gebaut (erweiterungen/30). */
  const asides = new WeakMap<PageAside, Component>()
  function asideOf(aside: PageAside): Component {
    const known = asides.get(aside)
    if (known) return known
    const component =
      'component' in aside
        ? (aside.component as Component)
        : defineAsyncComponent(async () => (await aside.load()).default as Component)
    asides.set(aside, component)
    return component
  }
  /** Je Liste eines Ribbon-Bereichs mit `load` eine Komponente, einmal gebaut (erweiterungen/36). */
  const lists = new WeakMap<object, Component>()
  function listOf(list: object): Component {
    if (!isLoader(list)) return list as Component
    const known = lists.get(list)
    if (known) return known
    // Der Verweis (`ref`) geht an die geladene Komponente weiter: `focusList()` und das „+“ bleiben erreichbar.
    const component = defineAsyncComponent(async () => (await list.load()).default as Component)
    lists.set(list, component)
    return component
  }
  return {
    parts,
    userParts,
    /**
     * Die rechte Seitenleiste zur Seite `page` einer laufenden Erweiterung (erweiterungen/30); sonst `undefined`,
     * der Rahmen zeigt seine Vorgabe.
     */
    pageAside(page: string | undefined): Component | undefined {
      const found = page === undefined ? undefined : slots.value.pageAsides.find(([one]) => one === page)?.[1]
      return found && asideOf(found)
    },
    /** Kern- und eingetragene Nutzer-Teile, ob sie laufen oder nicht (für die Fähigkeiten). */
    known: computed(() => [...parts.value, ...registered.value]),
    /** Je laufender Erweiterung die Fabrik ihrer Stores; `useEnvironmentFollowers` lässt sie folgen. */
    followers: computed(() =>
      active.value.flatMap(({ id, slots: one }) =>
        one.followers.length ? [[id, () => one.followers.flatMap((make) => make())] as const] : []
      )
    ),
    /** Je Erweiterung die Fabrik ihrer Quellen; die Suche ruft sie in ihrem Setup. */
    searchSources: computed(() => slots.value.searchSources),
    /** Komponenten in der Fußzeile. */
    statusItems: computed(() => slots.value.statusItems),
    /** Komponenten im Abschnitt *Ohne laufende App (stdio)* der Gruppe „MCP-Server“ (mcp-server/09). */
    stdioSettings: computed(() => slots.value.stdioSettings),
    /** Je Ribbon-Bereich einer Erweiterung seine Liste (erweiterungen/18, `SidePanel.vue`). */
    // Der Name ist ein Bereich der Liste (`nameIn`), wie `RIBBON_AREAS` ihn kennt.
    sidebarLists: computed(() =>
      slots.value.sidebarLists.map(([area, list]) => [area as RibbonArea, listOf(list)] as const)
    ),
    /** Je Ribbon-Bereich einer Erweiterung sein Zähler (erweiterungen/18); Ribbon und Titelzeile lesen ihn. */
    counts: computed(() =>
      Object.fromEntries(Object.entries(slots.value.ribbonCounts).map(([area, count]) => [area, count()]))
    ),
    /** Rückfragen der Umgebung (erweiterungen/08, `EnvironmentQuestions.vue`). */
    dialogs: computed(() => slots.value.dialogs),
    /** Hinweise an einem Ticket (erweiterungen/08; die Worktrees). */
    ticketHints: computed(() => slots.value.ticketHints),
    featureHints: computed(() => slots.value.featureHints),
    /** Interaktionen im nativen Chat und ihr Eintrag im Plus-Menü (native-agent-sessions/47). */
    nativeChat: computed(() => slots.value.nativeChat),
    /** Eintrag im Sessionkopf und Verweise in die App aus dem Terminal (agent-driven-interactions/34). */
    terminalSession: computed(() => slots.value.terminalSession),
    /** „Zur Entscheidung stellen“ an einem Prototyp des Studios (agent-driven-interactions/20). */
    studioOffer: computed(() => slots.value.studioOffer),
    /** Die offene Leiste der rechten Seitenleiste (architecture/130; Git); keine offen: `undefined`. */
    openRightBar: computed(() => slots.value.rightBars.find((bar) => bar.open())),
    studioFrame: computed(() => slots.value.studioFrame),
    studioProposals: computed(() => slots.value.studioProposals),
    /** Was ein Feld aus einer Erweiterung zeigt (architecture/134). */
    panes: computed(
      () =>
        Object.fromEntries(
          Object.entries(slots.value.panes).map(([kind, load]) => [kind, load && paneOf(load)])
        ) as Readonly<Partial<Record<PluginPaneKind, Component>>>
    ),
    /** Je Erweiterung (`id`) ihr eigener Abschnitt in den Einstellungen (erweiterungen/29, `ExtensionRow.vue`). */
    settingsSections: computed(() => slots.value.settingsSections),
    /** Je Erweiterung (`id`) der Abschnitt ihrer eigenen Gruppe in den Einstellungen (`SettingsSection.vue`). */
    settingsGroups: computed(() =>
      Object.fromEntries(Object.entries(slots.value.settingsGroups).map(([id, load]) => [id, paneOf(load)]))
    ),
    /** Hinweise über dem Raster „Alle Sessions“ (erweiterungen/08). */
    sessionOverviewItems: computed(() => slots.value.sessionOverviewItems),
    /** Lader der Vorlagen für Autopiloten (workflows/77, `useAutopilotTemplates`). */
    autopilotTemplates: computed(() => slots.value.autopilotTemplates ?? []),
    /** Der Stapel unter den Zeilen der Autopiloten (workflows/90). */
    autopilotStack: computed(() => slots.value.autopilotStack && paneOf(slots.value.autopilotStack)),
    /** Knöpfe über dem Raster (`OverviewTop.vue`). */
    overviewButtons: computed(() => slots.value.overviewButtons),
    openQuestion: computed(() => slots.value.openQuestion),
    /** „Im Editor öffnen“ auf der leeren Fläche des Whiteboards (die Canvas). */
    boardEditor: computed(() => slots.value.boardEditor),
    /**
     * Die eigene Ansicht für eine Datei (`paneKinds`, erweiterungen/08), solange ihre Erweiterung läuft; sonst
     * `undefined`, das Feld zeigt sie als Text. Belegen zwei dieselbe Endung, gilt die frühere unter den laufenden
     * (erweiterungen/24).
     */
    paneKindView(name: string): PaneKindView | undefined {
      const kind = paneKindOf(
        register.plugins.filter(({ id }) => running.value.has(id)),
        name
      )?.kind
      return slots.value.paneKinds.find(([one]) => one === kind)?.[1]
    }
  }
})
