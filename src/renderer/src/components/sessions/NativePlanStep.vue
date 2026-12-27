<script setup lang="ts">
import { computed } from 'vue'
import { ArrowUp, ArrowDown, X } from '@lucide/vue'
import { maxStepLength, type NativePlan } from '../../../../shared/sessions/native-plan'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ step: NativePlan['steps'][number]; index: number; last: boolean; locked: boolean }>()
const emit = defineEmits<{ change: [step: NativePlan['steps'][number]]; move: [direction: -1 | 0 | 1] }>()
const words = useMessages()
const t = computed(() => words.value.nativePlan)
const label = (text: string) => text + ' ' + (props.index + 1)
function edit(event: Event) {
  if (!(event.target instanceof HTMLTextAreaElement) || props.locked) return
  const value = event.target.value.replace(/[\r\n]+/g, ' ')
  if (value !== props.step.text) emit('change', { text: value, done: false })
  if (event.target.value !== value) event.target.value = value
}
</script>
<template>
  <li :class="{ completed: step.done }">
    <input
      type="checkbox"
      :checked="step.done"
      @change="emit('change', { ...step, done: !step.done })"
      :aria-label="label(t.mark)"
      :disabled="locked"
    />
    <textarea
      rows="1"
      :aria-label="label(t.edit)"
      :value="step.text"
      :maxlength="maxStepLength"
      :readonly="locked"
      @input="edit"
    />
    <div v-if="!locked">
      <button
        type="button"
        class="button quiet earlier"
        :aria-label="label(t.earlier)"
        :title="t.earlier"
        :disabled="!index"
        @click="emit('move', -1)"
      >
        <ArrowUp :size="13" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="button quiet later"
        :aria-label="label(t.later)"
        :title="t.later"
        :disabled="last"
        @click="emit('move', 1)"
      >
        <ArrowDown :size="13" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="button quiet remove"
        :aria-label="label(t.remove)"
        :title="t.remove"
        @click="emit('move', 0)"
      >
        <X :size="13" aria-hidden="true" />
      </button>
    </div>
  </li>
</template>
<style scoped>
li {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
  padding: 2px 0;
}
input {
  margin: 6px 0 0 2px;
}
textarea {
  flex: 1;
  min-width: 0;
  field-sizing: content;
  resize: none;
  max-height: 6lh;
  overflow: auto;
  line-height: 1.45;
  padding: 3px 4px;
  box-sizing: border-box;
  font: inherit;
  color: var(--text);
  background: transparent;
  border: 0;
  border-radius: var(--radius-s);
  outline-offset: -1px;
}
textarea:not([readonly]):hover,
textarea:focus {
  background: var(--composer-control);
}
.completed textarea {
  text-decoration: line-through;
  color: var(--muted);
}
.completed textarea:focus {
  text-decoration: none;
  color: var(--text);
}
div {
  display: flex;
  gap: 1px;
}
.button {
  padding: 0;
  min-height: 24px;
  width: 24px;
  outline-offset: -1px;
}
</style>
