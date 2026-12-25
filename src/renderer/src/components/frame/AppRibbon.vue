<script setup lang="ts">
/**
 * Das Ribbon (app-rahmen/65, Plan `.scratch/app-rahmen/specs/seitenleiste.md`,
 * Entscheidungen 1, 2, 4, 5, 15 und 16; Clickdummy Variante D, `ribbon()`): die
 * Hauptnavigation links der Seitenleiste. Oben die acht Ribbon-Bereiche, unten
 * „Einstellungen“ und Ein-/Ausklappen. Eingeklappt 44 px mit mittigem Symbol,
 * ausgeklappt Symbol und Beschriftung (`ribbonExpanded`, für alle Ordner). Ein
 * Tabstopp; Pfeil hoch und runter, Pos1 und Ende bewegen den Fokus über alle Knöpfe.
 * Was ein Klick auf einen Bereich tut, führt die Umgebung aus (`use-ribbon-areas.ts`);
 * öffnet der Hauptbereich die Seite eines anderen Bereichs, folgt der gewählte hier.
 * Im schmalen Fenster (app-rahmen/68) steht es immer eingeklappt und ohne Knopf zum
 * Ausklappen neben der Schublade; die gemerkte Einstellung bleibt unberührt.
 * Die Bereiche lassen sich ziehen und über das Kontextmenü (auch Umschalt+F10)
 * verschieben, aus- und einblenden (app-rahmen/77); Einstellungen und Ausklappen nicht.
 */
import { computed, nextTick, onScopeDispose, ref, useTemplateRef, watch } from 'vue'
import type { RibbonArea } from '../../../../shared/ribbon-areas'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useRibbonCounts } from '../../composables/use-ribbon-counts'
import { useRibbonDrag } from '../../composables/use-ribbon-drag'
import { useRibbonLayout } from '../../composables/use-ribbon-layout'
import { useRibbonMenu } from '../../composables/use-ribbon-menu'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { areaOfPage, followedArea } from '../../frame/ribbon'
import { ribbonKeys } from '../../frame/ribbon-keys'
import { dropClass, ribbonGroups } from '../../frame/ribbon-entries'
import { isFullscreen } from '../../frame/workspace-view'
import { useDocumentFocusStore } from '../../stores/document-focus'
import { useDrawerStore } from '../../stores/drawer'
import { usePluginRegisterStore } from '../../stores/plugin-register'
import { useSidebarStore } from '../../stores/sidebar'
import { useViewStore } from '../../stores/view'
import { useViewTabsStore } from '../../stores/view-tabs'
import ContextMenu from '../ui/ContextMenu.vue'
import RibbonButton from './RibbonButton.vue'

const props = defineProps<{
  environmentPath: string
  /** Wählt einen Bereich oder klappt beim gewählten die Seitenleiste ein und aus. */
  choose: (area: RibbonArea) => Promise<void>
}>()

import { useImportStore } from '../../stores/outside-import'
const imports = useImportStore()
const t = useMessages()
const sidebar = useSidebarStore()
const mainView = useViewStore()
const mainViewTabs = useViewTabsStore()
const documentFocus = useDocumentFocusStore()
const drawer = useDrawerStore()
const actions = useSidebarActions()
const register = usePluginRegisterStore()
const { counts, badges } = useRibbonCounts()
const nav = useTemplateRef('nav')
const layout = useRibbonLayout()
const { visible } = layout
const { menu, items, open: openMenu, close: closeMenu } = useRibbonMenu(layout)

const current = computed(() => sidebar.areaOf(props.environmentPath))
/** Im schmalen Fenster immer eingeklappt; gemerkt bleibt, was im breiten gilt. */
const expanded = computed(() => sidebar.ribbonExpanded && !drawer.narrow)

/** Die Id des Knopfs mit dem Fokus; ohne Fokus im Ribbon trägt der gewählte Bereich den Tabstopp. */
const focused = ref<string>()
const buttons = (): HTMLButtonElement[] => [...(nav.value?.querySelectorAll('button') ?? [])]
/** Tasten und Kontextmenü; nach dem Menü kehrt der Fokus zum Bereich oder an seine Stelle zurück. */
const { buttonOf, showMenu, onMenuClose, onKey } = ribbonKeys(
  { buttons, visible: () => visible.value },
  { open: openMenu, close: closeMenu, rendered: () => nextTick() }
)

