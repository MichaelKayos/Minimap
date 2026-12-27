<script setup lang="ts">
import type { WorkflowConfig } from '../../../../shared/workflow/model'
import { MAX_WORKTREE_LOCATION } from '../../../../shared/workflow/config'
import { useMessages } from '../../composables/use-i18n'
import SettingsRow from '../settings/SettingsRow.vue'
import ConfigSetupApproval from './ConfigSetupApproval.vue'

/**
 * Unterüberschrift „Worktrees“ im Abschnitt „Workflow › Board“ der Einstellungen (app-rahmen/90): Voreinstellung und
 * Ort der Worktrees je Ordner (worktree-management/05), dazu die Zustimmungen zur Vorbereitung (worktree-management/19).
 */
defineProps<{ config: WorkflowConfig; environmentName: string }>()
const emit = defineEmits<{ change: [config: WorkflowConfig] }>()
const t = useMessages()
const maxWorktreeLocation = MAX_WORKTREE_LOCATION
</script>

<template>
  <h2 data-setting="worktrees">{{ t.workflow.config.worktrees }}</h2>
  <SettingsRow :label="t.workflow.config.worktreeDefault" setting="worktree-default">
    <input
      type="checkbox"
      class="worktree-default"
      :checked="config.worktreeDefault"
      @change="emit('change', { ...config, worktreeDefault: ($event.target as HTMLInputElement).checked })"
    />
  </SettingsRow>
  <SettingsRow :label="t.workflow.config.worktreeLocation" setting="worktree-location">
    <input
      type="text"
      class="worktree-location"
      spellcheck="false"
      autocomplete="off"
      :maxlength="maxWorktreeLocation"
      :value="config.worktreeLocation"
      :placeholder="t.workflow.config.worktreeLocationDefault(environmentName)"
      @input="emit('change', { ...config, worktreeLocation: ($event.target as HTMLInputElement).value })"
    />
  </SettingsRow>
  <ConfigSetupApproval />
</template>
