<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useMapPreferences, useProjectMapNavigation } from '../../stores/project-map-navigation'
import { useProjectMapStore } from '../../stores/project-map'
import { useViewStore } from '../../stores/view'
import { useEnvironmentStore } from '../../stores/environment'
const props = defineProps<{ folder: string }>()
const map = useProjectMapStore()
const view = useViewStore()
const env = useEnvironmentStore()
const navigation = useProjectMapNavigation()
const actions = useSidebarActions()
const messages = useMessages()
const t = computed(() => messages.value.sidebar.ribbon)
const features = computed(() =>
  env.environment?.path === props.folder ? map.data.nodes.filter((row) => row.stage === 'feature') : []
)
const { days } = useMapPreferences(() => props.folder)
const panel = useTemplateRef('panel')
async function choose(id: string) {
  const folder = props.folder
  if (view.page !== 'projectMap' && !(await actions.openPage('projectMap'))) return
  if (env.environment?.path === folder) navigation.select(folder, id)
}
defineExpose({ focusList: () => panel.value?.querySelector<HTMLElement>('button,input')?.focus() })
</script>
<template>
  <div ref="panel" class="map-panel">
    <label
      >{{ t.mapDays }}
      <input
        type="number"
        min="0"
        max="3650"
        :value="days"
        @change="days = ($event.target as HTMLInputElement).valueAsNumber"
      />
    </label>
    <small>{{ t.mapAll }}</small>
    <nav :aria-label="t.mapFeatures">
      <button
        v-for="feature in features"
        :key="feature.id"
        class="text-button"
        type="button"
        @click="choose(feature.id)"
      >
        {{ feature.title }}
      </button>
      <span v-if="!features.length && map.state === 'ready'">{{ t.mapEmpty }}</span>
    </nav>
  </div>
</template>
<style scoped>
.map-panel {
  overflow: auto;
  min-width: 0;
  padding: 12px;
  font-size: var(--text-m);
}
label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
input {
  width: 72px;
  max-width: 100%;
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  padding: 5px;
  color: var(--text);
  background: var(--inset);
}
small,
span {
  display: block;
  color: var(--muted);
  font-size: var(--text-s);
  margin: 5px 0;
}
nav {
  display: grid;
  gap: 2px;
  margin-top: 12px;
  min-width: 0;
}
button {
  text-align: start;
  overflow-wrap: anywhere;
  white-space: normal;
  padding: 7px;
  cursor: pointer;
}
button:hover {
  background: var(--inset);
}
</style>
