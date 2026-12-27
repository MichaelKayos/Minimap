<script setup lang="ts">
/**
 * Die Fläche, über der die native View der Seite steht (design-studio/09): meldet
 * das Rechteck ihres Rahmens (`useGuestBounds`) und zeigt die eingefrorene
 * Aufnahme, solange eine Fläche der App darüber liegt (`useGuestFreeze`).
 * Der Rahmen hat die Größe des Viewports, verkleinert, wenn er nicht passt;
 * darunter stehen Layoutgröße und Maßstab als Zahl (design-studio/12).
 */
import { computed, nextTick, onMounted, onScopeDispose, shallowRef, useTemplateRef, watch } from 'vue'
import type { Viewport, ViewportSize } from '../../../../shared/browser'
import { frameOf, scalePercent } from '../../browser/viewport'
import { useGuestBounds } from '../../composables/use-guest-bounds'
import { useGuestFreeze } from '../../composables/use-guest-freeze'
import { useMessages } from '../../composables/use-i18n'
import { useBrowserMarkingStore } from '../../stores/browser-marking'
import { useBrowserTabsStore } from '../../stores/browser-tabs'
import { useWhiteboardStore } from '../../stores/whiteboard'
import MarkingLayer from './MarkingLayer.vue'

const props = defineProps<{ tabId: string; hidden: boolean; viewport: Viewport; inDialog?: boolean }>()
const store = useBrowserTabsStore()
const marking = useBrowserMarkingStore()
const whiteboard = useWhiteboardStore()
const t = useMessages()
const area = useTemplateRef<HTMLElement>('area')
const surface = useTemplateRef<HTMLElement>('surface')

/** Der Platz für den Rahmen in CSS-Pixeln der App. */
const room = shallowRef<ViewportSize>({ width: 0, height: 0 })
const frame = computed(() => frameOf(props.viewport, room.value))

const meta = computed(() => {
  const words = t.value.browser.viewport
  const { layout, width, height, scale } = frame.value
  if (!layout) return `${words.size(width, height)} · ${words.fitted}`
  const size = words.size(layout.width, layout.height)
  return scale < 1 ? `${size} · ${words.scaled(scalePercent(scale))}` : size
})

// Markieren friert ein: Die Seite bekommt keine Eingabe, die Fläche der App trifft (design-studio/13).
const { image, concealed, seen, renew } = useGuestFreeze({
  tabId: () => props.tabId,
  showing: () => !props.hidden,
  ownerDialog: () => !!props.inDialog,
  holding: () => store.mode !== 'browse'
})
watch(seen, (page) => marking.setSeen(page ? { tabId: props.tabId, ...page, image: image.value } : undefined), {
  immediate: true
})
// Das Bild gehört zu einem älteren Dokument: neu einfrieren, neu treffen.
watch(() => marking.stale, renew)
watch(
  () => store.active?.guest?.documentEpoch ?? 0,
  (epoch) => {
    if (store.mode !== 'browse' && seen.value && epoch > seen.value.documentEpoch) renew()
  }
)
/**
 * Unter dem Whiteboard bleiben mit dem Laserpointer Adresse, Viewport und Teiler bedienbar (app-whiteboards/04): Lädt die
 * Seite neu, wechselt der Tab oder ändert sich ihr Rahmen, kommt ein neues Bild. Gebündelt, weil ein Teiler viele Größen
 * meldet. Eine frisch gezeigte Seite hat oft noch nichts gemalt, dann scheitert die Aufnahme: Es folgen weitere Versuche,
 * begrenzt, weil die Seite bei jedem kurz über dem Whiteboard steht.
 */
const RENEW_MS = 200
const MAX_RETRIES = 3
let renewal: ReturnType<typeof setTimeout> | undefined
let retries = 0
function renewSoon(): void {
  clearTimeout(renewal)
  if (whiteboard.shown && !store.active?.guest?.loading) renewal = setTimeout(renew, RENEW_MS)
}
watch(
  () => [
    props.tabId,
    store.active?.guest?.documentEpoch,
    !!store.active?.guest?.loading,
    frame.value.width,
    frame.value.height
  ],
  () => {
    retries = 0
    renewSoon()
  }
)
watch(concealed, (hidden) => {
  if (hidden && whiteboard.shown && retries++ < MAX_RETRIES) renewSoon()
})
onScopeDispose(() => clearTimeout(renewal))
watch([concealed, () => store.mode], ([hidden, mode]) => {
  if (hidden && mode !== 'browse') marking.unavailable()
})
const bounds = useGuestBounds(
  surface,
  () => props.tabId,
  () => !props.hidden && !concealed.value,
  () => store.nextGeneration(),
  () => frame.value.layout
)

/** Die Fläche ändert sich: neuer Rahmen; auch ein gleich großer Rahmen kann jetzt anderswo stehen. */
function measure(): void {
  const box = area.value?.getBoundingClientRect()
  room.value = { width: box?.width ?? 0, height: box?.height ?? 0 }
  void nextTick(bounds.report)
}

let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(measure)
  if (area.value) observer.observe(area.value)
  measure()
  store.reportFrame(props.tabId, frame.value)
})
onScopeDispose(() => observer?.disconnect())

watch(
  [frame, () => props.tabId],
  () => {
    store.reportFrame(props.tabId, frame.value)
    bounds.report()
  },
  { flush: 'post' }
)
</script>

<template>
  <div class="guest-surface">
    <div ref="area" class="area">
      <div
        ref="surface"
        class="frame"
        data-guest-surface
        :style="{ width: `${frame.width}px`, height: `${frame.height}px` }"
      >
        <img v-if="image" class="frozen" :src="image" :alt="t.browser.frozen" />
        <MarkingLayer />
        <slot v-if="image && seen" name="markers" :page="seen" />
      </div>
    </div>
    <p class="frame-meta">{{ meta }}</p>
  </div>
</template>

<style scoped>
.guest-surface {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  box-sizing: border-box;
  padding: 16px 16px 8px;
  background: var(--inset);
}

.area {
  position: relative;
  display: grid;
  flex: 1;
  place-items: center;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.frame {
  position: relative;
  background: var(--inset);
}

.frozen {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: fill;
}

.frame-meta {
  flex: none;
  margin: 8px 0 0;
  color: var(--hidden);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
  text-align: center;
}
</style>
