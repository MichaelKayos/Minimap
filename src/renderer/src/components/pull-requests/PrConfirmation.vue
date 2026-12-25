<script setup lang="ts">
import type { PullRequest } from '../../../../shared/pull-requests'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { computed, ref } from 'vue'
import type { PrInspection } from '../../../../shared/pull-requests'
const store = usePullRequestsStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
type Intent = 'push' | 'publish' | 'merge'
const strategy = ref<'squash' | 'merge'>('squash')
const props = defineProps<{ pr: PullRequest; review: PrInspection; intent: Intent }>()
const emit = defineEmits<{ cancel: [] }>()
async function confirm() {
  const content = props.review
  const kind = props.intent
  if (!content || !kind) return
  if (
    await store.change({
      kind,
      id: props.pr.id,
      head: content.head,
      base: content.base,
      ...(content.login ? { login: content.login } : {}),
      ...(content.account ? { account: content.account } : {}),
      ...(content.repository ? { repository: content.repository } : {}),
      strategy: strategy.value
    })
  )
    emit('cancel')
}
</script>
<template>
  <div class="pr-panel">
    <h3>{{ m.preview }} · {{ m[intent] }}</h3>
    <p>{{ m.repo }} · {{ intent === 'merge' && !pr.platform ? m.onlyLocal : review.repository }}</p>
    <p v-if="review.login">{{ m.account }} · {{ review.login }}</p>
    <p>{{ m.source }} · {{ pr.branch }} · <code>{{ review.head }}</code></p>
    <p>{{ m.target }} · {{ pr.base }} · <code>{{ review.base }}</code></p>
    <template v-if="intent === 'publish'"
      ><strong>{{ pr.title }}</strong>
      <pre>{{ pr.description }}</pre>
    </template>
    <label v-if="intent === 'merge'"
      >{{ m.strategy }}
      <select v-model="strategy">
        <option value="squash">{{ m.squash }}</option>
        <option value="merge">{{ m.mergeCommit }}</option>
      </select></label
    >
    <div class="pr-row">
      <button class="button" @click="emit('cancel')">{{ m.cancel }}</button>
      <button class="button primary" :disabled="store.saving || store.loading" @click="confirm">
        {{ m.confirm }} · {{ m[intent] }}
      </button>
    </div>
  </div>
</template>
