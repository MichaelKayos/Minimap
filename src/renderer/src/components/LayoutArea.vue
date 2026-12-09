<script setup lang="ts">
/**
 * Die Anordnung der Felder im Hauptbereich (app-rahmen/38, Begriff **Anordnung**
 * in GLOSSARY.md): Teilungen und Felder, beliebig verschachtelt, mit den Teilern
 * dazwischen. Wo jedes Feld liegt, berechnet `arrange` aus dem Baum; die Felder
 * selbst stehen flach im Dokument, nach ihrer ID: So bleibt ein Feld dieselbe
 * Ansicht, wenn sich der Baum um es herum ändert. Reicht der Platz für die
 * Mindestgröße der Felder nicht, wird die Anordnung größer, und der Hauptbereich
 * rollt; ein neues oder aktiv gewordenes Feld wird ins Bild gerollt.
 */
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import type { Session } from '../../../shared/session'
import { useMessages } from '../composables/use-i18n'
import { arrange } from '../split-view'
import { useDragStore } from '../stores/drag'
import { useViewStore } from '../stores/view'
import LayoutPane from './LayoutPane.vue'
import SplitDivider from './SplitDivider.vue'

/**
 * Der äußere Rand liegt nicht im Einstieg (Budget, technik/142). Er lädt schon,
 * sobald die Anordnung steht: Sonst griffe beim ersten Ziehen an den Rand noch
 * die Randzone des Feldes darunter.
 */
const loadEdgeDropZones = (): Promise<typeof import('./EdgeDropZones.vue')> => import('./EdgeDropZones.vue')
const EdgeDropZones = defineAsyncComponent(loadEdgeDropZones)

defineProps<{ sessions: Session[] }>()
const emit = defineEmits<{ back: []; stage: [pane: string, stage: HTMLElement | undefined] }>()

const mainView = useViewStore()
const drag = useDragStore()
const t = useMessages()
const scroller = useTemplateRef('scroller')
const viewport = ref({ width: 0, height: 0 })

const arrangement = computed(() =>
  mainView.layout ? arrange(mainView.layout.root, viewport.value) : undefined)

function measure(): void {
  const box = scroller.value
  if (box) viewport.value = { width: box.clientWidth, height: box.clientHeight }
}

let observer: ResizeObserver | undefined
onMounted(() => {
  void loadEdgeDropZones()
  measure()
  observer = new ResizeObserver(measure)
  if (scroller.value) observer.observe(scroller.value)
})
onBeforeUnmount(() => observer?.disconnect())

/** Ein neues oder aktiv gewordenes Feld kommt ins Bild, falls der Hauptbereich rollt. */
watch(
  () => [mainView.activePane, mainView.panes.length] as const,
  async ([pane]) => {
    if (pane === undefined) return
    await nextTick()
    scroller.value?.querySelector(`[data-pane="${pane}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  },
  { flush: 'post' }
)
</script>

<template>
  <div class="layout-area">
    <div ref="scroller" class="arrangement" role="group" :aria-label="t.environment.pane.arrangement">
      <div
        v-if="arrangement"
        class="canvas"
        :style="{ width: `${arrangement.width}px`, height: `${arrangement.height}px` }"
      >
        <LayoutPane
          v-for="pane in mainView.panes"
          :key="pane.id"
          :pane="pane"
          :box="arrangement.panes.get(pane.id)!"
          :sessions="sessions"
          @back="emit('back')"
          @stage="(id, stage) => emit('stage', id, stage)"
        />
        <SplitDivider v-for="divider in arrangement.dividers" :key="divider.key" :divider="divider" />
      </div>
    </div>
    <EdgeDropZones v-if="drag.zonesShown" />
  </div>
</template>

<style scoped>
.layout-area {
  position: relative;
  min-width: 0;
  min-height: 0;
}

.arrangement {
  position: absolute;
  inset: 0;
  overflow: auto;
}

.canvas {
  position: relative;
}
</style>
