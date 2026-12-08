<script setup lang="ts">
import type { PermissionMode } from '../../../shared/new-session'
import type { newSessionOptions } from '../new-session-options'

/**
 * Die Berechtigungsmodi im Dialog „Neue Session“ als Radio-Liste:
 * Eine native Auswahlliste könnte bypassPermissions nicht in Rot darstellen.
 */
defineProps<{ options: ReturnType<typeof newSessionOptions>['permissionModes'] }>()
const mode = defineModel<PermissionMode | ''>({ required: true })
</script>

<template>
  <div class="modes">
    <label
      v-for="option in options"
      :key="option.value"
      :class="{ danger: option.value === 'bypassPermissions' }"
    >
      <input v-model="mode" type="radio" name="permission-mode" :value="option.value" />
      <span class="mode">
        <span class="mode-name">
          {{ option.label }}
          <code v-if="option.value">{{ option.value }}</code>
          <span v-if="option.warning">{{ option.warning }}</span>
        </span>
        <small v-if="option.explanation" class="mode-explanation">{{ option.explanation }}</small>
      </span>
    </label>
  </div>
</template>

<style scoped>
.modes {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.modes label {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  min-height: 23px;
  padding: 2px 0;
  font-size: var(--text-s);
  cursor: pointer;
}

.mode {
  display: flex;
  flex-direction: column;
}

/* Zwischen Elementen mit Zeilenumbruch fällt das Leerzeichen weg. */
.mode-name > span {
  margin-left: 4px;
}

.mode-name code {
  margin-left: 4px;
  color: var(--muted);
  font: var(--text-s) var(--mono);
}

.mode-explanation {
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 400;
}

.modes input {
  margin: 3px 0 0;
  accent-color: var(--accent);
}

.modes .danger {
  color: var(--red);
  font-weight: 600;
}

.danger input {
  accent-color: var(--red);
}
</style>
