<script setup lang="ts">
/** Der Knopf „Abzweigen“ an einer Nachricht des Verlaufs, aus `NativeTranscript` gelöst; nur wo `shown` gilt. */
import { GitFork } from '@lucide/vue'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ shown: boolean | undefined }>()
const emit = defineEmits<{ fork: [] }>()

const messages = useMessages()
</script>

<template>
  <button
    v-if="shown"
    class="icon-button fork"
    type="button"
    :aria-label="messages.nativeFork.action"
    :title="messages.nativeFork.action"
    @click="emit('fork')"
  >
    <GitFork aria-hidden="true" />
  </button>
</template>
