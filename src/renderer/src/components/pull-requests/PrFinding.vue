<script setup lang="ts">
import PrExcerpt from './PrExcerpt.vue'
import type { PullRequest } from '../../../../shared/pull-requests'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { computed, ref, nextTick } from 'vue'
import { usePrMessages } from '../../composables/use-pr-messages'
const store = usePullRequestsStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const inspection = computed(() => store.inspection)
const verdict = ref<'accept' | 'question' | 'correction' | 'followUp' | 'skip'>('question')
const status = ref<HTMLElement>()
const previousResult = ref('')
const props = defineProps<{
  pr: PullRequest
  mode: 'product' | 'design' | 'code'
  draftKey: string
  head: string
  criterion?: { path: string; label: string } | undefined
}>()
const key = computed(() => props.draftKey)
const current = computed(() => props.criterion)
const mode = computed(() => props.mode)
const head = computed(() => props.head)
const line = computed({
  get: () => store.drafts.get('line:' + key.value) ?? '',
  set: (v: string) => store.drafts.set('line:' + key.value, v)
})
const draft = computed({
  get: () => store.drafts.get(key.value) ?? '',
  set: (v) => {
    store.drafts.set(key.value, v)
  }
})
const busy = computed(() => store.saving || store.loading)
function observation() {
  const lines: string[] = []
  if (store.tab === 'review') {
    lines.push(m.value.modes[mode.value] + ' · ' + m.value[verdict.value])
    if (current.value) lines.push(current.value.path, current.value.label)
    if (inspection.value) lines.push(m.value.target + ' · ' + inspection.value.base)
  }
  if (line.value.trim()) lines.push(line.value)
  return [...lines, draft.value].join('\n')
}
const excerpt = computed({
  get: () => store.drafts.get('excerpt:' + key.value) ?? '',
  set: (v: string) => store.drafts.set('excerpt:' + key.value, v)
})
function reference() {
  return {
    ...(inspection.value ? { base: inspection.value.base } : {}),
    ...(excerpt.value ? { excerpt: excerpt.value } : {}),
    ...(store.tab === 'review' ? { verdict: verdict.value } : {})
  }
}
async function record() {
  if (!draft.value.trim()) return
  const draftKey = key.value
  const text = draft.value
  const anchor = line.value
  const recordedHead = head.value
  if (
    await store.change({
      kind: 'note',
      id: props.pr.id,
      head: head.value,
      text: observation(),
      ...reference(),
      resolved: store.tab === 'review' && ['accept', 'followUp'].includes(verdict.value)
    })
  ) {
    if (store.drafts.get(draftKey) === text) store.drafts.delete(draftKey)
    if (store.drafts.get('line:' + draftKey) === anchor) store.drafts.delete('line:' + draftKey)
    if (key.value !== draftKey) return
    store.drafts.delete('excerpt:' + draftKey)
    previousResult.value = m.value.reviewed + ' · ' + recordedHead
    await nextTick()
    status.value?.focus()
  }
}
</script>
<template>
  <form @submit.prevent="record">
    <div class="pr-row">
      <select v-if="store.tab === 'review'" :aria-label="m.actual" v-model="verdict">
        <option v-for="v in ['accept', 'correction', 'question', 'followUp', 'skip'] as const" :key="v" :value="v">
          {{ m[v] }}
        </option>
      </select>
      <input v-model="line" :placeholder="m.line" :aria-label="m.line" />
    </div>
    <PrExcerpt v-if="inspection?.diff" v-model="excerpt" :diff="inspection.diff" />
    <textarea
      v-model="draft"
      rows="3"
      :placeholder="store.tab === 'review' ? m.evidence : m.comment"
      :aria-label="m.comment"
      required
    />
    <div class="pr-row">
      <button class="button" :disabled="busy || !draft.trim() || !head">{{ m.save }}</button>
      <span ref="status" role="status" tabindex="-1">{{ previousResult }}</span>
    </div>
  </form>
</template>
<style scoped>
textarea {
  width: 100%;
  margin-block: 8px;
  resize: vertical;
}
</style>
