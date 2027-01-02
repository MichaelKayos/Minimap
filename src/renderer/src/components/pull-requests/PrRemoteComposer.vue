<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { PullRequest } from '../../../../shared/pull-requests'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePrDraftsStore } from '../../stores/pr-drafts'
import { usePrDispatch, usePrDraft } from '../../composables/use-pr-draft'
import { usePrChange } from '../../composables/use-pr-change'
import { usePullRequestsStore } from '../../stores/pull-requests'
import PrProblem from './PrProblem.vue'
import { useEnvironmentStore } from '../../stores/environment'
import { useWorkContextsStore } from '../../stores/work-contexts'
import PrAgentOptions from './PrAgentOptions.vue'
import PrDraftContext from './PrDraftContext.vue'
const props = defineProps<{ pr: PullRequest; draftKey: string }>()
const draft = usePrDraft(() => props.draftKey)
const { blocked, error } = usePrDispatch(draft)
const messages = usePrMessages()
const words = computed(() => messages.value.workContexts.prDraft)
const environment = useEnvironmentStore()
const store = usePullRequestsStore()
const { problem, change } = usePrChange()
const drafts = usePrDraftsStore()
const contexts = useWorkContextsStore()
const context = ref('')
const created = ref('')
const saving = ref(false)
const busy = computed(() => saving.value || store.saving)
const attachDiff = ref(false)
const inspection = computed(() => (store.id === props.pr.id ? store.inspection : undefined))
const root = computed(() => environment.environment?.path)
const allowed = computed(() => !!inspection.value?.head && !!root.value && !draft.value.busy && !draft.value.submitted)
const disabled = computed(() => !allowed.value || blocked.value || !draft.value.prompt.trim())
watch(inspection, () => {
  attachDiff.value = false
})
/** Der gewählte Arbeitsstand, sonst ein neuer, je Pull Request einmal. */
async function target() {
  if (context.value || created.value) return context.value || created.value
  saving.value = true
  try {
    const row = await contexts.add(props.pr.title.slice(0, 200), [], 'feature')
    if (row) created.value = row.id
    return row?.id
  } finally {
    saving.value = false
  }
}
async function assign() {
  if (busy.value) return
  const from = document.activeElement
  const contextId = await target()
  if (contextId) await change({ kind: 'assign', id: props.pr.id, contextId }, from)
}
async function send() {
  const checked = inspection.value
  if (!checked || !root.value || disabled.value) return
  const { head, base, diff } = checked
  await drafts.submit(props.draftKey, {
    pr: props.pr,
    review: { head, base, path: root.value, ...(attachDiff.value ? { diff } : {}) },
    fields: { title: '', description: '', branch: '', base: '', tickets: [] }
  })
}
</script>
<template>
  <section>
    <h3>{{ words.remoteReview }}</h3>
    <div v-if="!pr.contextId" class="pr-row">
      <PrDraftContext v-model="context" :locked="busy" />
      <button type="button" class="button" :disabled="busy" @click="assign">
        {{ messages.pullRequests.assign }}
      </button>
      <PrProblem :reason="problem" />
    </div>
    <form v-else @submit.prevent="send">
      <fieldset :disabled="draft.busy || draft.submitted">
        <p>{{ words.remotePath }} · {{ root }}</p>
        <p v-if="inspection"><code>{{ inspection.head }} → {{ inspection.base }}</code></p>
        <textarea v-model="draft.prompt" :aria-label="words.message" rows="4" :placeholder="words.message" required />
        <details v-if="inspection?.diff">
          <summary>{{ words.diff }}</summary>
          <pre>{{ inspection.diff }}</pre>
          <label><input type="checkbox" v-model="attachDiff" />{{ words.attachDiff }}</label>
        </details>
        <div class="pr-row">
          <PrAgentOptions :draft-key="draftKey" planning />
          <button type="submit" class="button" :disabled="disabled">{{ words.reviewNow }}</button>
        </div>
        <p v-if="error" role="alert">{{ words.errors[error] }}</p>
      </fieldset>
    </form>
  </section>
</template>
<style scoped>
fieldset {
  border: 0;
  min-width: 0;
  padding: 0;
}
textarea {
  width: 100%;
  resize: vertical;
}
pre {
  max-height: 200px;
  white-space: pre-wrap;
  overflow: auto;
}
summary {
  cursor: pointer;
}
</style>
