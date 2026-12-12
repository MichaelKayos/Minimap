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
 * Dateien weiterleben. Verdeckt das Raster die Anordnung (app-rahmen/43), bleibt
 * sie ebenso stehen, nur unsichtbar und ohne Tastatur: So behalten Dateien ihre
 * ungespeicherten Änderungen und eine Canvas ihren Stand.
 */
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import type { Session } from '../../../../shared/session'
import { worktreeName } from '../../../../shared/git/worktrees'
import { announce } from '../../composables/use-announcer'
import { useMessages } from '../../composables/use-i18n'
import type { Pane } from '../../frame/layout'
import { paneAnnouncement, paneFacts, type PaneFacts } from '../../frame/pane-announcement'
import { startTitle } from '../../sessions/session-facts'
import { sessionStatusWord } from '../../sessions/status'
import { shellStateWord } from '../../terminal/shell-facts'
import { arrange, type Box } from '../../sessions/split-view'
import { useDragStore } from '../../stores/drag'
import { useTerminalsStore } from '../../stores/terminals'
import { useShellsStore } from '../../stores/shells'
import { useViewStore } from '../../stores/view'
import LayoutPane from './LayoutPane.vue'
import ItemDetailView from './ItemDetailView.vue'
import SplitDivider from './SplitDivider.vue'

/**
 * Der äußere Rand liegt nicht im Einstieg (Budget, technik/142). Er lädt schon,
 * sobald die Anordnung steht: Sonst griffe beim ersten Ziehen an den Rand noch
 * die Randzone des Feldes darunter.
 */
const loadEdgeDropZones = (): Promise<typeof import('./EdgeDropZones.vue')> => import('./EdgeDropZones.vue')
const EdgeDropZones = defineAsyncComponent(loadEdgeDropZones)

const props = defineProps<{ sessions: Session[] }>()
const emit = defineEmits<{ back: []; stage: [pane: string, stage: HTMLElement | undefined] }>()

const mainView = useViewStore()
const drag = useDragStore()
const terminals = useTerminalsStore()
const shells = useShellsStore()
const t = useMessages()
const scroller = useTemplateRef('scroller')
const detailView = useTemplateRef('detailView')
const viewport = ref({ width: 0, height: 0 })
const scroll = ref({ x: 0, y: 0 })

function trackScroll(): void {
  if (scroller.value) scroll.value = { x: scroller.value.scrollLeft, y: scroller.value.scrollTop }
}

const arrangement = computed(() =>
  mainView.arrangement ? arrange(mainView.arrangement.root, viewport.value) : undefined
)
/** Raster, Liste oder Board liegen vorn; die Anordnung wartet dahinter. */
const away = computed(() => mainView.view.kind !== 'open')

/** Wohin der Hauptbereich beim Vergrößern gerollt war: Das vergrößerte Feld deckt genau diesen Ausschnitt. */
const scrolled = ref({ x: 0, y: 0 })
watch(
  () => mainView.maximized,
  (pane) => {
    if (pane !== undefined && scroller.value)
      scrolled.value = { x: scroller.value.scrollLeft, y: scroller.value.scrollTop }
  },
  { flush: 'sync' }
)

/** Wo das Feld liegt: an seiner Stelle in der Anordnung, vergrößert auf dem ganzen Ausschnitt. */
function boxOf(id: string): Box | undefined {
  if (mainView.detail?.id === id) return undefined
  if (mainView.maximized === id) return { ...scrolled.value, ...viewport.value }
  return arrangement.value?.panes.get(id)
}

function measure(): void {
  const box = scroller.value
  if (!box) return
  const size = { width: box.clientWidth, height: box.clientHeight }
  if (size.width === viewport.value.width && size.height === viewport.value.height) return
  viewport.value = size
  // Wohin ein neues Feld kommt, hängt an der Größe (terminal/35).
  mainView.measured(viewport.value)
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

/** Titel und Status des Feldes, wie seine Kopfzeile sie zeigt. */
const factsOf = ({ content }: Pane): PaneFacts =>
  paneFacts(
    content,
    {
      session: (id) => {
        const session = props.sessions.find((candidate) => candidate.id === id)
        return {
          title: startTitle(session, terminals.builds.get(id), false),
          status: sessionStatusWord(session?.status)
        }
      },
      shell: (id) => {
        const shell = shells.byId(id) ?? { state: 'ended' as const }
        return { title: shells.titleOf(id), status: shellStateWord(shell, t.value.environment.shell) }
      },
      worktree: (path) => t.value.workflow.board.inWorktreeLabel(worktreeName(path))
    },
    t.value.environment.pane.empty
  )

// Ein anderes oder verschobenes Feld wird mit seiner Position angesagt (app-rahmen/41, 45).
watch(
  () => [mainView.activePane, mainView.paneMoves] as const,
  ([active, moves], [previous, previousMoves]) => {
    const moved = moves !== previousMoves
    announce(
      paneAnnouncement({ panes: mainView.panes, active, previous, moved }, factsOf, t.value.environment.pane.active)
    )
  }
)
</script>

<template>
  <div class="layout-area" :class="{ inactive: away && !mainView.detail }">
    <ItemDetailView v-show="mainView.detail" ref="detailView" />
    <div
      ref="scroller"
      class="arrangement"
      @scroll.passive="trackScroll"
      :class="{ away, maximized: mainView.maximized !== undefined }"
      :inert="away"
      :aria-hidden="away || undefined"
      role="group"
      :aria-label="t.environment.pane.workspace"
    >
      <div
        class="canvas"
        :style="arrangement && { width: `${arrangement.width}px`, height: `${arrangement.height}px` }"
      >
        <!-- Dasselbe Feld behält Vorschau und Terminal, wenn sein Inhalt allein gezeigt wird. -->
        <Teleport
          v-for="pane in mainView.retainedPanes"
          :key="pane.id"
          :to="detailView?.surface ?? 'body'"
          :disabled="mainView.detail?.id !== pane.id || !detailView?.surface"
        >
          <LayoutPane
            :pane="pane"
            :box="boxOf(pane.id)"
            :sessions="sessions"
            @back="emit('back')"
            @stage="(id, stage) => emit('stage', id, stage)"
          />
        </Teleport>
        <SplitDivider
          v-for="divider in mainView.maximized === undefined ? arrangement?.dividers : []"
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
