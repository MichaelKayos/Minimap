<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import { useInboxViewStore } from '../../stores/inbox-view'
const memory = useInboxViewStore()
const t = useMessages()
const widths = ['width', 'detailWidth'] as const
function resize(key: (typeof widths)[number], event: Event) {
  if (event.target instanceof HTMLInputElement) memory.configure({ [key]: event.target.valueAsNumber })
}
</script>
<template>
  <div class="preference">
    <span>{{ t.inbox.view.density }}</span>
    <div class="segments segmented" role="group" :aria-label="t.inbox.view.density">
      <button
        v-for="name in ['standard', 'compact'] as const"
        :key="name"
        :data-density="name"
        :aria-pressed="memory.preferences.compact === (name === 'compact')"
        @click="memory.configure({ compact: name === 'compact' })"
      >
        {{ t.inbox.view[name] }}
      </button>
    </div>
  </div>
  <label v-for="key in widths" :key="key" class="preference">
    <span>{{ t.inbox.view[key] }}</span>
    <span class="width"
      ><input
        type="range"
        :value="memory.preferences[key]"
        :aria-valuetext="t.sidebar.resizer.value(memory.preferences[key])"
        :min="key === 'width' ? 265 : 260"
        :max="key === 'width' ? 420 : 380"
        step="5"
        @input="resize(key, $event)"
      /><output>{{ t.sidebar.resizer.value(memory.preferences[key]) }}</output></span
    >
  </label>
</template>
<style scoped>
.preference {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  min-height: 50px;
  padding: 8px 0;
}
.preference + .preference {
  border-top: 1px solid var(--line);
}
.segments button {
  min-height: 30px;
  min-width: 76px;
  font-size: var(--text-m);
  padding: 4px 10px;
}
.width {
  display: flex;
  align-items: center;
  gap: 10px;
}
.width input {
  width: 128px;
  margin: 0;
}
.width output {
  min-width: 48px;
  text-align: right;
  font-size: var(--text-m);
  font-variant-numeric: tabular-nums;
}
</style>
