<script setup lang="ts">
/**
 * Eine Kachel der Whiteboard-Übersicht (whiteboards/03, Clickdummy `tile`): Vorschau, Name und
 * darunter die Gruppe, bei gleichnamigen Boards davor der Ordner. Die Vorschau liest die Kachel erst, wenn sie ins Bild kommt. Kann sie ihr
 * Board nicht lesen, zeigt nur sie den Grund; die anderen Kacheln bleiben, wie sie sind.
 * Oben rechts heftet der Pin das Board in der gezeigten Ansicht an oder löst es (whiteboards/05,
 * Spec Entscheidung 12); die Kachel lässt sich ziehen, die Übersicht ordnet sie dann um. Das
 * Kachelmenü folgt in whiteboards/10.
 */
import { computed, useTemplateRef } from 'vue'
import type { WhiteboardScope } from '../../../../shared/contract/whiteboard-library'
import { useFirstSight } from '../../composables/use-first-sight'
import { useMessages } from '../../composables/use-i18n'
import { useWhiteboardPreviewsStore } from '../../stores/whiteboard-previews'
import AppIcon from '../ui/AppIcon.vue'
import WhiteboardPreview from './WhiteboardPreview.vue'

const props = defineProps<{
  scope: WhiteboardScope
  /** `folder` nur, wenn ein anderes Board genauso heißt. */
  board: { id: string; path: string; name: string; folder?: string }
  /** Die Gruppe als Wort: ihr Name oder „Ohne Gruppe“. */
  group: string
  /** In der gezeigten Ansicht angeheftet. */
  pinned: boolean
}>()
const emit = defineEmits<{ open: []; pin: [] }>()

const t = useMessages()
const previews = useWhiteboardPreviewsStore()
const tile = useTemplateRef<HTMLElement>('tile')

const source = () => ({ scope: props.scope, path: props.board.path })
useFirstSight(tile, () => previews.request(source()))

const preview = computed(() => previews.previewOf(source()))
const problem = computed(() =>
  preview.value?.kind === 'problem' ? t.value.whiteboards.problem[preview.value.problem] : undefined
)
const pinLabel = computed(() =>
  (props.pinned ? t.value.whiteboards.priority.unpinBoard : t.value.whiteboards.priority.pinBoard)(props.board.name)
)
const place = computed(() => [props.board.folder, props.group].filter(Boolean).join(' · '))
const spoken = computed(() => [props.board.name, problem.value, place.value].filter(Boolean).join(' · '))
</script>

<template>
  <article ref="tile" class="board-tile" :class="{ broken: problem }" :data-id="board.id" draggable="true">
    <button type="button" class="tile-open" :title="board.name" :aria-label="spoken" @click="emit('open')">
      <WhiteboardPreview :preview="preview" />
      <span class="tile-name cut">{{ board.name }}</span>
      <span class="tile-meta cut">{{ place }}</span>
    </button>
    <button
      type="button"
      class="icon-button tile-pin"
      :aria-pressed="pinned"
      :aria-label="pinLabel"
      :title="pinned ? t.whiteboards.priority.unpin : t.whiteboards.priority.pin"
      @click="emit('pin')"
    >
      <AppIcon name="pin" class="small" />
    </button>
  </article>
</template>

<style scoped>
.board-tile {
  position: relative;
  min-width: 0;
  overflow: hidden;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.board-tile:hover {
  border-color: var(--muted);
}

.board-tile.dragging {
  opacity: 0.5;
}

.board-tile.drop-target {
  border-color: var(--accent);
}

.tile-pin {
  position: absolute;
  top: 7px;
  right: 7px;
  background: var(--surface);
  border: 1px solid var(--line);
}

.tile-pin[aria-pressed='true'] {
  color: var(--accent);
  background: var(--selected);
}

.tile-pin[aria-pressed='true'] :deep(path) {
  fill: currentColor;
}

.tile-open {
  display: block;
  width: 100%;
  padding: 0;
  color: inherit;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}

.tile-open:focus-visible {
  outline-offset: -3px;
}

.tile-name,
.tile-meta {
  display: block;
  margin: 10px 12px 0;
  font-weight: 600;
  line-height: 20px;
}

.tile-meta {
  margin: 2px 12px 10px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 400;
}

.cut {
  overflow: hidden;
  min-width: 0;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