/** Die beiden Listen des Ribbons (`frame/ribbon-entries.ts`): sichtbare Bereiche oben, Einstellungen und Ein-/Ausklappen unten. */
const groups = computed(() =>
  ribbonGroups(
    t.value.sidebar.ribbon,
    {
      host: api.host,
      current: current.value,
      visible: visible.value,
      alertImports: imports.attention,
      onImports: mainView.page === 'imports',
      onSettings: mainView.page === 'settings',
      expanded: expanded.value,
      narrow: drawer.narrow,
      counts: counts.value,
      badges: badges.value,
      focused: focused.value,
      users: register.userAreas
    },
    {
      pick,
      imports: () => mainView.navigate({ type: 'page', kind: 'imports' }),
      settings: () => actions.settings(),
      setExpanded: (open) => sidebar.setRibbonExpanded(open)
    }
  )
)

const { dropSlot, ...drag } = useRibbonDrag(layout, () => buttons().slice(0, visible.value.length))

// Schließt die über das Ribbon geöffnete Schublade, kehrt der Fokus zum gewählten Bereich zurück.
onScopeDispose(drawer.handleRibbonFocus(() => (buttonOf(current.value) ?? buttons()[0])?.focus()))

function onFocusOut(event: FocusEvent): void {
  if (!nav.value?.contains(event.relatedTarget as Node | null)) focused.value = undefined
}

/** Ein Bereich: Der Fokus bleibt im Ribbon, auch wenn die Seite ihre Überschrift fokussieren will (Clickdummy). */
async function pick(area: RibbonArea): Promise<void> {
  const inRibbon = !!nav.value?.contains(document.activeElement)
  await props.choose(area)
  await nextTick()
  if (inRibbon) buttonOf(area)?.focus()
}

// Öffnet der Hauptbereich die Seite eines anderen Bereichs (Gehe zu, Suche, Zurück), folgt der gewählte.
const shownArea = computed(() =>
  areaOfPage(
    {
      kind: mainView.view.kind,
      page: mainView.page,
      workflowView: mainView.workflowView,
      fullscreen: isFullscreen(mainView),
      tab: mainViewTabs.frontTab?.kind
    },
    register.userAreas
  )
)
watch(shownArea, (shown) => {
  const next = followedArea(current.value, shown, register.userAreas)
  if (next) sidebar.setArea(props.environmentPath, next)
})
</script>

<template>
  <!-- Im Fokusmodus verschwindet es mit der Seitenleiste; eingeklappt bleibt es. -->
  <nav
    v-show="!documentFocus.active"
    id="environment-ribbon"
    ref="nav"
    class="ribbon"
    :class="{ open: expanded }"
    :aria-label="t.sidebar.ribbon.label"
    @keydown="onKey"
    @focusout="onFocusOut"
    @contextmenu.prevent="showMenu($event.target, $event.clientX, $event.clientY)"
    @dragover="drag.over"
    @dragleave="drag.leave"
    @drop="drag.drop"
  >
    <ul v-for="group in groups" :key="group.key" :class="group.key">
      <li
        v-for="(entry, index) in group.entries"
        :key="entry.id"
        :class="dropClass(entry.area, index, dropSlot, visible.length)"
      >
        <RibbonButton
          :id="entry.id"
          :icon="entry.icon"
          :name="entry.name"
          :name-lang="entry.lang"
          :open="expanded"
          :word="entry.word"
          :badge="entry.badge"
          :aria-label="entry.label"
          :title="entry.title"
          :aria-keyshortcuts="entry.keys"
          :aria-current="entry.current"
          :aria-controls="entry.controls"
          :tabindex="entry.tabindex"
          :draggable="!!entry.area"
          @focus="focused = entry.id"
          @dragstart="entry.area && drag.start(entry.area, $event)"
          @dragend="drag.end"
          @click="entry.run()"
        />
      </li>
    </ul>
    <Teleport to="body">
      <ContextMenu
        v-if="menu"
        :items="items"
        :x="menu.x"
        :y="menu.y"
        :label="t.sidebar.ribbon.menu.label"
        @close="onMenuClose"
      />
    </Teleport>
  </nav>
</template>

<style scoped>
/* Eingeklappt 44 px (Entscheidung 5), ausgeklappt mit Beschriftung (Clickdummy: 176 px); beide Werte aus `frame/sidebar-width.ts`. */
.ribbon {
  grid-area: ribbon;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: var(--ribbon-width);
  min-height: 0;
  padding: 8px 5px;
  overflow: hidden;
  background: var(--sidebar);
  border-right: 1px solid var(--line);
}

.ribbon.open {
  width: var(--ribbon-open-width);
}

ul {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  position: relative;
}

/* Der Strich beim Ziehen liegt in der Lücke von 2 px zwischen zwei Knöpfen. */
.drop-before::before,
.drop-after::after {
  position: absolute;
  right: 0;
  left: 0;
  height: 2px;
  background: var(--accent);
  content: '';
}

.drop-before::before {
  top: -2px;
}

.drop-after::after {
  bottom: -2px;
}

.ribbon-end {
  margin-top: auto;
  padding-top: 8px;
}
</style>
