<script setup lang="ts">
import { computed } from 'vue'
import { triageStatuses, type TriageStatus, type WorkflowConfig } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { mappingColumnsOf, openColumnsOf, setMappingOf } from '../../workflow/config-dialog'
import AppIcon from '../ui/AppIcon.vue'
import SettingsRow from '../settings/SettingsRow.vue'
import ConfigColumnOptions from './ConfigColumnOptions.vue'

/**
 * Unterüberschrift „Status-Zuordnung“ im Abschnitt „Workflow › Board“ der Einstellungen (app-rahmen/90): welcher
 * Status in welche Spalte kommt, und die Spalte für alles andere; je Status eine Zeile.
 */
const props = defineProps<{ config: WorkflowConfig }>()
const emit = defineEmits<{ change: [config: WorkflowConfig] }>()
const t = useMessages()

const openColumns = computed(() => openColumnsOf(props.config))
/** Die geschlossene Spalte nimmt nur `resolved` auf, darum kann nur dieser Status jede Spalte wählen. */
const columnsFor = (status: TriageStatus) => mappingColumnsOf(props.config, status)

function setMapping(status: TriageStatus, column: string): void {
  emit('change', setMappingOf(props.config, status, column))
}
</script>

<template>
  <h2 data-setting="mapping">{{ t.workflow.config.mapping }}</h2>
  <SettingsRow :label="t.workflow.config.fallback" setting="mapping-fallback">
    <select
      :value="config.fallback"
      @change="emit('change', { ...config, fallback: ($event.target as HTMLSelectElement).value })"
    >
      <ConfigColumnOptions :columns="openColumns" />
    </select>
  </SettingsRow>
  <SettingsRow
    v-for="status in triageStatuses"
    :key="status"
    :label="t.workflow.statusWords[status] ?? status"
    :setting="`mapping-${status}`"
  >
    <code class="mapping-status">{{ status }}</code>
    <AppIcon name="arrow" class="small mapping-arrow" />
    <select :value="config.mapping[status]" @change="setMapping(status, ($event.target as HTMLSelectElement).value)">
      <ConfigColumnOptions :columns="columnsFor(status)" />
    </select>
  </SettingsRow>
</template>
