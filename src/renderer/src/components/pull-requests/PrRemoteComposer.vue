<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { PullRequest } from '../../../../shared/pull-requests'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePrDraftsStore } from '../../stores/pr-drafts'
import { usePrDraft } from '../../composables/use-pr-draft'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { useEnvironmentStore } from '../../stores/environment'
import { useWorkContextsStore } from '../../stores/work-contexts'
import PrAgentOptions from './PrAgentOptions.vue'
import PrDraftContext from './PrDraftContext.vue'
const props = defineProps<{ pr: PullRequest; draftKey: string }>()
const draft = usePrDraft(() => props.draftKey)
const messages = usePrMessages()
const words = computed(() => messages.value.workContexts.prDraft)
const environment = useEnvironmentStore()
const store = usePullRequestsStore()
const drafts = usePrDraftsStore()
const contexts = useWorkContextsStore()
const context = ref('')
const created = ref('')
const saving = ref(false)
const attachDiff = ref(false)
const inspection = computed(() => (store.id === props.pr.id ? store.inspection : undefined))
const root = computed(() => environment.environment?.path)
const allowed = computed(() => !!inspection.value?.head && !!root.value && !draft.value.busy && !draft.value.submitted)
const disabled = computed(() => !allowed.value || !draft.value.prompt.trim())
watch(inspection, () => {
  attachDiff.value = false
})
async function assign() {
  if (saving.value) return
  saving.value = true
  try {
    if (!context.value && !created.value) {
      const row = await contexts.add(props.pr.title.slice(0, 200), [], 'feature')
      if (!row) return
      created.value = row.id
    }
    await store.change({ kind: 'assign', id: props.pr.id, contextId: context.value || created.value })
  } finally {
    saving.value = false
  }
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
      <PrDraftContext v-model="context" :locked="saving" />
      <button type="button" class="button" :disabled="saving" @click="assign">
        {{ messages.pullRequests.assign }}
      </button>
    </div>
    <form v-else @submit.prevent="send">
      <fieldset :disabled="draft.busy">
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
        <p v-if="draft.error" role="alert">{{ words.errors[draft.error] }}</p>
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
