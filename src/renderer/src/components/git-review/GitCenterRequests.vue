<script setup lang="ts">
import { computed } from 'vue'
import { usePluginStates } from '../../composables/use-plugin-states'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePrPlatform } from '../../composables/use-pr-platform'
import { currentLocale } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { active, nameOf, prState } from '../../pull-requests/list'
import { openRequests } from '../../pull-requests/page'
import { requestBranch } from '../../git-bar/center-references'
import PluginPageLink from '../frame/PluginPageLink.vue'

const props = defineProps<{ revision: string; branch: string | null }>()
const { running } = usePluginStates()
const store = usePullRequestsStore()
const actions = useSidebarActions()
const messages = usePrMessages()
const words = computed(() => messages.value.pullRequests)
const platform = usePrPlatform()
const enabled = computed(() => running.value.has('pull-requests'))
const branch = computed(() => requestBranch(props.revision, props.branch))
const matching = computed(() => store.items.filter((pr) => active(pr) && (!branch.value || pr.branch === branch.value)))
const busy = computed(() => store.saving || store.loading)
const notice = computed(() => {
  if (store.syncing) return words.value.syncing
  if (busy.value) return words.value.loading
  return store.snapshot && !matching.value.length ? words.value.noResults : undefined
})
function toggle(event: Event) {
  if (event.target instanceof HTMLDetailsElement && event.target.open && !store.snapshot && !busy.value)
    void store.load()
}
async function open(id?: string) {
  if (!enabled.value || !(await openRequests(actions))) return
  if (id) store.open(id)
  else store.showList('')
}
</script>
<template>
  <details v-if="enabled" class="requests" @toggle="toggle">
    <summary>{{ words.title }} <small v-if="branch">{{ branch }}</small></summary>
    <div class="commands">
      <button class="button small" @click="open()">{{ words.allPullRequests }}</button>
      <PluginPageLink page="githubControlCenter" />
      <button v-if="store.syncing" class="button small" @click="store.cancelSync()">{{ words.cancel }}</button>
      <button v-else class="button small" :disabled="!store.snapshot" @click="store.sync()">
        {{ words.sync(platform) }}
      </button>
    </div>
    <small v-if="store.snapshot?.syncedAt"
      >{{ words.synced }} · {{ new Date(store.snapshot.syncedAt).toLocaleString(currentLocale()) }}</small
    >
    <p role="alert" v-if="store.problem">
      {{ words.errors[store.problem] }} <button class="button small" @click="store.load">{{ words.refresh }}</button>
    </p>
    <p v-else-if="notice" role="status">{{ notice }}</p>
    <button v-for="pr in matching" :key="pr.id" class="row" @click="open(pr.id)">
      {{ nameOf(pr) }}
      <small>{{ pr.branch }} → {{ pr.base }} · {{ words[prState(pr)] }}</small>
    </button>
  </details>
</template>
<style scoped>
.commands {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 4px 12px;
}
.requests > small {
  padding: 4px 12px;
}
</style>
