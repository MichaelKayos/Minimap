<script setup lang="ts">
// Die Übersicht unten links (projektkarte/04, Entscheidung 21), die Minimap der Karte: je Bahn ein Balken, mit
// „n braucht dich“ als Wort, und das Sichtfenster des Bildlaufs als getönte Fläche hinter den Namen. Das Fenster folgt
// den gemessenen Bahnen, nicht einem Bruchteil der Höhe, und steht darum auch unter Last auf der richtigen Bahn. Ein
// Klick springt ohne Schwenk. Passt die ganze Karte in die Sicht, bleibt die Übersicht weg.
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { m } from '../../composables/use-i18n'
import type { Index, Layout } from '../../project-map/layout'
import type { MapTexts } from '../../../../shared/i18n/de/project-map'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ index: Index; layout: Layout; scroller: HTMLElement | undefined; texts: MapTexts }>()
/** Platz, den die Karte unten frei halten muss, damit ihre letzte Zeile nicht unter der Übersicht bleibt. */
const emit = defineEmits<{ space: [px: number] }>()
const frame = ref({ top: 0, height: 0 })
const fits = ref(true)
/** Die Sichtbarkeit ist eine Vorliebe je Ordner (Entscheidung 21). */
const visible = defineModel<boolean>('visible', { required: true })
const nav = ref<HTMLElement>()
const bars = ref<HTMLElement[]>([])

const titleOf = (id: string): string => props.index.byId.get(id)?.title ?? props.texts.withoutIdea
const shown = computed(() => !fits.value && visible.value)

/** Oben und unten jeder Bahn im Inhalt der Karte, aus ihren Linien im Raster. */
function laneBoxes(el: HTMLElement): { top: number; bottom: number }[] {
  const base = el.getBoundingClientRect().top - el.scrollTop
  return [...el.querySelectorAll<HTMLElement>('.map-grid > .lane')].map((lane) => {
    const box = lane.getBoundingClientRect()
    return { top: box.top - base, bottom: box.bottom - base }
  })
}

/** Ein Punkt im Inhalt auf die Balken abgebildet: in seiner Bahn anteilig, davor und danach am Rand. */
function toBars(y: number, lanes: { top: number; bottom: number }[]): number {
  const found = lanes.findIndex((lane) => y < lane.bottom)
  const at = found === -1 ? lanes.length - 1 : found
  const lane = lanes[at]
  const bar = bars.value[at]
  if (!lane || !bar) return 0
  const share = Math.min(Math.max((y - lane.top) / Math.max(lane.bottom - lane.top, 1), 0), 1)
  return bar.offsetTop + share * bar.offsetHeight
}

function measure(): void {
  const el = props.scroller
  if (!el) return
  fits.value = el.scrollHeight <= el.clientHeight + 4
  emit('space', shown.value ? (nav.value?.offsetHeight ?? 0) + 28 : 24)
  const lanes = laneBoxes(el)
  if (!lanes.length || !bars.value.length) return
  const top = toBars(el.scrollTop, lanes)
  frame.value = { top, height: Math.max(toBars(el.scrollTop + el.clientHeight, lanes) - top, 6) }
}

function jump(at: number): void {
  const el = props.scroller
  const lane = el && laneBoxes(el)[at]
  if (el && lane) el.scrollTop = Math.max(0, lane.top - 8)
}

const later = (): void => void nextTick(() => requestAnimationFrame(measure))
const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(later)
watch(
  () => props.scroller,
  (el, old) => {
    old?.removeEventListener('scroll', measure)
    if (old) resize?.unobserve(old)
    el?.addEventListener('scroll', measure, { passive: true })
    if (el) resize?.observe(el)
    later()
  },
  { immediate: true }
)
watch(() => [props.layout, visible.value, fits.value], later)
onBeforeUnmount(() => {
  props.scroller?.removeEventListener('scroll', measure)
  resize?.disconnect()
})
</script>

<template>
  <template v-if="!fits">
    <button
      v-if="!visible"
      type="button"
      class="icon-button overview-toggle"
      :aria-label="texts.showOverview"
      @click="visible = true"
    >
      <AppIcon name="layers" class="small" />
    </button>
    <nav v-else ref="nav" class="map-overview" :aria-label="texts.overview">
      <div class="lanes">
        <div class="window" aria-hidden="true" :style="{ top: `${frame.top}px`, height: `${frame.height}px` }" />
        <button
          v-for="(lane, at) in layout.lanes"
          :key="lane.id"
          ref="bars"
          type="button"
          class="lane"
          :style="{ flexGrow: lane.span }"
          @click="jump(at)"
        >
          <span class="truncate">{{ titleOf(lane.id) }}</span>
          <span v-if="lane.needsYou" class="status-label status-needs-you"
            ><span class="status-dot" />{{ lane.needsYou }}
            {{ m().status.sessionCount['needs-you'](lane.needsYou) }}</span
          >
          <span v-else-if="lane.running" class="status-label status-running"
            ><span class="status-dot" />{{ lane.running }} {{ m().status.sessionCount.running(lane.running) }}</span
          >
        </button>
      </div>
      <button type="button" class="icon-button hide" :aria-label="texts.hideOverview" @click="visible = false">
        <AppIcon name="close" class="small" />
      </button>
    </nav>
  </template>
</template>

<style scoped>
.map-overview,
.overview-toggle {
  position: absolute;
  bottom: 0;
  left: 0;
  flex: none;
  align-self: flex-end;
  margin: 0 0 12px 12px;
  z-index: 5;
  background: var(--sidebar);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.map-overview {
  display: flex;
  align-items: flex-start;
  gap: 2px;
  width: 248px;
  padding: 4px;
}

.lanes {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  max-height: 220px;
  overflow: auto;
}

.lane {
  position: relative;
  display: flex;
  flex-basis: 0;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-height: 22px;
  padding: 0 6px;
  overflow: hidden;
  color: var(--muted);
  font: inherit;
  font-size: max(12px, var(--text-s));
  text-align: start;
  background: transparent;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.lane + .lane {
  border-top: 1px solid var(--line);
  border-radius: 0;
}

.lane:hover {
  color: var(--text);
}

.lane .status-label {
  flex: none;
  white-space: nowrap;
}

/* Das Sichtfenster: eine getönte Fläche hinter den Namen, kein Rahmen, der durch die Schrift läuft. */
.window {
  position: absolute;
  inset-inline: 0;
  background: var(--selected);
  border-radius: var(--radius-s);
  pointer-events: none;
}

.hide {
  flex: none;
  width: 24px;
  height: 24px;
}
@container (max-width:760px) {
  .map-overview,
  .overview-toggle {
    position: static;
    align-self: start;
    margin: 4px 12px;
  }
  .lanes {
    max-height: 100px;
    overflow: auto;
  }
}
</style>
