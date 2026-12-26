<script setup lang="ts">
/** Die Möglichkeiten einer Frage, eine je Zeile und so hoch wie ein Finger. */
import { useRemoteText } from '../../composables/use-remote-text'

defineProps<{
  label: string
  choices: { value: string; label: string; detail?: string; recommended?: boolean }[]
  disabled?: boolean
}>()
const chosen = defineModel<string>({ required: true })
const t = useRemoteText()
</script>

<template>
  <div class="choices" role="radiogroup" :aria-label="label">
    <label v-for="choice in choices" :key="choice.value"
      ><input v-model="chosen" type="radio" name="answer" :value="choice.value" :disabled="disabled" /><span
        >{{ choice.label }}<small v-if="choice.recommended" class="recommended">{{ t.recommended }}</small
        ><small v-if="choice.detail">{{ choice.detail }}</small></span
      ></label
    >
  </div>
</template>

<style scoped>
.choices {
  margin-top: 10px;
}

.choices > label {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  margin: 0 -8px;
  padding: 6px 8px;
  overflow-wrap: anywhere;
  border-top: 1px solid var(--amber-line);
}

/* Die ganze Zeile zeigt die Wahl, nicht nur der Punkt davor. */
.choices > label:has(:checked) {
  background: var(--selected);
  border-radius: var(--radius-m);
}

small {
  display: block;
  color: var(--muted);
  font-size: var(--text-s);
}

.recommended {
  color: var(--amber);
}
</style>
