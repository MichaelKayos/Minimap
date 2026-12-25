<script setup lang="ts">
/**
 * Die Vorschau auf einer Whiteboard-Kachel (whiteboards/03, Clickdummy `preview`): Papier mit
 * Punkten, darauf Knoten, Kanten und Striche (`WhiteboardPreviewDrawing.vue`). Kann die
 * Kachel ihr Board nicht lesen, steht hier der Grund als Wort. Solange sie lädt, nur Papier.
 */
import { useMessages } from '../../composables/use-i18n'
import { PREVIEW_HEIGHT, PREVIEW_WIDTH, type BoardPreview } from '../../whiteboards/board-preview'
import AppIcon from '../ui/AppIcon.vue'
import WhiteboardPreviewDrawing from './WhiteboardPreviewDrawing.vue'

defineProps<{ preview: BoardPreview | undefined }>()

const t = useMessages()
const viewBox = `0 0 ${PREVIEW_WIDTH} ${PREVIEW_HEIGHT}`
</script>

<template>
  <span v-if="preview?.kind === 'problem'" class="preview paper problem">
    <AppIcon name="warning" />
    <span>{{ t.whiteboards.problem[preview.problem] }}</span>
  </span>
  <svg v-else class="preview paper" :viewBox="viewBox" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
    <WhiteboardPreviewDrawing v-if="preview?.kind === 'board'" :drawing="preview" />
  </svg>
</template>

<style scoped>
.preview {
  display: block;
  box-sizing: border-box;
  width: 100%;
  height: 150px;
  border-bottom: 1px solid var(--line);
}

.paper {
  background-color: var(--inset);
  background-image: radial-gradient(var(--line) 1px, transparent 1px);
  background-size: 14px 14px;
}

.problem {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
