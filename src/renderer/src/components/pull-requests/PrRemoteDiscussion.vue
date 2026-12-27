<script setup lang="ts">
import { computed } from 'vue'
import { usePrMessages } from '../../composables/use-pr-messages'
import type { PrRemote } from '../../../../shared/pr-remote'
import type { PullRequest, PrInspection } from '../../../../shared/pull-requests'
const t = usePrMessages()
const m = computed(() => t.value.pullRequests.remoteActions)
defineProps<{
  pr: PullRequest
  /** Der Name der Plattform. */
  platform: string
  remote: NonNullable<PrInspection['discussion']>
  busy: boolean
}>()
const draft = defineModel<string>('draft', { required: true })
const reply = defineModel<number | null>('reply', { required: true })
const emit = defineEmits<{ prepare: [op: PrRemote['op']] }>()
</script>
<template>
  <template v-if="pr.local && pr.description !== remote.description">
    <h3>{{ m.differs }}</h3>
    <div class="pr-row">
      <button class="button" :disabled="busy" @click="emit('prepare', 'pull')">{{ m.pull(platform) }}</button>
      <button class="button" :disabled="busy" @click="emit('prepare', 'push')">{{ m.push }}</button>
    </div>
  </template>
  <h3>{{ m.comment(platform) }} · {{ remote.login }}</h3>
  <select v-if="remote.threads.length" :aria-label="m.reply" :disabled="busy" v-model="reply">
    <option :value="null">{{ m.newComment }}</option>
    <option v-for="thread in remote.threads" :key="thread.id" :value="thread.id">{{ thread.title }}</option>
  </select>
  <textarea :aria-label="m.comment(platform)" v-model="draft" :disabled="busy" rows="3" maxlength="10000" />
  <button class="button" :disabled="busy || !draft.trim()" @click="emit('prepare', 'comment')">{{ m.preview }}</button>
</template>
<style scoped>
.pr-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin: 10px 0;
}
textarea,
select {
  width: 100%;
  margin: 8px 0;
}
button.button {
  max-width: 100%;
  white-space: normal;
}
</style>
