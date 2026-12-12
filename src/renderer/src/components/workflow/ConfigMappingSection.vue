<script setup lang="ts">
import { computed } from 'vue'
import { triageStatuses, type TriageStatus, type WorkflowConfig } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { mappingColumnsOf, openColumnsOf, setMappingOf } from '../../workflow/config-dialog'
import AppIcon from '../ui/AppIcon.vue'
import ConfigCodeText from './ConfigCodeText.vue'
import ConfigColumnOptions from './ConfigColumnOptions.vue'

/** Abschnitt „Status-Zuordnung“ in „Workflow konfigurieren“: welcher Status in welche Spalte kommt, und die Spalte für alles andere. */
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
  <section class="group" aria-labelledby="workflow-config-mapping">
    <div class="group-heading">
      <h2 id="workflow-config-mapping">{{ t.workflow.config.mapping }}</h2>
      <p class="hint">
        <ConfigCodeText v-slot="{ text }" :text="t.workflow.config.mappingHint"><code>{{ text }}</code></ConfigCodeText>
      </p>
    </div>
    <label class="field">
      <span class="caption">{{ t.workflow.config.fallback }}</span>
      <select
        :value="config.fallback"
        @change="emit('change', { ...config, fallback: ($event.target as HTMLSelectElement).value })"
      >
        <ConfigColumnOptions :columns="openColumns" />
      </select>
    </label>
    <div class="mapping">
      <label v-for="status in triageStatuses" :key="status" class="mapping-row">
        <span class="status">
          <span class="status-name">{{ t.workflow.statusWords[status] }}</span>
          <code>{{ status }}</code>
        </span>
        <AppIcon name="arrow" class="small" />
        <select
          :value="config.mapping[status]"
          @change="setMapping(status, ($event.target as HTMLSelectElement).value)"
        >
          <ConfigColumnOptions :columns="columnsFor(status)" />
        </select>
      </label>
    </div>
  </section>
</template>
