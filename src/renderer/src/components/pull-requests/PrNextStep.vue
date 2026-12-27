<script setup lang="ts">
import { computed, ref } from 'vue'
import type { PullRequest } from '../../../../shared/pull-requests'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePullRequestsStore } from '../../stores/pull-requests'

const props = defineProps<{ pr: PullRequest }>()
const emit = defineEmits<{ prepare: [text: string] }>()
const t = usePrMessages()
const store = usePullRequestsStore()
const m = computed(() => t.value.pullRequests)
const choices = [
  'continue-pr',
  'feature-discovery-research',
  'grilling',
  'ui-clickdummy',
  'ready-for-dev-pr',
  'implement-ticket',
  'implement-feature',
  'prepare-pr-review',
  'prove-pr-done',
  'update-pr',
  'ready-for-feedback-pr',
  'claim-pr',
  'contribute-to-pr',
  'release-pr',
  'pr-retro'
] as const

const suggested = computed(
  () =>
    (
      {
        ideation: 'feature-discovery-research',
        design: 'grilling',
        refinement: 'ready-for-dev-pr',
        'in-development': 'implement-ticket',
        'in-review': 'prove-pr-done'
      } as const
    )[props.pr.stage ?? 'ideation']
)
const selected = ref<(typeof choices)[number]>(suggested.value)
const participants = computed(() => [
  ...new Set([
    ...(props.pr.contributors ?? []),
    ...(props.pr.platform?.labels ?? []).filter((s) => s.startsWith('contributor:')).map((s) => s.slice(12))
  ])
])
function prepare() {
  const { id, branch, base, worktree, tickets } = props.pr
  emit(
    'prepare',
    [m.value.scope, selected.value + ' ' + id, branch + ' → ' + base, worktree, store.inspection?.head, ...tickets]
      .filter(Boolean)
      .join('\n')
  )
}
</script>
<template>
  <p v-if="participants.length">{{ m.participants }} · {{ participants.join(', ') }}</p>
  <p v-if="pr.platform?.labels.includes('done')">{{ m.completed }}</p>
  <details v-if="pr.local && pr.worktree && pr.contextId && !pr.closed">
    <summary>{{ m.sessionStep }} · {{ suggested }}</summary>
    <p>{{ pr.worktree }} · {{ pr.branch }} → {{ pr.base }}</p>
    <div class="pr-row">
      <select v-model="selected" :aria-label="m.sessionStep">
        <option v-for="name in choices" :key="name" :value="name">{{ name }}</option>
      </select>
      <button class="button" @click="prepare">{{ m.prepare }}</button>
    </div>
  </details>
</template>
