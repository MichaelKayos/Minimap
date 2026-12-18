<script setup lang="ts">
/**
 * Die Marker der offenen Rückmeldungen über dem eingefrorenen Bild der Seite
 * (design-studio/15): dieselbe Nummer wie in der Spalte, „Zur Prüfung“ umrandet
 * statt gefüllt (N7). Über der lebenden Seite liegt die native View; dort zeigt
 * die App nichts, damit die Seite nie verdeckt oder blockiert wird. Platziert
 * wird in Prozent der Layoutgröße, also mit dem Maßstab des Rahmens (design-studio/12).
 * Ein Elementziel steht dort, wo es auf diesem Dokument automatisch wiedergefunden
 * wurde und sichtbar ist; Vorschlag, „mehrdeutig“ und Verborgenes ohne Marker (design-studio/19).
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useBrowserMarkingStore } from '../../stores/browser-marking'
import { useStudioAnchoringStore } from '../../stores/studio-anchoring'
import { useStudioNotesStore } from '../../stores/studio-notes'
import { noteMarkers } from '../../studio/notes'

const props = defineProps<{
  page: { viewport: { width: number; height: number }; scroll?: { x: number; y: number } }
}>()
const notes = useStudioNotesStore()
const marking = useBrowserMarkingStore()
const anchoring = useStudioAnchoringStore()
const t = useMessages()

const percent = (value: number, of: number): string => `${(value / Math.max(of, 1)) * 100}%`

const markers = computed(() => {
  const { viewport } = props.page
  return noteMarkers(notes.notes, notes.numbers, { ...notes.place, ...props.page }, anchoring.markers).map(
    (marker) => ({
      ...marker,
      label: t.value.studio.notes.marker(marker.no, marker.more),
      style: { left: percent(marker.x, viewport.width), top: percent(marker.y, viewport.height) },
      areaStyle: marker.area && {
        left: percent(marker.area.x, viewport.width),
        top: percent(marker.area.y, viewport.height),
        width: percent(marker.area.width, viewport.width),
        height: percent(marker.area.height, viewport.height)
      }
    })
  )
})
// Solange etwas gewählt ist, gehören Klicks der Auswahl: Marker gedämpft und durchlässig.
const selecting = computed(() => marking.hasSelection)
</script>

<template>
  <div v-if="markers.length" class="note-markers" :class="{ selecting }" data-note-markers>
    <template v-for="marker in markers" :key="marker.id">
      <div v-if="marker.areaStyle" class="area" :style="marker.areaStyle" />
      <button
        type="button"
        class="marker"
        :class="{ review: marker.review }"
        :style="marker.style"
        :aria-label="marker.label"
        :title="marker.label"
        :data-note-marker="marker.id"
        @click="notes.reveal(marker.id)"
      >
        {{ marker.no }}<template v-if="marker.more"> +{{ marker.more }}</template>
      </button>
    </template>
  </div>
</template>

<style scoped>
.note-markers {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.area {
  position: absolute;
  border: 2px dashed var(--accent);
}

.marker {
  position: absolute;
  display: grid;
  place-items: center;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  color: var(--on-primary);
  background: var(--accent);
  border: 0;
  border-radius: var(--radius-round);
  font: 650 var(--text-s) / 1 var(--sans);
  white-space: nowrap;
  transform: translate(-50%, -50%);
  pointer-events: auto;
  cursor: pointer;
}

/* N7: „Zur Prüfung“ ohne Amber; Amber und Blau bleiben dem Session-Status. */
.marker.review {
  color: var(--accent);
  background: var(--surface);
  outline: 1px solid var(--accent);
}

.selecting .marker {
  opacity: 0.35;
  pointer-events: none;
}
</style>
