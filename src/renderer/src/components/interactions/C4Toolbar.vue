<script setup lang="ts">
/**
 * Die Leiste des Bausteins `architecture` (agent-driven-interactions/50): jede Sicht direkt wählen, zurück in die
 * zuletzt verlassene Sicht, eine Ebene höher, Zoom, Diagramm oder Text und der Quellstand des Modells.
 */
import { computed } from 'vue'
import type { C4Model, C4View } from '../../../../shared/interactions/c4/model'
import { useMessages } from '../../composables/use-i18n'
import { canZoom, type C4Navigation } from '../../interactions/c4-navigation'

const props = defineProps<{
  model: C4Model
  nav: C4Navigation
  display: 'diagram' | 'text'
  previous?: C4View | undefined
  upper: C4View[]
}>()

const emit = defineEmits<{
  go: [viewId: string]
  back: []
  zoom: [direction: -1 | 0 | 1]
  display: [display: 'diagram' | 'text']
}>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.architecture)
const percent = computed(() => Math.round(props.nav.zoom * 100))

function choose(event: Event): void {
  const target = event.target
  if (target instanceof HTMLSelectElement) emit('go', target.value)
}
</script>

<template>
  <div class="c4-toolbar control-row">
    <label class="view-picker">
      <span>{{ t.views }}</span>
      <select :value="nav.viewId" data-test="c4-view-select" @change="choose">
        <option v-for="view in model.views" :key="view.id" :value="view.id">
          {{ t.viewOption(t.viewKind[view.kind], view.title) }}
        </option>
      </select>
    </label>
    <button v-if="previous" type="button" class="button quiet small" data-test="c4-back" @click="emit('back')">
      {{ t.back(previous.title) }}
    </button>
    <button
      v-for="view in upper"
      :key="view.id"
      type="button"
      class="button quiet small"
      data-test="c4-up"
      @click="emit('go', view.id)"
    >
      {{ t.up(view.title) }}
    </button>
    <span class="spacer" />
    <div class="control-row zoom" role="group" :aria-label="t.zoom(percent)">
      <button
        type="button"
        class="button quiet small"
        :aria-label="t.zoomOut"
        :disabled="!canZoom(nav, -1)"
        data-test="c4-zoom-out"
        @click="emit('zoom', -1)"
      >
        −
      </button>
      <button
        type="button"
        class="button quiet small"
        :aria-label="t.zoomLabel(percent)"
        data-test="c4-zoom-reset"
        @click="emit('zoom', 0)"
      >
        {{ t.zoom(percent) }}
      </button>
      <button
        type="button"
        class="button quiet small"
        :aria-label="t.zoomIn"
        :disabled="!canZoom(nav, 1)"
        data-test="c4-zoom-in"
        @click="emit('zoom', 1)"
      >
        +
      </button>
    </div>
    <div class="segmented" role="group" :aria-label="t.display">
      <button
        type="button"
        :aria-pressed="display === 'diagram'"
        data-test="c4-display-diagram"
        @click="emit('display', 'diagram')"
      >
        {{ t.diagram }}
      </button>
      <button
        type="button"
        :aria-pressed="display === 'text'"
        data-test="c4-display-text"
        @click="emit('display', 'text')"
      >
        {{ t.text }}
      </button>
    </div>
    <span class="revision" data-test="c4-revision">{{ t.revision(model.revision) }}</span>
  </div>
</template>

<style scoped>
.view-picker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.view-picker select {
  max-width: 100%;
}
.spacer {
  flex: 1;
}
.zoom {
  gap: 2px;
}
.revision {
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
}
</style>
