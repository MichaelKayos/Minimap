<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
const kind = defineModel<'terminal' | 'native'>({ required: true })
defineProps<{ disabled?: boolean }>()
const t = useMessages()
const kinds = ['native', 'terminal'] as const
</script>
<template>
  <div class="type-choice" role="group" :aria-label="t.sessionDialogs.newSession.native.kind">
    <button
      v-for="option in kinds"
      :key="option"
      type="button"
      class="button"
      :disabled="disabled"
      :data-kind="option"
      :aria-pressed="kind === option"
      @click="kind = option"
    >
      {{ t.sessionDialogs.newSession.native[option] }}
    </button>
  </div>
</template>
<style scoped>
.type-choice {
  display: flex;
  gap: 0;
  align-items: stretch;
}
.button {
  flex: 1;
  white-space: normal;
  min-height: 32px;
  height: auto;
}
.button:first-child {
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}
.button:last-child {
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
  margin-left: -1px;
}
.button[aria-pressed='true'] {
  background: var(--selected);
  color: var(--accent);
  border-color: var(--line-accent);
  z-index: 1;
}
.button:focus-visible {
  z-index: 2;
}
</style>
