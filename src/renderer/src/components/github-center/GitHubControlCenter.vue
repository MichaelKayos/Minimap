<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { githubOf } from '../../../../shared/pr-platform'
import { useInvestigation } from '../../composables/use-investigation'
import { isFullHash } from '../../../../shared/git/history'
import { usePageHeading } from '../../composables/use-page-heading'
import { usePrWorkspace } from '../../composables/use-pr-workspace'
import { useGithubMessages } from '../../composables/use-github-messages'
import PrHeading from '../pull-requests/PrHeading.vue'
import PrDetail from '../pull-requests/PrDetail.vue'
import PrComposer from '../pull-requests/PrComposer.vue'
import GithubQueue from './GithubQueue.vue'
import GithubOverview from './GithubOverview.vue'
import GithubRuns from './GithubRuns.vue'
import GithubChecks from './GithubChecks.vue'
import '../pull-requests/pull-requests.css'
import { forGithub } from '../../pull-requests/list'
import type { QueueFilter } from '../../pull-requests/attention'
defineEmits<{ back: [] }>()
const messages = useGithubMessages()
const c = computed(() => messages.value.githubCenter)
const words = computed(() => messages.value.pullRequests)
const { store, listing, refresh, created } = usePrWorkspace()
const title = useTemplateRef<HTMLElement>('title')
const content = useTemplateRef<HTMLElement>('content')
const queue = useTemplateRef<InstanceType<typeof GithubQueue>>('queue')
const filter = ref<QueueFilter>('all')
usePageHeading(title)
const login = computed(() => (store.snapshot?.platform === 'azure-devops' ? null : store.snapshot?.login))
const account = computed(() => (login.value ? '@' + login.value : c.value.unlinked))
const accountHint = computed(() =>
  login.value ? c.value.account : store.snapshot?.syncedAt ? c.value.signIn : c.value.syncFirst
)
/** Die Auswahl gilt auch auf der PR-Seite; hier endet sie bei einem PR einer anderen Plattform. */
watch(
  () => store.selected,
  (pr) => {
    if (pr && !forGithub(pr)) store.showList()
  },
  { immediate: true }
)
async function showQueue() {
  store.showList()
  await nextTick()
  queue.value?.focus()
}
function narrow(value: QueueFilter) {
  filter.value = value
  queue.value?.resetSearch()
  void showQueue()
}
watch([() => store.id, () => store.creating], async () => {
  await nextTick()
  if (content.value) content.value.scrollTop = 0
  if (!listing.value) content.value?.focus({ preventScroll: true })
})
const navigation = useInvestigation()
const runs = computed(() => {
  const remote = store.selected && githubOf(store.selected)
  const login = store.snapshot?.login
  return remote && login ? { remote, login } : undefined
})
const localHead = computed(() => {
  const head = store.selected?.platform?.head
  return head && isFullHash(head) && navigation.available('gitControlCenter') ? head : undefined
})
navigation.receive(
  'githubControlCenter',
  () => !!store.snapshot,
  (id) => store.open(id)
)
const sessions = computed(() => (navigation.available('harnessDetails') ? (store.selected?.sessions ?? []) : []))
</script>
<template>
  <section class="pr-page github-center">
    <div class="top">
      <PrHeading :listing="!store.creating" @refresh="refresh">
        <button class="button small" @click="$emit('back')">{{ c.back }}</button>
        <h1 ref="title" tabindex="-1">{{ c.title }}</h1>
        <span class="account" :title="accountHint">{{ account }}</span>
      </PrHeading>
    </div>
    <div class="workspace" :class="{ listing }">
      <GithubQueue ref="queue" v-model="filter" @overview="showQueue" />
      <section ref="content" class="content" tabindex="-1" :aria-label="c.title">
        <button v-if="!listing" class="button small return" @click="showQueue">{{ c.showList }}</button>
        <template v-if="store.creating">
          <h2>{{ words.newPr }}</h2>
          <PrComposer :context-id="store.context || undefined" @created="created" @cancel="showQueue" />
        </template>
        <template v-else-if="store.selected">
          <PrDetail :key="store.selected.id" :pr="store.selected">
            <template #status
              ><GithubChecks v-if="store.inspection" :inspection="store.inspection" />
              <button v-if="localHead" class="button small" @click="navigation.open('gitControlCenter', localHead)">
                {{ c.openCommit }} · {{ localHead.slice(0, 10) }}
              </button>
              <button
                v-for="session in sessions"
                :key="session"
                class="button small"
                @click="navigation.open('harnessDetails', session)"
              >
                {{ c.traceSession }} · {{ session }}
              </button>
              <GithubRuns v-if="runs" :key="runs.remote.head + runs.login" :remote="runs.remote" :login="runs.login"
            /></template>
          </PrDetail>
        </template>
        <p v-else-if="store.id && !store.loading">{{ words.missing }}</p>
        <GithubOverview v-else-if="store.snapshot" @filter="narrow" />
      </section>
    </div>
  </section>
</template>
<style scoped>
.github-center {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
  overflow: hidden;
  font-size: var(--text-m);
}
.top {
  padding: 12px 16px;
  border-bottom: 1px solid var(--line);
  overflow-wrap: anywhere;
}
.top :deep(header.pr-row) {
  margin: 0;
}
.top :deep(header.pr-row > .button:first-child) {
  margin-right: 0;
}
.account {
  font-size: var(--text-s);
  color: var(--muted);
}
.workspace {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: clamp(245px, 31%, 390px) minmax(0, 1fr);
}
.content {
  overflow: auto;
  min-width: 0;
  overflow-wrap: anywhere;
  padding: 16px clamp(14px, 2.4cqw, 32px) 56px;
  container-type: inline-size;
}
.content:focus-visible {
  outline-offset: -2px;
}
.return {
  display: none;
  margin-bottom: 14px;
}
@container (max-width:720px) {
  .return {
    display: inline-flex;
  }
  .workspace {
    grid-template-columns: minmax(0, 1fr);
  }
  .workspace:not(.listing) :deep(.github-queue),
  .listing .content {
    display: none;
  }
  .top {
    padding: 8px 10px;
  }
  .top :deep(header.pr-row) {
    gap: 5px;
  }
}
</style>
