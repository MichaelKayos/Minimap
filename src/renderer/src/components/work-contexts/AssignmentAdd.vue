<script setup lang="ts">
/**
 * Zuordnen in Editor und Worktree-Ansicht (M15, Ticket 75): eine Wahl aus dem, was noch nicht
 * zugeordnet ist, und ein Knopf. Erst der Knopf ordnet zu; die Wahl allein bewirkt nichts.
 */
import { ref } from 'vue'

const props = defineProps<{
  options: readonly { value: string; label: string }[]
  /** Der zugängliche Name der Wahl und ihr Platzhalter. */
  label: string
  action: string
  assign: (value: string) => Promise<boolean>
}>()

const choice = ref('')
const busy = ref(false)

async function submit(): Promise<void> {
  if (!choice.value) return
  busy.value = true
  try {
    if (await props.assign(choice.value)) choice.value = ''
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <form v-if="options.length" @submit.prevent="submit">
    <select v-model="choice" :aria-label="label">
      <option value="" disabled>{{ label }}</option>
      <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
    </select>
    <button type="submit" class="button small" :disabled="!choice || busy">{{ action }}</button>
  </form>
</template>
