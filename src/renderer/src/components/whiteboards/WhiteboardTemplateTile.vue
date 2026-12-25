<script setup lang="ts">
/**
 * Die Kachel einer Vorlage (whiteboard-vorlagen/01, Clickdummy „Vorlagen“): Vorschau und Name.
 * Die Vorschau liest die Datei der Vorlage wie die eines Boards; neutralisierte Bezüge stehen dort
 * als leere Platzhalter. Ohne Anheften und Gruppe: Vorlagen haben keine Priorisierung.
 */
import { computed, useTemplateRef } from 'vue'
import type { WhiteboardScope, WhiteboardTemplate } from '../../../../shared/contract/whiteboard-library'
import { useFirstSight } from '../../composables/use-first-sight'
import { useMessages } from '../../composables/use-i18n'
import { useWhiteboardPreviewsStore } from '../../stores/whiteboard-previews'
import WhiteboardPreview from './WhiteboardPreview.vue'

const props = defineProps<{ scope: WhiteboardScope; template: WhiteboardTemplate }>()
const emit = defineEmits<{ open: [] }>()

const t = useMessages()
const previews = useWhiteboardPreviewsStore()
const tile = useTemplateRef<HTMLElement>('tile')

const source = () => ({ scope: props.scope, path: props.template.path })
useFirstSight(tile, () => previews.request(source()))

const preview = computed(() => previews.previewOf(source()))
const problem = computed(() =>
  preview.value?.kind === 'problem' ? t.value.whiteboards.problem[preview.value.problem] : undefined
)
const spoken = computed(() => [props.template.name, problem.value].filter(Boolean).join(' · '))
</script>

<template>
  <article ref="tile" class="template-tile" :data-id="template.id">
    <button type="button" class="tile-open" :title="template.name" :aria-label="spoken" @click="emit('open')">
      <WhiteboardPreview :preview="preview" />
      <span class="tile-name">{{ template.name }}</span>
    </button>
  </article>
</template>

<style scoped>
.template-tile {
  min-width: 0;
  overflow: hidden;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.template-tile:hover {
  border-color: var(--muted);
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

.tile-name {
  display: block;
  overflow: hidden;
  margin: 10px 12px;
  font-weight: 600;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
