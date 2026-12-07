<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'
import type { Ask } from '../stores/editing'

/**
 * Eine Rückfrage mit ein paar Knöpfen, etwa „Speichern, Verwerfen, Abbrechen“. Der
 * erste Knopf ist hervorgehoben; vorgewählt ist `defaultId`, sonst er.
 */
const props = defineProps<{ ask: Ask }>()

const dialog = useTemplateRef('dialog')

onMounted(() => dialog.value!.showModal())

const choose = (id: string): void => props.ask.resolve(id)
</script>

<template>
  <dialog
    ref="dialog"
    class="ask-dialog"
    aria-labelledby="ask-title"
    :aria-describedby="ask.warning ? 'ask-detail ask-warning' : 'ask-detail'"
    @cancel.prevent="choose(ask.cancelId)"
  >
    <div class="text">
      <h1 id="ask-title">{{ ask.message }}</h1>
      <p v-if="ask.detail" id="ask-detail">{{ ask.detail }}</p>
      <p v-if="ask.warning" id="ask-warning" class="warning">{{ ask.warning }}</p>
    </div>
    <div class="actions">
      <button
        v-for="(choice, index) in ask.choices"
        :key="choice.id"
        type="button"
        class="button"
        :class="{ primary: index === 0 }"
        :autofocus="ask.defaultId === undefined ? index === 0 : choice.id === ask.defaultId"
        @click="choose(choice.id)"
      >
        {{ choice.label }}
      </button>
    </div>
  </dialog>
</template>

<style scoped>
.ask-dialog {
  width: min(430px, calc(100vw - 24px));
  box-sizing: border-box;
  padding: 0;
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-l);
}

.ask-dialog::backdrop {
  background: var(--backdrop);
}

.text {
  padding: 16px;
}

h1 {
  margin: 0;
  overflow-wrap: anywhere;
  font-size: 15px;
}

p {
  margin: 8px 0 0;
  color: var(--muted);
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.warning {
  padding: 8px 10px;
  color: var(--text);
  background: var(--red-bg);
  border: 1px solid var(--red-line);
  border-radius: var(--radius-m);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 7px;
  padding: 12px 16px;
  border-top: 1px solid var(--line);
}
</style>
