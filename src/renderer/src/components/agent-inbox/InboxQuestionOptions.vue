<script setup lang="ts">
/** Die Optionen einer Frage mit ihrer Taste (agent-inbox/57); gewählt ist die Stelle in der Liste. */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ name: string; choices: readonly string[]; disabled: boolean }>()
const option = defineModel<number | undefined>()
const t = useMessages()
const label = computed(() => t.value.inbox.questions.options)
</script>

<template>
  <fieldset :aria-label="label" class="options">
    <label v-for="(choice, index) in choices" :key="index" class="option">
      <input v-model="option" type="radio" :name="name" :value="index" :disabled="disabled" />
      <span>{{ choice }}</span>
      <kbd v-if="index < 9" class="key-hint option-key" aria-hidden="true">{{ index + 1 }}</kbd>
    </label>
  </fieldset>
</template>

<style scoped>
.options {
  display: grid;
  gap: 6px;
  padding: 0;
  margin: 10px 0;
  border: 0;
}
.option {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 6px 8px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}
.option-key {
  margin-left: auto;
}
.option:has(:checked) {
  background: var(--selected);
  border-color: var(--line-accent);
}
.option:has(:focus-visible) {
  outline: 2px solid var(--accent);
}
@container inbox (max-width:560px) {
  .options {
    margin: 8px 0;
    min-width: 0;
  }
  .option {
    overflow-wrap: anywhere;
    padding-block: 5px;
  }
}
</style>
