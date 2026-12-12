<script setup lang="ts">
import type { WorkflowConfig } from '../../../../shared/workflow/model'
import { MAX_WORKTREE_LOCATION } from '../../../../shared/workflow/config'
import { useMessages } from '../../composables/use-i18n'
import ConfigSetupApproval from './ConfigSetupApproval.vue'

/**
 * Abschnitt „Worktrees“ in „Workflow konfigurieren“: Voreinstellung und Ort der Worktrees je Ordner
 * (worktree-management/05), dazu die Zustimmungen zur Vorbereitung (worktree-management/19).
 */
defineProps<{ config: WorkflowConfig; environmentName: string }>()
const emit = defineEmits<{ change: [config: WorkflowConfig] }>()
const t = useMessages()
const maxWorktreeLocation = MAX_WORKTREE_LOCATION
</script>

<template>
  <section class="group" aria-labelledby="workflow-config-worktrees">
    <h2 id="workflow-config-worktrees">{{ t.workflow.config.worktrees }}</h2>
    <div class="toggle-row">
      <label class="toggle">
        <input
          type="checkbox"
          class="worktree-default"
          :checked="config.worktreeDefault"
          @change="emit('change', { ...config, worktreeDefault: ($event.target as HTMLInputElement).checked })"
        />
        {{ t.workflow.config.worktreeDefault }}
      </label>
    </div>
    <label class="field">
      <span class="caption">{{ t.workflow.config.worktreeLocation }}</span>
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
    </label>
    <ConfigSetupApproval />
  </section>
</template>
