<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'
import type { Ask } from '../stores/editing'

/** Eine Rückfrage mit ein paar Knöpfen, etwa „Speichern, Verwerfen, Abbrechen“. Der erste Knopf ist der vorgewählte. */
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
    aria-describedby="ask-detail"
    @cancel.prevent="choose(ask.cancelId)"
  >
    <div class="text">
      <h1 id="ask-title">{{ ask.message }}</h1>
      <p v-if="ask.detail" id="ask-detail">{{ ask.detail }}</p>
    </div>
    <div class="actions">
      <button
        v-for="(choice, index) in ask.choices"
        :key="choice.id"
        type="button"
        class="button"
        :class="{ primary: index === 0 }"
        :autofocus="index === 0"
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
