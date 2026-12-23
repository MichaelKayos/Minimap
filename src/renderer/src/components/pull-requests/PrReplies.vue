<script setup lang="ts">
import { computed } from 'vue'
import { usePrMessages } from '../../composables/use-pr-messages'
import { currentLocale } from '../../composables/use-i18n'
import { usePullRequestsStore } from '../../stores/pull-requests'
import type { PullRequest } from '../../../../shared/pull-requests'
const props = defineProps<{ pr: PullRequest; index: number }>()
const store = usePullRequestsStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const note = computed(() => props.pr.notes[props.index])
const key = computed(() => JSON.stringify(['reply', props.pr.id, note.value?.createdAt]))
const draft = computed({
  get: () => store.drafts.get(key.value) ?? '',
  set: (v: string) => store.drafts.set(key.value, v)
})
async function send() {
  const token = key.value
  const text = draft.value
  if (!text.trim()) return
  if (
    (await store.change({ kind: 'reply', id: props.pr.id, index: props.index, text })) &&
    store.drafts.get(token) === text
  )
    store.drafts.delete(token)
}
</script>
<template>
  <details v-if="note?.excerpt">
    <summary>{{ m.excerpt }}</summary>
    <pre>{{ note.excerpt }}</pre>
  </details>
  <p v-for="line in note?.replies" :key="line.at">
    <small>{{ new Date(line.at).toLocaleString(currentLocale()) }}</small> · {{ line.text }}
  </p>
  <details v-if="store.tab !== 'history'">
    <summary>{{ m.replyLocal }}</summary>
    <form class="pr-row" @submit.prevent="send">
      <textarea rows="2" v-model="draft" :aria-label="m.replyLocal" maxlength="100000" />
      <button class="button" :disabled="store.saving || !draft.trim()">{{ m.save }}</button>
    </form>
  </details>
</template>
