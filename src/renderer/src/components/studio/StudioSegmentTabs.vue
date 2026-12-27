<script setup lang="ts" generic="Key extends string">
/**
 * Reiter aus Segmenten (design-studio/15, design-systems/07, N6, D25):
 * `role="tablist"`, Pfeiltasten wechseln reihum, nur der gewählte Reiter ist
 * in der Tab-Reihenfolge. Beschriftungen bleiben einzeilig; breitere Reiter
 * bekommen mehr Platz.
 */
import { onTabKeys } from '../../util/tab-keys'

const props = defineProps<{ tabs: readonly { key: Key; label: string }[]; label: string }>()
const selected = defineModel<Key>({ required: true })

const keydown = (event: KeyboardEvent): void =>
  onTabKeys(
    event,
    props.tabs.map(({ key }) => key),
    selected.value,
    (key) => (selected.value = key)
  )
</script>

<template>
  <div class="segment-tabs-row">
    <div class="segment-tabs segmented" role="tablist" :aria-label="label" @keydown="keydown">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        role="tab"
        :data-tab="tab.key"
        :aria-selected="selected === tab.key"
        :tabindex="selected === tab.key ? 0 : -1"
        :title="tab.label"
        @click="selected = tab.key"
      >
        {{ tab.label }}
      </button>
    </div>
    <slot />
  </div>
</template>

<style scoped>
.segment-tabs-row {
  display: flex;
  flex: none;
  gap: 4px;
  align-items: center;
  padding: 6px 8px;
  border-bottom: 1px solid var(--line);
}

.segment-tabs {
  display: flex;
  flex: 1;
  min-width: 0;
}

.segment-tabs button {
  display: block;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 26px;
  padding: 0 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font: var(--text-m) var(--sans);
}
</style>
