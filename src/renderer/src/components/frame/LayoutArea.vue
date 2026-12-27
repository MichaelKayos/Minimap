<script setup lang="ts">
/**
 * Die Anordnung der Felder im Hauptbereich (app-rahmen/38, Begriff **Anordnung**
 * in GLOSSARY.md): Teilungen und Felder, beliebig verschachtelt, mit den Teilern
 * dazwischen. Wo jedes Feld liegt, berechnet `arrange` aus dem Baum; die Felder
 * selbst stehen flach im Dokument, nach ihrer ID: So bleibt ein Feld dieselbe
 * Ansicht, wenn sich der Baum um es herum ändert. Reicht der Platz für die
 * Mindestgröße der Felder nicht, wird die Anordnung größer, und der Hauptbereich
 * rollt; ein neues oder aktiv gewordenes Feld wird ins Bild gerollt. Ein
 * vergrößertes Feld (app-rahmen/42) füllt den sichtbaren Ausschnitt; die übrigen
 * bleiben, wo und wie groß sie sind, nur unsichtbar, damit ihre Terminals und
 * Dateien weiterleben. Montiert sind die Anordnung des vorderen Tabs und die des
 * zuletzt benutzten Workspace-Tabs dahinter (app-rahmen/92, Entscheidung 20): Diese
 * bleibt stehen, nur unsichtbar und ohne Tastatur, solange eine Seite oder der lose
 * Tab vorn steht. So behalten Dateien ihre ungespeicherten Änderungen und eine Canvas
 * ihren Stand, und zurück im Workspace baut sich nichts neu auf.
 */
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { ComponentPublicInstance } from 'vue'
import { panes as panesOf } from '../../frame/layout'
import type { Session } from '../../../../shared/session'
import { announce } from '../../composables/use-announcer'
import { useMessages } from '../../composables/use-i18n'
import { usePaneAnnouncer } from '../../composables/use-pane-announcer'
import { arrange, type Box } from '../../sessions/split-view'
import { useDragStore } from '../../stores/drag'
import { useTerminalsStore } from '../../stores/terminals'
import { useShellsStore } from '../../stores/shells'
import { useViewStore } from '../../stores/view'
import { useViewTabsStore } from '../../stores/view-tabs'
import { useViewPanesStore } from '../../stores/view-panes'
import LayoutPane from './LayoutPane.vue'
import SplitDivider from './SplitDivider.vue'

/**
 * Der äußere Rand liegt nicht im Einstieg (Budget, performance/02). Er lädt schon,
 * sobald die Anordnung steht: Sonst griffe beim ersten Ziehen an den Rand noch
 * die Randzone des Feldes darunter.
 */
const loadEdgeDropZones = (): Promise<typeof import('./EdgeDropZones.vue')> => import('./EdgeDropZones.vue')
const EdgeDropZones = defineAsyncComponent(loadEdgeDropZones)

const props = defineProps<{ sessions: Session[] }>()
const emit = defineEmits<{ back: []; stage: [pane: string, stage: HTMLElement | undefined] }>()

const mainView = useViewStore()
const mainViewTabs = useViewTabsStore()
const mainViewPanes = useViewPanesStore()
const drag = useDragStore()
const terminals = useTerminalsStore()
const shells = useShellsStore()
const t = useMessages()
/** Der Ausschnitt des vorderen Tabs; steht eine Seite vorn, der des Workspace dahinter (gleich groß). */
const scroller = shallowRef<HTMLElement>()
const viewport = ref({ width: 0, height: 0 })
const scroll = ref({ x: 0, y: 0 })

function trackScroll(): void {
  if (scroller.value) scroll.value = { x: scroller.value.scrollLeft, y: scroller.value.scrollTop }
}

/** Wo jedes Feld je montiertem Tab liegt. */
const arranged = computed(
  () => new Map(mainViewTabs.mountedTabs.map((tab) => [tab.id, arrange(tab.layout.root, viewport.value)] as const))
)
/** Eine Seite steht vorn; der Workspace-Tab wartet dahinter. */
const away = computed(() => !mainView.layout)

/** Merkt sich den Ausschnitt des vorderen Tabs, sonst den des einzigen montierten. */
function holdScroller(front: boolean, element: Element | ComponentPublicInstance | null): void {
  if (element instanceof HTMLElement && (front || mainViewTabs.mountedTabs.length === 1)) scroller.value = element
}

/** Wohin der Hauptbereich beim Vergrößern gerollt war: Das vergrößerte Feld deckt genau diesen Ausschnitt. */
const scrolled = ref({ x: 0, y: 0 })
watch(
  () => mainViewPanes.maximized,
  (pane) => {
    if (pane !== undefined && scroller.value)
      scrolled.value = { x: scroller.value.scrollLeft, y: scroller.value.scrollTop }
  },
  { flush: 'sync' }
)

