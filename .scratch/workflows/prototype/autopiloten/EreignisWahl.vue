<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { catalogue } from './katalog'

defineProps<{ selected: string }>()
defineEmits<{ choose: [name: string] }>()
const query = ref('')
const groups = computed(() => {
  const needle = query.value.trim().toLocaleLowerCase()
  const found = catalogue.filter((event) =>
    `${event.group} ${event.label} ${event.name}`.toLocaleLowerCase().includes(needle)
  )
  return [...new Set(found.map((event) => event.group))].map((group) => ({
    group,
    events: found.filter((event) => event.group === group)
  }))
})
</script>
<template>
  <div class="picker">
    <label class="search">
      <AppIcon name="search" /><input v-model="query" type="search" placeholder="Ereignis suchen" aria-label="Ereignis suchen" autofocus />
    </label>
    <div class="list" role="listbox" aria-label="Ereignisse">
      <p v-if="!groups.length" class="none">Kein Treffer</p>
      <div v-for="entry in groups" :key="entry.group" role="group" :aria-label="entry.group">
        <h3>{{ entry.group }}</h3>
        <button
          v-for="event in entry.events"
          :key="event.name"
          type="button"
          role="option"
          :aria-selected="event.name === selected"
          @click="$emit('choose', event.name)"
        >
          <span>{{ event.label }}</span>
          <AppIcon v-if="event.name === selected" name="check" />
        </button>
      </div>
    </div>
  </div>
</template>
<style scoped>
.picker {
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  overflow: hidden;
}
.search {
  position: relative;
  display: flex;
  align-items: center;
  border-bottom: 1px solid var(--line);
}
.search :deep(svg) {
  position: absolute;
  left: 10px;
  color: var(--muted);
}
.search input {
  width: 100%;
  padding-left: 34px;
  border: 0;
  border-radius: 0;
}
.list {
  height: 232px;
  overflow: auto;
  padding: 4px;
}
h3 {
  margin: 8px 8px 2px;
  font-size: var(--text-s);
  color: var(--muted);
}
.list button {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 30px;
  padding: 4px 8px;
  text-align: left;
  font: inherit;
  color: inherit;
  background: transparent;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}
.list button:hover {
  background: var(--hover);
}
.list button[aria-selected='true'] {
  background: var(--selected);
}
.none {
  margin: 12px 8px;
  color: var(--muted);
}
</style>
