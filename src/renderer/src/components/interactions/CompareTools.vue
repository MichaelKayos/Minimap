<script setup lang="ts">
/**
 * Die Bedienung eines Vergleichs (agent-driven-interactions/36, Q55): Ansicht (beide, eine Fassung, Unterschiede),
 * Ausrichtung, Aufteilung, gleiches Rollen und Vollbild. Alles sind native Optionsfelder, Knöpfe und ein
 * Schieberegler, also mit Tab, Leertaste und Pfeiltasten bedienbar. Angeboten wird nur, was gerade wirkt
 * (`compareLayout`). Verschwindet dabei das Element mit dem Fokus, etwa weil die Fläche schmal wird, geht der
 * Fokus an die gewählte Ansicht statt an die Seite.
 */
import { computed, onBeforeUpdate, onUpdated, useId, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import {
  COMPARE_RATIO,
  type CompareLayout,
  type CompareShown,
  type CompareSide,
  type CompareState
} from '../../interactions/compare-view'

const props = defineProps<{
  layout: CompareLayout
  labels: Record<CompareSide, string>
  counts: string
  fullscreen?: boolean
}>()
const state = defineModel<CompareState>('state', { required: true })
const emit = defineEmits<{ fullscreen: [] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.compare)
const group = useId()
const root = useTemplateRef<HTMLElement>('root')
const views = computed((): { value: CompareShown; label: string }[] => [
  { value: 'both', label: words.value.both },
  { value: 'first', label: props.labels.first },
  { value: 'second', label: props.labels.second },
  { value: 'diff', label: words.value.diff }
])

const set = (patch: Partial<CompareState>) => (state.value = { ...state.value, ...patch })
function ratioChanged(event: Event): void {
  if (event.target instanceof HTMLInputElement) set({ ratio: Number(event.target.value) })
}

let focusInside = false
onBeforeUpdate(() => {
  focusInside = Boolean(root.value?.contains(document.activeElement))
})
onUpdated(() => {
  if (!focusInside || root.value?.contains(document.activeElement)) return
  root.value?.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.focus()
})
</script>

<template>
  <div ref="root" class="compare-tools" data-test="compare-tools">
    <fieldset class="views">
      <legend class="visually-hidden">{{ words.shown }}</legend>
      <label v-for="view in views" :key="view.value" :class="{ chosen: state.view === view.value }">
        <input
          type="radio"
          :name="group"
          :value="view.value"
          :checked="state.view === view.value"
          :data-view="view.value"
          @change="set({ view: view.value })"
        />
        <span dir="auto">{{ view.label }}</span>
      </label>
    </fieldset>
    <button
      v-if="layout.controls.orientation"
      type="button"
      class="button quiet"
      data-test="compare-rows"
      :aria-pressed="state.orientation === 'rows'"
      @click="set({ orientation: state.orientation === 'rows' ? 'columns' : 'rows' })"
    >
      {{ words.rows }}
    </button>
    <label v-if="layout.controls.ratio" class="ratio">
      {{ words.ratio }}
      <input
        type="range"
        data-test="compare-ratio"
        :min="COMPARE_RATIO.min"
        :max="COMPARE_RATIO.max"
        :step="COMPARE_RATIO.step"
        :value="state.ratio"
        :aria-valuetext="words.ratioValue(state.ratio, 100 - state.ratio)"
        @input="ratioChanged"
      />
      <output>{{ words.ratioValue(state.ratio, 100 - state.ratio) }}</output>
    </label>
    <button
      v-if="layout.controls.sync"
      type="button"
      class="button quiet"
      data-test="compare-sync"
      :aria-pressed="state.sync"
      @click="set({ sync: !state.sync })"
    >
      {{ words.sync }}
    </button>
    <button
      type="button"
      class="button quiet"
      data-test="compare-fullscreen"
      :aria-pressed="Boolean(fullscreen)"
      @click="emit('fullscreen')"
    >
      {{ words.fullscreen }}
    </button>
    <span class="counts" role="status">{{ counts }}</span>
  </div>
</template>

<style scoped>
.compare-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  min-width: 0;
}

.views {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  margin: 0;
  padding: 2px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.views label {
  position: relative;
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.views label.chosen {
  background: var(--hover);
  font-weight: 600;
}

.views input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.views label:has(input:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}

.ratio {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.ratio input {
  width: 96px;
  accent-color: var(--accent);
}

output,
.counts {
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}

.counts {
  margin-left: auto;
}
</style>
