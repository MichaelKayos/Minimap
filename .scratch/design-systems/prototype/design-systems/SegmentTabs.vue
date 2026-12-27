<script setup lang="ts" generic="Key extends string">
/**
 * Reiter aus Segmenten wie StudioSidebarTabs (N6): `role="tablist"`, Pfeiltasten wechseln, nur der gewählte ist in der
 * Tab-Reihenfolge. Beschriftungen bleiben einzeilig; breitere Reiter bekommen mehr Platz (F22, F23).
 */
const props = defineProps<{ tabs: { key: Key; label: string }[]; label: string }>()
const selected = defineModel<Key>({ required: true })

function keydown(event: KeyboardEvent): void {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  const at = props.tabs.findIndex((tab) => tab.key === selected.value)
  const next = props.tabs[(at + (event.key === 'ArrowRight' ? 1 : -1) + props.tabs.length) % props.tabs.length]
  if (!next) return
  selected.value = next.key
  ;(event.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-tab="${next.key}"]`)?.focus()
}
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
  </div>
</template>

<style scoped>
.segment-tabs-row {
  flex: none;
  padding: 6px 8px;
  border-bottom: 1px solid var(--line);
}

.segment-tabs {
  display: flex;
}

.segment-tabs button {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 26px;
  padding-inline: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
