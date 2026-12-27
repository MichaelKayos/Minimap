<script setup lang="ts">
/** Antwort auf die offene Anfrage: ablehnen, eine Frage beantworten oder nach einer Rückfrage einmal erlauben. */
import { ref } from 'vue'
import type { RemoteRequest } from '../../../../shared/remote'
import { useRemoteText } from '../composables/use-remote-text'
import ConfirmDock from './ConfirmDock.vue'

defineProps<{ request: RemoteRequest; answer: string; locked: boolean }>()
defineEmits<{ decide: [decision: 'approve' | 'deny']; reply: [] }>()
const t = useRemoteText()
const confirming = ref(false)
</script>

<template>
  <ConfirmDock
    v-if="confirming"
    :question="t.confirm"
    :action="t.approve"
    :locked="locked"
    @confirm="$emit('decide', 'approve')"
    @cancel="confirming = false"
  />
  <div v-else class="dock choice">
    <button type="button" class="button" :disabled="locked" @click="$emit('decide', 'deny')">{{ t.deny }}</button>
    <button
      v-if="request.kind === 'question'"
      type="button"
      class="button primary"
      :disabled="locked || !answer.trim()"
      @click="$emit('reply')"
    >
      {{ t.reply }}
    </button>
    <button
      v-else-if="request.canApprove"
      type="button"
      class="button primary"
      :disabled="locked"
      @click="confirming = true"
    >
      {{ t.approve }}
    </button>
  </div>
</template>
