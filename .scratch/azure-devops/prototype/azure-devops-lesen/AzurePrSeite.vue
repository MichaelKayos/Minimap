<script setup lang="ts">
/** Die bestehende PR-Ansicht mit Azure-PRs: Kopf und Azure-Zeilen sind Entwurf, Filter und GitHub-Zeilen die der App. */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import { currentLocale } from '@src/renderer/src/composables/use-i18n'
import { usePrMessages } from '@src/renderer/src/composables/use-pr-messages'
import { usePrRanking } from '@src/renderer/src/composables/use-pr-ranking'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
import { active, matchesFilter } from '@src/renderer/src/pull-requests/list'
import type { PullRequest } from '@src/shared/pull-requests'
import PrFilters from '@src/renderer/src/components/pull-requests/PrFilters.vue'
import PrListItem from '@src/renderer/src/components/pull-requests/PrListItem.vue'
import LoadingNotice from '@src/renderer/src/components/ui/LoadingNotice.vue'
import '@src/renderer/src/components/pull-requests/pull-requests.css'
import { azure, fetchedAt, unclearId } from './daten'
import { useTexte } from './texte'
import AzurePrZeile from './AzurePrZeile.vue'
import AzurePrDetail from './AzurePrDetail.vue'

const t = useTexte()
const messages = usePrMessages()
const m = computed(() => messages.value.pullRequests)
const { state } = useClickdummy()
const store = usePullRequestsStore()
const names = new Map<string, string>()
onMounted(() => store.load())

/** „Meine“ und „Lokal“ gelten nicht für Azure-PRs; der ungeklärte PR ist auch nicht lokal. */
const outside = (pr: PullRequest) =>
  (azure.has(pr.id) && store.filter === 'mine') || (!pr.platform && store.filter === 'local')
function matches(pr: PullRequest) {
  if (outside(pr) || !matchesFilter(pr, store.filter, 'jo')) return false
  if (store.stage && store.stage !== pr.stage) return false
  if (store.assignee && !pr.assignees.includes(store.assignee)) return false
  const az = azure.get(pr.id)
  const words = [az && `!${az.number}`, az?.repository, az?.author, pr.platform && `#${pr.platform.number}`]
  return [...words, pr.title, pr.branch].join(' ').toLowerCase().includes(store.query.trim().toLowerCase())
}
const rows = computed(() => store.items.filter((pr) => matches(pr) && (store.includeClosed || active(pr))))
const count = computed(() => rows.value.filter(active).length)
const ranking = usePrRanking(() => rows.value)

const picked = ref('az-482')
watch(
  state,
  (next) => {
    if (next === 'pr-mehrdeutig' || next === 'pr-ungeladen') picked.value = unclearId
    else if (next !== 'pr' && next !== 'prs') picked.value = 'az-482'
    else if (picked.value === unclearId) picked.value = 'az-482'
  },
  { immediate: true }
)
const selected = computed(() => (state.value === 'prs' ? undefined : store.items.find((pr) => pr.id === picked.value)))
function open(id: string) {
  picked.value = id
  state.value = id === unclearId ? 'pr-mehrdeutig' : 'pr'
}
// Eine GitHub-Zeile öffnet in der App die bestehende Detailseite; hier bleibt die Übersicht stehen.
watch(
  () => store.id,
  () => store.showList()
)

const syncing = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
function sync() {
  syncing.value = true
  timer = setTimeout(() => (syncing.value = false), 2500)
}
function cancel() {
  clearTimeout(timer)
  syncing.value = false
}
onUnmounted(cancel)
const stamp = (at: number | Date) =>
  new Date(at).toLocaleString(currentLocale(), { dateStyle: 'short', timeStyle: 'short' })
</script>

<template>
  <section class="pr-page">
    <div class="pr-content">
      <header class="pr-row">
        <h1 v-if="!selected" tabindex="-1">{{ m.title }}</h1>
        <button v-else class="button quiet" @click="state = 'prs'">{{ m.back }}</button>
        <button class="button" :disabled="store.loading" @click="store.load()">{{ m.refresh }}</button>
        <button class="button">{{ m.sync }}</button>
        <button v-if="syncing" class="button" @click="cancel">{{ t.cancel }}</button>
        <button v-else class="button" @click="sync">{{ t.syncAzure }}</button>
        <button v-if="!selected" class="button primary">{{ m.newPr }}</button>
        <p class="pr-muted stamps">
          <span v-if="store.snapshot?.syncedAt">GitHub · {{ stamp(store.snapshot.syncedAt) }}</span>
          <span>Azure DevOps · {{ state === 'pr-ungeladen' ? t.never : stamp(fetchedAt) }}</span>
        </p>
      </header>
      <LoadingNotice v-if="syncing" :label="t.syncingAzure" />
      <AzurePrDetail v-if="selected" :key="`${selected.id} ${state}`" :pr="selected" @open="open" />
      <template v-else-if="store.snapshot">
        <PrFilters :names="names" />
        <p v-if="store.filter === 'mine'" class="pr-muted" role="status">{{ t.mineOnlyGithub }}</p>
        <p v-if="!rows.length" role="status">{{ m.noResults }}</p>
        <template v-for="pr in rows" :key="pr.id">
          <PrListItem
            v-if="pr.platform"
            :pr="pr"
            :count="count"
            :context="m.unassigned"
            :stage="pr.stage ? m.stages[pr.stage] : m.unknown"
            :ranking="ranking"
          />
          <AzurePrZeile v-else :pr="pr" @open="open(pr.id)" />
        </template>
      </template>
    </div>
  </section>
</template>

<style scoped>
.stamps {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 16px;
  width: 100%;
  margin: 0;
}
</style>
