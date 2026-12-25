<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { PullRequest } from '../../../../shared/pull-requests'
import { passed } from '../../../../shared/pr-checks'
import { active } from '../../pull-requests/list'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePullRequestsStore } from '../../stores/pull-requests'
import PrExternalMerge from './PrExternalMerge.vue'
import PrConfirmation from './PrConfirmation.vue'

const props = defineProps<{ pr: PullRequest }>()
const store = usePullRequestsStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
type Intent = 'push' | 'publish' | 'merge'
const intent = ref<Intent>()
const review = computed(() => store.inspection)
const localOnly = computed(() => active(props.pr) && props.pr.local && !props.pr.platform)
const noPush = computed(() => !review.value?.login || !review.value.repository || review.value.dirty)
const choices = computed<Intent[]>(() => (localOnly.value ? ['push', 'publish', 'merge'] : ['merge']))
const checked = computed(() => (approved.value ? m.value.approved : m.value.errors.unapproved))
const approved = computed(() => review.value && props.pr.approval === review.value.head + ':' + review.value.base)
const mergeBlocked = computed(
  () =>
    !passed(review.value?.workflows ?? []) ||
    !approved.value ||
    (props.pr.platform !== null && !review.value?.checksPassed) ||
    !!props.pr.blockers.length ||
    props.pr.notes.some((n) => !n.resolved)
)
watch([review, () => props.pr], () => {
  intent.value = undefined
})
const cannotMerge = computed(
  () =>
    mergeBlocked.value ||
    review.value?.dirty ||
    !!(props.pr.platform && (!review.value?.repository || props.pr.platform.draft))
)
const actions = computed(() =>
  choices.value.map((kind) => ({
    kind,
    disabled: kind === 'merge' ? cannotMerge.value : noPush.value,
    title: kind === 'merge' && !props.pr.platform ? m.value.localMerge : m.value[kind]
  }))
)
const comparison = computed(() => (review.value?.dirty ? m.value.dirty : m.value.clean))
const outdated = computed(() => !!props.pr.approval && !approved.value)
</script>
<template>
  <section>
    <h2>{{ m.actions }}</h2>
    <p v-if="outdated" class="pr-warning">{{ m.staleApproval }}</p>
    <p v-if="!review">{{ m.unavailable }}</p>
    <template v-else>
      <p>{{ comparison }} · {{ checked }}</p>
      <PrExternalMerge v-if="localOnly" :pr="pr" :review="review" />
      <div v-if="active(pr)" class="pr-row">
        <button
          v-for="{ kind, disabled, title } in actions"
          :key="kind"
          class="button"
          :disabled="disabled"
          @click="intent = kind"
        >
          {{ title }}
        </button>
      </div>
      <PrConfirmation
        v-if="intent"
        :key="intent"
        :intent="intent"
        :pr="pr"
        :review="review"
        @cancel="intent = undefined"
      />
    </template>
  </section>
</template>
