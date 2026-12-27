<script setup lang="ts">
import type { ChangeAction } from '../../../../shared/sessions/native-changes'
import { useMessages } from '../../composables/use-i18n'
defineProps<{ actions: ChangeAction[]; hunk?: number; disabled: boolean }>()
defineEmits<{ request: [action: ChangeAction, hunk?: number] }>()
const messages = useMessages()
</script>
<template>
  <button
    v-for="action in actions"
    :key="action"
    type="button"
    class="button quiet action small"
    :data-action="action"
    :disabled="disabled"
    :aria-label="
      messages.nativeChanges.action[action] +
      ' · ' +
      (hunk === undefined ? messages.nativeChanges.file : messages.nativeChanges.hunk + ' ' + (hunk + 1))
    "
    @click="$emit('request', action, hunk)"
  >
    {{ messages.nativeChanges.action[action] }}
  </button>
</template>
<style scoped>
.action[data-action='revert']:hover {
  color: var(--red);
}
</style>
