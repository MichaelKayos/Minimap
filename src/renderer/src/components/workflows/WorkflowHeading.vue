<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { useWorkflowLibrary } from '../../composables/use-workflow-library'
import { useMessages } from '../../composables/use-i18n'
import { useViewStore } from '../../stores/view'
import AppIcon from '../ui/AppIcon.vue'
import WorkflowEditorActions from './WorkflowEditorActions.vue'

const props = defineProps<{ library: ReturnType<typeof useWorkflowLibrary> }>()
defineEmits<{ back: []; import: [] }>()
const view = useViewStore()
const t = useMessages()
const l = computed(() => t.value.workflows.library)
const { selected, archived, store, target, action, error, busy, frozen, show, save } = props.library
const heading = useTemplateRef('heading')
defineExpose({ focus: () => heading.value?.focus({ preventScroll: true }) })
const pageTitle = computed(() => selected.value?.name || t.value.workflows.title)
const status = computed(() => {
  if (!selected.value) return ''
  if (selected.value.version) return l.value.published + ' · ' + selected.value.version
  if (archived.value) return l.value.archived
  return store.dirty ? l.value.dirty : l.value.draft
})
const conflict = computed(() => !!selected.value && !!store.conflict)
const alert = computed(() => (!action.value && (selected.value || !target.value?.definition) ? error.value : ''))
</script>
<template>
  <header>
    <!-- Nur die Bibliothek führt zurück ins Raster; ein gewählter Workflow über die Kopfzeile der Seitenleiste (app-rahmen/66). -->
    <button v-if="!selected" class="button quiet back-link" type="button" @click="$emit('back')">
      <AppIcon name="back" />{{ t.sessionDialogs.lists.grid }}
    </button>
    <div class="title-row">
      <div class="identity">
        <h1 ref="heading" class="page-title" tabindex="-1">{{ pageTitle }}</h1>
        <span v-if="status" class="status">{{ status }}</span>
      </div>
      <WorkflowEditorActions v-if="selected" :busy="busy" :frozen="frozen" @show="show" @save="save" />
      <div v-else class="actions">
        <button type="button" class="button" data-action="import" @click="$emit('import')">
          {{ l.importTitle }}
        </button>
        <button type="button" class="button primary" @click="view.navigate({ type: 'workflows', create: true })">
          <AppIcon name="plus" />{{ t.workflows.newWorkflow }}
        </button>
      </div>
    </div>
    <p v-if="conflict" role="alert" class="conflict">
      {{ l.change }} <button class="button" @click="show('compare')">{{ l.compare }}</button>
    </p>
    <p v-else-if="alert" role="alert" class="notice">{{ alert }}</p>
  </header>
</template>
<style scoped>
.identity {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  flex-wrap: wrap;
}
.status {
  color: var(--muted);
  font-size: var(--text-m);
}
.conflict {
  margin: 4px 0;
  color: var(--amber);
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}
</style>
