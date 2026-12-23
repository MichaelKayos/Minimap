<script setup lang="ts">
import { computed, watch } from 'vue'
import { useEnvironmentStore } from '../../stores/environment'
import { useSidebarStore } from '../../stores/sidebar'
import { useInterviewsStore } from '../../stores/studio-assistants/interviews'
import { useMessages } from '../../composables/use-i18n'
import AppIcon from '../ui/AppIcon.vue'
const env = useEnvironmentStore()
const sidebar = useSidebarStore()
const store = useInterviewsStore()
const messages = useMessages()
const w = computed(() => messages.value.studioAssistants.interview)
const items = computed(() => store.state.interviews)
const activeFolder = computed(() => {
  const path = env.environment?.path
  return path && sidebar.areaOf(path) === 'studio' ? path : undefined
})
watch(
  activeFolder,
  (folder) => {
    if (folder) void store.load()
  },
  { immediate: true }
)
</script>
<template>
  <section v-if="items.length" class="active-interviews" :aria-label="w.active">
    <h3>{{ w.active }} <span>{{ items.length }}</span></h3>
    <div class="list">
      <button
        v-for="item in items"
        :key="item.id"
        type="button"
        :data-interview-link="item.id"
        :aria-current="store.visible && store.current?.id === item.id"
        :title="item.values.title || item.values.idea"
        @click="store.open(item.id)"
      >
        <AppIcon name="chat" /><span>{{ item.values.title || item.values.idea }}</span>
      </button>
    </div>
  </section>
</template>
<style scoped>
.active-interviews {
  margin: 8px 12px 12px;
  min-height: 0;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
}
h3 {
  display: flex;
  justify-content: space-between;
  margin: 0 8px 5px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 550;
}
.list {
  overflow: auto;
  max-height: 23vh;
}
button {
  display: flex;
  align-items: center;
  width: 100%;
  gap: 8px;
  border: 0;
  border-radius: var(--radius-s);
  background: none;
  color: var(--text);
  padding: 7px 8px;
  font-size: var(--text-m);
  cursor: pointer;
}
button:hover {
  background: var(--hover);
}
button[aria-current='true'] {
  background: var(--selected);
}
button span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
