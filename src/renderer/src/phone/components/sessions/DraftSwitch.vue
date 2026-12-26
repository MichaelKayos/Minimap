<script setup lang="ts">
/** Bei einer Idee: das Gespräch oder der Entwurf, der daraus wächst. */
import { useRemoteText } from '../../composables/use-remote-text'

/** Ob der Entwurf zu sehen ist. */
const draft = defineModel<boolean>({ required: true })
const t = useRemoteText()
</script>

<template>
  <div class="switch" role="group" :aria-label="t.idea.view">
    <button type="button" :aria-pressed="!draft" @click="draft = false">{{ t.idea.talk }}</button>
    <button type="button" :aria-pressed="draft" @click="draft = true">{{ t.idea.draft }}</button>
  </div>
</template>

<style scoped>
.switch {
  display: flex;
  flex: none;
  padding: 0 8px;
  border-bottom: 1px solid var(--line);
}

button {
  flex: 1;
  min-height: 44px;
  color: var(--muted);
  font-size: var(--text-m);
  background: transparent;
  border: 0;
  border-bottom: 2px solid transparent;
  cursor: pointer;
}

button[aria-pressed='true'] {
  color: var(--text);
  font-weight: 650;
  border-bottom-color: var(--accent);
}

button:focus-visible {
  outline-offset: -2px;
}
</style>
