<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePullRequestsStore } from '../../stores/pull-requests'
import PrRemote from './PrRemote.vue'
import PrSessionHistory from './PrSessionHistory.vue'
import PrComposer from './PrComposer.vue'
import PrReview from './PrReview.vue'
import type { PullRequest } from '../../../../shared/pull-requests'
import { active } from '../../pull-requests/list'
import PrDetailHeading from './PrDetailHeading.vue'
import PrNextStep from './PrNextStep.vue'
import PrOverview from './PrOverview.vue'
import PrDevelopment from './PrDevelopment.vue'
import PrChanges from './PrChanges.vue'
const props = defineProps<{ pr: PullRequest }>()
const store = usePullRequestsStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const tabs = ['overview', 'development', 'changes', 'discussion', 'review', 'history'] as const
/** Ein anderer Stand auf der Plattform ist bei lokaler Arbeit normal und kein Fehler. */
const problem = computed(() => {
  const remote = store.inspection?.remoteProblem
  return store.inspectionProblem ?? (remote === 'differs' ? undefined : remote)
})
const prompt = ref('')
const focusReview = ref<HTMLElement>()
async function prepare(text: string) {
  prompt.value = ''
  await nextTick()
  prompt.value = text
}
async function switchTab(tab: (typeof tabs)[number]) {
  store.tab = tab
  if (tab === 'review') {
    await nextTick()
    focusReview.value?.focus({ preventScroll: true })
  }
}
</script>
<template>
  <PrDetailHeading :pr="props.pr" />
  <slot name="status" />
  <nav class="pr-row" :aria-label="m.title">
    <button
      v-for="tab in tabs"
      :key="tab"
      class="button quiet"
      :aria-current="store.tab === tab ? 'page' : undefined"
      @click="switchTab(tab)"
    >
      {{ m.tabs[tab] }}
    </button>
  </nav>
  <div v-if="store.inspecting" class="pr-row">
    <span role="status">{{ m.loading }}</span>
    <button class="button" @click="store.cancelInspection()">{{ m.cancel }}</button>
  </div>
  <p v-if="problem" class="pr-warning" role="alert">{{ m.errors[problem] }}</p>
  <template v-if="store.tab === 'overview'">
    <PrNextStep :pr="pr" @prepare="prepare" />
    <PrOverview :pr="pr" />
  </template>
  <PrDevelopment v-else-if="store.tab === 'development'" :pr="pr" @prepare="prepare" />
  <PrChanges v-else-if="store.tab === 'changes'" />
  <section v-else ref="focusReview" tabindex="-1">
    <PrSessionHistory v-if="store.tab === 'history'" :pr="pr" />
    <PrRemote v-if="store.tab === 'discussion'" :pr="pr" />
    <PrReview :pr="pr" @prepare="prepare" />
  </section>
  <PrComposer v-if="active(pr)" :pr="pr" :prompt="prompt" @created="store.load()" />
</template>
<style scoped>
nav {
  border-bottom: 1px solid var(--line);
  margin: 16px 0;
  gap: 3px;
}
nav button[aria-current] {
  color: var(--accent);
  border-bottom: 2px solid var(--accent);
  border-radius: 0;
}
@container (max-width:600px) {
  nav.pr-row {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  nav button {
    white-space: normal;
    padding: 5px;
  }
}
</style>
