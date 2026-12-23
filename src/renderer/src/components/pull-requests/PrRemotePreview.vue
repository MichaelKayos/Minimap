<script setup lang="ts">
import { computed } from 'vue'
import { usePrMessages } from '../../composables/use-pr-messages'
import type { PrRemote } from '../../../../shared/pr-remote'
import type { PullRequest } from '../../../../shared/pull-requests'
const t = usePrMessages()
const m = computed(() => t.value.pullRequests.remoteActions)
defineProps<{ pr: PullRequest; preview: PrRemote; busy: boolean }>()
const emit = defineEmits<{ cancel: []; confirm: [] }>()
</script>
<template>
  <h3>{{ m[preview.op] }}</h3>
  <p>{{ preview.repository }} #{{ preview.number }}</p>
  <p v-if="'login' in preview">{{ m.account }} · {{ preview.login }}</p>
  <code v-if="'head' in preview">{{ preview.head }}</code>
  <p v-if="preview.op === 'pair'">{{ pr.branch }} → {{ pr.base }} · {{ preview.base }}</p>
  <template v-if="preview.op === 'comment'">
    <p v-if="preview.reply">{{ m.reply }} #{{ preview.reply }}</p>
    <pre>{{ preview.body }}</pre>
    <p>{{ m.shared }}</p>
  </template>
  <template v-if="'previous' in preview">
    <h4>{{ m.local }}</h4>
    <pre>{{ preview.local }}</pre>
    <h4>{{ m.github }}</h4>
    <pre>{{ preview.previous }}</pre>
  </template>
  <div class="pr-row">
    <button class="button" :disabled="busy" @click="emit('cancel')">{{ m.cancel }}</button>
    <button class="button primary" :disabled="busy" @click="emit('confirm')">
      {{ preview.op === 'comment' ? m.send : m.confirm }}
    </button>
  </div>
</template>
<style scoped>
pre {
  white-space: pre-wrap;
  background: var(--inset);
  padding: 10px;
}
.pr-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin: 10px 0;
}
</style>
