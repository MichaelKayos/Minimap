<script setup lang="ts">
/**
 * Die Hinweise über der Fläche einer Canvas: der Stand der Datei mit dem, was man tun kann, und darunter, ob eine
 * Datei aus der Canvas gerade aufgeht oder warum nicht.
 */
import type { createCanvasDocument } from '../../composables/use-canvas-document'
import { useCanvasNotice } from '../../composables/use-canvas-notice'
import type { useCanvasViewContext } from '../../composables/use-canvas-view-context'

const props = defineProps<{
  canvas: ReturnType<typeof createCanvasDocument>
  openBanner: ReturnType<typeof useCanvasViewContext>['openBanner']['value']
}>()
const emit = defineEmits<{ close: [] }>()

// Eine Ansicht behält ihr Dokument, solange sie steht.
const { notice, noticeButtons } = useCanvasNotice(props.canvas, () => emit('close'))
</script>

<template>
  <p v-if="notice" class="canvas-banner notice-banner" :class="`is-${notice.kind}`" role="status">
    <span>{{ notice.text }}</span>
    <button v-for="action in noticeButtons" :key="action.label" type="button" class="button" @click="action.run()">
      {{ action.label }}
    </button>
  </p>
  <p v-if="openBanner" class="canvas-banner notice-banner" :role="openBanner.role" :aria-busy="openBanner.busy">
    {{ openBanner.text }}
  </p>
</template>

<style scoped>
/* Der Hinweis selbst wie in der Vorschau: `.notice-banner` in styles/components.css. */
.canvas-banner .button {
  white-space: normal;
}
</style>
