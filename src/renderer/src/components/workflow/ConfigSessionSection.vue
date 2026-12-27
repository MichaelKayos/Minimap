<script setup lang="ts">
import { computed } from 'vue'
import type { WorkflowConfig } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { openColumnsOf } from '../../workflow/config-dialog'
import SettingsRow from '../settings/SettingsRow.vue'
import ConfigColumnOptions from './ConfigColumnOptions.vue'

/**
 * Unterüberschrift „Session-Start“ im Abschnitt „Workflow › Board“ der Einstellungen (app-rahmen/90): Zielspalte und
 * ob Ticket und Feature eine Session starten, je eine Zeile, der Haken rechts.
 */
const props = defineProps<{ config: WorkflowConfig }>()
const emit = defineEmits<{ change: [config: WorkflowConfig] }>()
const t = useMessages()

const openColumns = computed(() => openColumnsOf(props.config))
</script>

<template>
  <h2 data-setting="session">{{ t.workflow.config.session }}</h2>
  <SettingsRow :label="t.workflow.config.target" setting="session-target">
    <select
      :value="config.sessionTarget"
      @change="emit('change', { ...config, sessionTarget: ($event.target as HTMLSelectElement).value })"
    >
      <option value="">{{ t.workflow.config.keepColumn }}</option>
      <ConfigColumnOptions :columns="openColumns" />
    </select>
  </SettingsRow>
  <SettingsRow :label="t.workflow.config.ticketSession" setting="session-ticket">
    <input
      type="checkbox"
      class="ticket-session"
      :checked="config.ticketSession"
      @change="emit('change', { ...config, ticketSession: ($event.target as HTMLInputElement).checked })"
    />
  </SettingsRow>
  <SettingsRow :label="t.workflow.config.featureSession" setting="session-feature">
    <input
      type="checkbox"
      class="feature-session"
      :checked="config.featureSession"
      @change="emit('change', { ...config, featureSession: ($event.target as HTMLInputElement).checked })"
    />
  </SettingsRow>
</template>
