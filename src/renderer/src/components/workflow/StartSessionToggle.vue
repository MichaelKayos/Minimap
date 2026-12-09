<script setup lang="ts">
/**
 * Der Haken „Gleich eine Session starten“ mit seinem Hinweis darunter, in
 * „Neues Feature“ und „Projekt einrichten“. Steht in einem `WorkflowDialog`.
 * Solange Claude Code nicht bereit ist, ist er aus, leer und sagt warum
 * (app-rahmen/32); die gemerkte Wahl bleibt.
 */
import { computed } from 'vue'
import { useStartupStore } from '../../stores/startup'

const props = defineProps<{
  label: string
  hint: string
  /** ID des Hinweises, auf den der Haken mit `aria-describedby` zeigt. */
  hintId: string
  /** Gesperrt, etwa solange „Projekt einrichten“ schreibt. */
  disabled?: boolean
}>()
const checked = defineModel<boolean>({ required: true })
const startup = useStartupStore()
const shown = computed({
  get: () => checked.value && !startup.sessionBlock,
  set: (value: boolean) => (checked.value = value)
})
const hintText = computed(() => startup.sessionBlockText ?? props.hint)
</script>

<template>
  <div class="session-choice">
    <label class="toggle">
      <input
        v-model="shown"
        type="checkbox"
        :disabled="disabled || !!startup.sessionBlock"
        :aria-describedby="hintId"
      />
      {{ label }}
    </label>
    <small :id="hintId" class="toggle-hint">{{ hintText }}</small>
  </div>
</template>

<style scoped>
.session-choice {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.toggle input {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  margin: 0;
}

small.toggle-hint {
  padding-inline-start: 24px;
  color: var(--muted);
  line-height: 1.5;
}
</style>