/** Wo das Feld liegt: an seiner Stelle in der Anordnung, vergrößert auf dem ganzen Ausschnitt. */
function boxOf(tab: { id: number; front: boolean }, id: string): Box | undefined {
  if (tab.front && mainViewPanes.maximized === id) return { ...scrolled.value, ...viewport.value }
  return arranged.value.get(tab.id)?.panes.get(id)
}

function measure(): void {
  const box = scroller.value
  if (!box) return
  const size = { width: box.clientWidth, height: box.clientHeight }
  if (size.width === viewport.value.width && size.height === viewport.value.height) return
  viewport.value = size
  // Wohin ein neues Feld kommt, hängt an der Größe (terminal/35).
  mainViewPanes.measured(viewport.value)
}

let observer: ResizeObserver | undefined
let resizeFrame: number | undefined
onMounted(() => {
  void loadEdgeDropZones()
  measure()
  // Die neue Anordnung kann die Scrollleisten und damit den sichtbaren Ausschnitt ändern.
  observer = new ResizeObserver(() => {
    if (resizeFrame !== undefined) return
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = undefined
      measure()
    })
  })
  if (scroller.value) observer.observe(scroller.value)
})
// Ein anderer Ausschnitt nach einem Wechsel des Tabs: Der Beobachter folgt ihm.
watch(scroller, (now, before) => {
  if (before) observer?.unobserve(before)
  if (now) observer?.observe(now)
  measure()
})
onBeforeUnmount(() => {
  observer?.disconnect()
  if (resizeFrame !== undefined) cancelAnimationFrame(resizeFrame)
})

/** Ein neues, aktiv gewordenes, verschobenes oder wiederhergestelltes Feld kommt ins Bild. */
watch(
  () => [mainView.activePane, mainView.panes.length, mainView.restorations, mainView.paneMoves] as const,
  async ([pane]) => {
    if (pane === undefined) return
    await nextTick()
    scroller.value?.querySelector(`[data-pane="${pane}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  },
  { flush: 'post' }
)

// Ein anderes oder verschobenes Feld wird mit seiner Position angesagt (app-rahmen/41, 45).
usePaneAnnouncer({
  view: mainView,
  sessions: () => props.sessions,
  build: (id) => terminals.builds.get(id),
  shells,
  announce: (text) => announce(text)
})
</script>

<template>
  <div class="layout-area" :class="{ inactive: away }">
    <!-- Je montiertem Tab ein Ausschnitt, nach seiner ID: Der Workspace dahinter bleibt dieselbe Ansicht. -->
    <div
      v-for="tab in mainViewTabs.mountedTabs"
      :key="tab.id"
      :ref="(element) => holdScroller(tab.front, element)"
      class="arrangement"
      @scroll.passive="tab.front && trackScroll()"
      :class="{ away: !tab.front, maximized: tab.front && mainViewPanes.maximized !== undefined }"
      :inert="!tab.front"
      :aria-hidden="!tab.front || undefined"
      role="group"
      :aria-label="t.environment.pane.workspace"
    >
      <div
        class="canvas"
        :style="
          arranged.get(tab.id) && {
            width: `${arranged.get(tab.id)!.width}px`,
            height: `${arranged.get(tab.id)!.height}px`
          }
        "
      >
        <LayoutPane
          v-for="pane in panesOf(tab.layout)"
          :key="pane.id"
          :pane="pane"
          :box="boxOf(tab, pane.id)"
          :sessions="sessions"
          @back="emit('back')"
          @stage="(id, stage) => emit('stage', id, stage)"
        />
        <SplitDivider
          v-for="divider in tab.front && mainViewPanes.maximized === undefined ? arranged.get(tab.id)?.dividers : []"
          :key="divider.key"
          :divider="divider"
        />
      </div>
    </div>
    <EdgeDropZones v-if="drag.zonesShown" :scroll="away ? undefined : scroll" />
  </div>
</template>

<style scoped>
.layout-area {
  position: relative;
  min-width: 0;
  min-height: 0;
}

/* Nicht `display: none`: Die Felder behalten Größe und Platz, ihre Terminals keine neue Größe. */
.layout-area.inactive,
.arrangement.away {
  visibility: hidden;
}

.arrangement {
  position: absolute;
  inset: 0;
  overflow: auto;
}

/* Vergrößert rollt der Hauptbereich nicht: Das Feld deckt den Ausschnitt, wo er war. */
.arrangement.maximized {
  overflow: hidden;
}

.canvas {
  position: relative;
}
</style>
