/**
 * Beiträge der Erweiterungen zu den Behältern des Rahmens (erweiterungen/05): Stores, die dem Hauptprozess folgen,
 * Quellen der Suche im Ordner, Wörter der Fußzeile, Verweise unter „Dieser Ordner“ und Teile des Abschnitts stdio in
 * den Einstellungen, Listen und Zähler ihrer Ribbon-Bereiche, Hinweise über „Alle Sessions“ und die Agenten der Workflows. Nur der Rahmen kennt
 * die Renderer-Teile (Zone `renderer-plugins`); er füllt diesen Store im Setup der Umgebung (`providePluginSlots`),
 * Rahmen, Composables und Komponenten lesen ihn. Ohne Erweiterung bleibt er leer.
 *
 * Gelesen wird nur, was von Erweiterungen kommt, die laufen (Schalter der Liste, erweiterungen/07, 08): Geht eine
 * aus, sind ihre Beiträge ohne Neustart weg, geht sie an, wieder da.
 */
import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import type { RibbonArea } from '../../../shared/ribbon-areas'
import { usePluginStates } from '../composables/use-plugin-states'
import { corePlugins } from '../../../shared/plugins'
import { paneKindOf } from '../../../shared/plugins/registry'
import { mergeSlots, type PaneKindView, type PluginSlots } from '../frame/plugin-slots'

export const usePluginSlotsStore = defineStore('plugin-slots', () => {
  const { running } = usePluginStates()
  /** Je Erweiterung (`id`) ihre Beiträge, in der Folge der Liste (`slotsByPlugin`). */
  const parts = shallowRef<readonly { readonly id: string; readonly slots: PluginSlots }[]>([])
  const active = computed(() => parts.value.filter(({ id }) => running.value.has(id)))
  const slots = computed(() => mergeSlots(active.value.map((part) => part.slots)))
  return {
    parts,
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
    /** Komponenten, je ein Listeneintrag. */
    folderSettings: computed(() => slots.value.folderSettings),
    /** Komponenten im Abschnitt *Ohne laufende App (stdio)* der Gruppe „MCP-Server“ (mcp-server/09). */
    stdioSettings: computed(() => slots.value.stdioSettings),
    /** Je Ribbon-Bereich einer Erweiterung seine Liste (erweiterungen/18, `SidePanel.vue`). */
    // Der Name ist ein Bereich der Liste (`nameIn`), wie `RIBBON_AREAS` ihn kennt.
    sidebarLists: computed(() => slots.value.sidebarLists as readonly (readonly [area: RibbonArea, list: object])[]),
    /** Je Ribbon-Bereich einer Erweiterung sein Zähler (erweiterungen/18); Ribbon und Titelzeile lesen ihn. */
    counts: computed(() =>
      Object.fromEntries(Object.entries(slots.value.ribbonCounts).map(([area, count]) => [area, count()]))
    ),
    /** Rückfragen der Umgebung (erweiterungen/08, `EnvironmentQuestions.vue`). */
    dialogs: computed(() => slots.value.dialogs),
    /** Hinweise an einem Ticket (erweiterungen/08; die Worktrees). */
    ticketHints: computed(() => slots.value.ticketHints),
    /** Kopf und Teil unter dem Raster in der Ansicht eines Worktrees (erweiterungen/08). */
    worktreeView: computed(() => slots.value.worktreeView),
    /** Hinweise über dem Raster „Alle Sessions“ (erweiterungen/08). */
    sessionOverviewItems: computed(() => slots.value.sessionOverviewItems),
    /** Knöpfe über dem Raster (`OverviewTop.vue`). */
    overviewButtons: computed(() => slots.value.overviewButtons),
    /** Woher die Agenten der Workflows kommen (erweiterungen/08); Workflows lesen `agentProfiles`. */
    agentProfilesOf: computed(() => slots.value.agentProfiles),
    agentProfiles: computed(() => slots.value.agentProfiles?.() ?? []),
    /**
     * Die eigene Ansicht für eine Datei (`paneKinds`, erweiterungen/08), solange ihre Erweiterung läuft; sonst
     * `undefined`, das Feld zeigt sie als Text.
     */
    paneKindView(name: string): PaneKindView | undefined {
      const kind = paneKindOf(corePlugins, name)?.kind
      return slots.value.paneKinds.find(([one]) => one === kind)?.[1]
    }
  }
})
