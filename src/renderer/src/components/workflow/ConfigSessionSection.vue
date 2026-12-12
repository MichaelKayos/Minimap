<script setup lang="ts">
import { computed } from 'vue'
import type { WorkflowConfig } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { openColumnsOf } from '../../workflow/config-dialog'
import ConfigColumnOptions from './ConfigColumnOptions.vue'

/** Abschnitt „Session-Start“ in „Workflow konfigurieren“: Zielspalte und ob Ticket und Feature eine Session starten. */
const props = defineProps<{ config: WorkflowConfig }>()
const emit = defineEmits<{ change: [config: WorkflowConfig] }>()
const t = useMessages()

const openColumns = computed(() => openColumnsOf(props.config))
</script>

<template>
  <section class="group" aria-labelledby="workflow-config-session">
    <h2 id="workflow-config-session">{{ t.workflow.config.session }}</h2>
    <div class="field">
      <label class="caption" for="workflow-session-target">{{ t.workflow.config.target }}</label>
      <select
        id="workflow-session-target"
        :value="config.sessionTarget"
        aria-describedby="workflow-session-target-hint"
        @change="emit('change', { ...config, sessionTarget: ($event.target as HTMLSelectElement).value })"
      >
        <option value="">{{ t.workflow.config.keepColumn }}</option>
        <ConfigColumnOptions :columns="openColumns" />
      </select>
      <small id="workflow-session-target-hint">{{ t.workflow.config.targetHint }}</small>
    </div>
    <div class="toggle-row">
      <label class="toggle check-toggle">
        <input
          type="checkbox"
          :checked="config.ticketSession"
          aria-describedby="workflow-ticket-session-hint"
          @change="emit('change', { ...config, ticketSession: ($event.target as HTMLInputElement).checked })"
        />
        {{ t.workflow.config.ticketSession }}
      </label>
      <small id="workflow-ticket-session-hint" class="toggle-hint check-hint">{{
        t.workflow.config.ticketSessionHint
      }}</small>
    </div>
    <div class="toggle-row">
      <label class="toggle check-toggle">
        <input
          type="checkbox"
          :checked="config.featureSession"
          aria-describedby="workflow-feature-session-hint"
          @change="emit('change', { ...config, featureSession: ($event.target as HTMLInputElement).checked })"
        />
        {{ t.workflow.config.featureSession }}
      </label>
      <small id="workflow-feature-session-hint" class="toggle-hint check-hint">{{
        t.workflow.config.featureSessionHint
      }}</small>
    </div>
  </section>
</template>
