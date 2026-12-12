<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { WorkspacePickerEntry, WorkspacePickerGroup } from '../../frame/workspace-switcher'
import WorkspacePickerRow from './WorkspacePickerRow.vue'

const props = defineProps<{
  groups: WorkspacePickerGroup[]
  alert: string
  ready: boolean
  disabled: boolean
  activeId: string | null
  menuId?: string | undefined
  roving?: string | undefined
}>()
const emit = defineEmits<{
  choose: [entry: WorkspacePickerEntry]
  focus: [entry: WorkspacePickerEntry]
  menu: [entry: WorkspacePickerEntry, opener: HTMLElement]
}>()
const t = useMessages()
const w = computed(() => t.value.workspace)
const count = computed(() => props.groups.reduce((sum, group) => sum + group.rows.length, 0))
const results = computed(() => (count.value ? w.value.results(count.value) : w.value.noResults))
const active = (row: WorkspacePickerEntry): boolean => !row.preset && row.id === props.activeId
</script>

<template>
  <span class="visually-hidden" role="status">{{ results }}</span>
  <div id="workspace-results" class="workspace-picker-results">
    <p v-if="alert" class="workspace-picker-error" role="alert">{{ alert }}</p>
    <p v-if="!ready" class="workspace-picker-feedback" role="status">{{ w.loading }}</p>
    <p v-else-if="!count" class="workspace-picker-feedback">{{ w.noResults }}</p>
    <section v-for="group in groups" :key="group.key" :aria-labelledby="`workspace-${group.key}`">
      <h2 :id="`workspace-${group.key}`">{{ group.title }}</h2>
      <WorkspacePickerRow
        v-for="row in group.rows"
        :key="row.key"
        :entry="row"
        :current="active(row)"
        :tab-stop="row.key === roving"
        :menu-open="menuId === row.id"
        :disabled="disabled"
        @focus="emit('focus', row)"
        @choose="emit('choose', row)"
        @menu="(opener) => emit('menu', row, opener)"
      />
    </section>
  </div>
</template>

<style scoped>
.workspace-picker-results {
  min-height: 0;
  max-height: min(58vh, 480px);
  overflow: auto;
  padding: 5px 6px 7px;
  scroll-padding-top: 28px;
}

.workspace-picker-results h2 {
  position: sticky;
  z-index: 1;
  top: 0;
  margin: 0;
  padding: 7px 7px 3px;
  background: var(--sidebar);
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 650;
}

.workspace-picker-feedback,
.workspace-picker-error {
  margin: 8px;
  color: var(--muted);
}

.workspace-picker-error {
  color: var(--red);
}
</style>
