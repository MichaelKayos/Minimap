<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import { failureText, type ActionFailure } from '../../start/start-page'
import ErrorDetails from '../ui/ErrorDetails.vue'

/** Der Hinweis unter dem Ordnerumschalter (FolderSwitcher.vue), bis er geschlossen wird. */
defineProps<{ failure: ActionFailure }>()
defineEmits<{ close: [] }>()
const t = useMessages()
</script>

<template>
  <div class="failure" role="alert">
    <p>{{ failureText(t, failure) }}</p>
    <ErrorDetails v-if="failure.error" :error="failure.error" />
    <button type="button" class="button quiet" @click="$emit('close')">
      {{ t.environment.view.closeNotice }}
    </button>
  </div>
</template>

<style scoped>
.failure {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  z-index: 20;
  display: grid;
  justify-items: start;
  gap: 6px;
  box-sizing: border-box;
  width: max-content;
  max-width: min(480px, calc(100vw - 16px));
  padding: 10px 12px;
  color: var(--text);
  font-size: var(--text-m);
  background: var(--red-bg);
  border: 1px solid var(--red-line);
  border-radius: var(--radius-m);
  overflow-wrap: anywhere;
  -webkit-app-region: no-drag;
}

.failure p {
  margin: 0;
}
</style>
